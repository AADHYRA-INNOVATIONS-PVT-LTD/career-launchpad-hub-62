import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.49.1";
import {
  activateVerifiedOrder,
  corsHeaders,
  createServiceClient,
  verifyHmacSha256Hex,
} from "../_shared/activation.ts";

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  try {
    const authHeader = req.headers.get("Authorization");
    if (!authHeader) {
      return new Response(JSON.stringify({ success: false, error: "Authorization header required" }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
        status: 401,
      });
    }

    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const anonKey = Deno.env.get("SUPABASE_ANON_KEY")!;
    const userClient = createClient(supabaseUrl, anonKey, {
      global: { headers: { Authorization: authHeader } },
      auth: { persistSession: false },
    });

    const { data: userData, error: userErr } = await userClient.auth.getUser();
    if (userErr || !userData?.user) {
      return new Response(JSON.stringify({ success: false, error: "Unauthorized session" }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
        status: 401,
      });
    }

    const { razorpay_order_id, razorpay_payment_id, razorpay_signature, project_code, payment_stage } = await req.json();
    const keySecret = Deno.env.get("RAZORPAY_KEY_SECRET");
    if (!keySecret) {
      throw new Error("Razorpay secret not configured");
    }

    if (!razorpay_order_id || !razorpay_payment_id || !razorpay_signature) {
      throw new Error("Missing required payment verification fields");
    }

    const validSig = await verifyHmacSha256Hex(
      keySecret,
      `${razorpay_order_id}|${razorpay_payment_id}`,
      razorpay_signature,
    );

    if (!validSig) {
      throw new Error("Invalid Razorpay payment signature");
    }

    const admin = createServiceClient();

    if (typeof project_code === "string" && project_code.trim()) {
      const normalizedCode = project_code.trim().toUpperCase();
      const { data: project, error: projectError } = await admin
        .from("hr_student_projects")
        .select("id, project_code, project_category, amount_inr, advance_amount_inr, balance_amount_inr, student_user_id, project_portal_user_id, project_portal_account_id, payment_status, payment_order_id, payment_order_stage, payment_reference, payment_paid_at")
        .eq("project_code", normalizedCode)
        .maybeSingle();
      if (projectError || !project) throw new Error("Project code was not found");
      const expectedLoginPrefix = project.project_category === "college_student"
        ? "STP-"
        : project.project_category === "individual_client"
          ? "CLP-"
          : project.project_category === "company"
            ? "CMP-"
            : "";
      const isCorrectPortalAccount = Boolean(expectedLoginPrefix &&
        project.project_portal_account_id?.toUpperCase().startsWith(expectedLoginPrefix));
      const isLinkedProjectUser = (project.project_portal_user_id === userData.user.id && isCorrectPortalAccount) ||
        (project.project_category === "college_student" && project.student_user_id === userData.user.id);
      if (!isLinkedProjectUser) {
        return new Response(JSON.stringify({ success: false, error: `This project must be linked to its ${expectedLoginPrefix || "matching"} project login ID before payment.` }), {
          headers: { ...corsHeaders, "Content-Type": "application/json" },
          status: 403,
        });
      }
      if (project.payment_order_id !== razorpay_order_id || project.payment_order_stage !== payment_stage) {
        return new Response(JSON.stringify({ success: false, error: "The Razorpay order does not match this project and payment stage." }), {
          headers: { ...corsHeaders, "Content-Type": "application/json" },
          status: 409,
        });
      }
      if (project.payment_reference === razorpay_payment_id && project.payment_paid_at) {
        return new Response(JSON.stringify({ success: true, project_payment: true, payment_id: razorpay_payment_id }), {
          headers: { ...corsHeaders, "Content-Type": "application/json" },
          status: 200,
        });
      }

      const expectedAmountInr = payment_stage === "full"
        ? Number(project.amount_inr)
        : payment_stage === "advance"
          ? Number(project.advance_amount_inr)
          : payment_stage === "balance"
            ? Number(project.balance_amount_inr)
            : 0;
      if (!expectedAmountInr) throw new Error("Invalid project payment stage");
      if (expectedAmountInr < 2) {
        throw new Error("Razorpay project payments must be at least ₹2. Ask HR to update the project fee before paying.");
      }

      const keyId = Deno.env.get("RAZORPAY_KEY_ID");
      if (!keyId) throw new Error("Razorpay key ID is not configured");
      const basicAuth = `Basic ${btoa(`${keyId}:${keySecret}`)}`;
      const paymentResponse = await fetch(`https://api.razorpay.com/v1/payments/${encodeURIComponent(razorpay_payment_id)}`, {
        headers: { Authorization: basicAuth },
      });
      let payment = await paymentResponse.json();
      if (!paymentResponse.ok || payment?.order_id !== razorpay_order_id) {
        throw new Error("Razorpay payment could not be confirmed for this project order");
      }
      if (payment.amount !== Math.round(expectedAmountInr * 100) || payment.currency !== "INR") {
        throw new Error("Razorpay payment amount does not match the requested project payment");
      }
      if (payment.status === "authorized") {
        const captureResponse = await fetch(`https://api.razorpay.com/v1/payments/${encodeURIComponent(razorpay_payment_id)}/capture`, {
          method: "POST",
          headers: { "Content-Type": "application/json", Authorization: basicAuth },
          body: JSON.stringify({ amount: Math.round(expectedAmountInr * 100), currency: "INR" }),
        });
        payment = await captureResponse.json();
        if (!captureResponse.ok) throw new Error(payment?.error?.description || "Razorpay could not capture the project payment");
      }
      if (payment.status !== "captured") throw new Error("Razorpay has not captured this project payment yet");

      const patch: Record<string, unknown> = {
        payment_reference: razorpay_payment_id,
        payment_paid_at: new Date().toISOString(),
      };
      if (payment_stage === "advance") patch.advance_order_id = razorpay_order_id;
      if (payment_stage === "balance") patch.balance_order_id = razorpay_order_id;
      const { data: savedPayment, error: saveError } = await admin
        .from("hr_student_projects")
        .update(patch)
        .eq("id", project.id)
        .eq("payment_order_id", razorpay_order_id)
        .or(`project_portal_user_id.eq.${userData.user.id},student_user_id.eq.${userData.user.id}`)
        .select("id")
        .maybeSingle();
      if (saveError) throw saveError;
      if (!savedPayment) throw new Error("Payment was captured, but the project payment record could not be updated. Contact HR before paying again.");

      return new Response(JSON.stringify({ success: true, project_payment: true, payment_id: razorpay_payment_id }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
        status: 200,
      });
    }

    // Verify the authenticated user owns this payment order
    const { data: paymentRow } = await admin
      .from("course_payments")
      .select("user_id")
      .eq("razorpay_order_id", razorpay_order_id)
      .maybeSingle();

    if (paymentRow && paymentRow.user_id !== userData.user.id) {
      return new Response(JSON.stringify({ success: false, error: "Order ownership mismatch" }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
        status: 403,
      });
    }

    const result = await activateVerifiedOrder(admin, {
      razorpayOrderId: razorpay_order_id,
      razorpayPaymentId: razorpay_payment_id,
      razorpaySignature: razorpay_signature,
    });

    return new Response(
      JSON.stringify({
        success: true,
        message: "Payment verified and enrollment activated",
        internship: result.internship,
        alreadyActivated: result.alreadyActivated,
      }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" }, status: 200 },
    );
  } catch (error) {
    return new Response(
      JSON.stringify({ success: false, error: error instanceof Error ? error.message : "Verification error" }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" }, status: 400 },
    );
  }
});
