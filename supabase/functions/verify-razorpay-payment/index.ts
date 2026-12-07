import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { jsonResponse } from "../_shared/cors.ts";
import { requireAuthenticatedUser } from "../_shared/supabase.ts";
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
    const {
      razorpay_order_id,
      razorpay_payment_id,
      razorpay_signature,
      purpose,
      application_id,
      project_code,
      payment_stage,
    } = await req.json();

    const keySecret = Deno.env.get("RAZORPAY_KEY_SECRET")?.trim();
    if (!keySecret) {
      throw new Error("Razorpay secret not configured in environment variables");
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
      throw new Error("Invalid payment signature");
    }

    // -------------------------------------------------------------------------
    // Branch 1: Career Evaluation Fee Verification (Step 6)
    // -------------------------------------------------------------------------
    if (purpose === "career_fee" && application_id) {
      const auth = await requireAuthenticatedUser(req);
      if (auth.error || !auth.user || !auth.serviceClient) {
        return jsonResponse({ success: false, error: auth.error }, auth.status);
      }

      const { data: paymentRow, error: payErr } = await auth.serviceClient
        .from("career_fee_payments")
        .select("id, application_id, user_id, amount_inr, status")
        .eq("razorpay_order_id", razorpay_order_id)
        .eq("application_id", application_id)
        .eq("user_id", auth.user.id)
        .single();

      if (payErr || !paymentRow) {
        return jsonResponse({ success: false, error: "Matching Razorpay order record not found" }, 404);
      }

      if (paymentRow.status === "paid") {
        await auth.serviceClient
          .from("career_applications")
          .update({
            payment_status: "paid",
            overall_status: "paid",
            current_step: 6,
          })
          .eq("id", application_id);

        return jsonResponse({ success: true, alreadyVerified: true, message: "Payment already verified" }, 200);
      }

      const nowIso = new Date().toISOString();

      const { error: payUpdateErr } = await auth.serviceClient
        .from("career_fee_payments")
        .update({
          razorpay_payment_id,
          razorpay_signature,
          status: "paid",
          verified_at: nowIso,
        })
        .eq("id", paymentRow.id);

      if (payUpdateErr) {
        return jsonResponse({ success: false, error: `Failed to update payment record: ${payUpdateErr.message}` }, 500);
      }

      const { error: appUpdateErr } = await auth.serviceClient
        .from("career_applications")
        .update({
          payment_status: "paid",
          overall_status: "paid",
          current_step: 6,
        })
        .eq("id", application_id);

      if (appUpdateErr) {
        return jsonResponse({
          success: false,
          error: `Failed to update application payment status: ${appUpdateErr.message}`,
        }, 500);
      }

      const { data: app } = await auth.serviceClient
        .from("career_applications")
        .select("application_code, career_roles(title, slug)")
        .eq("id", application_id)
        .single();

      const roleInfo = app?.career_roles as unknown as { title?: string; slug?: string } | null;

      await auth.serviceClient.from("notifications").insert({
        user_id: auth.user.id,
        type: "career_fee_paid",
        title: "Evaluation Fee Payment Confirmed",
        body: `Payment of ₹${paymentRow.amount_inr} received for ${roleInfo?.title || "Career Application"} (${app?.application_code || ""}).`,
        link: "/dashboard/payments",
      });

      return jsonResponse({ success: true, message: "Payment verified successfully" }, 200);
    }

    // -------------------------------------------------------------------------
    // Branch 2: Project Portal Payment Verification (College / Client / Company)
    // -------------------------------------------------------------------------
    if (typeof project_code === "string" && project_code.trim()) {
      const auth = await requireAuthenticatedUser(req);
      if (auth.error || !auth.user || !auth.serviceClient) {
        return jsonResponse({ success: false, error: auth.error || "Unauthorized session" }, auth.status);
      }

      const admin = auth.serviceClient;
      const authUser = auth.user;
      const normalizedCode = project_code.trim().toUpperCase();

      const { data: project, error: projectError } = await admin
        .from("hr_student_projects")
        .select("id, project_code, project_category, amount_inr, advance_amount_inr, balance_amount_inr, student_user_id, project_portal_user_id, project_portal_account_id, payment_status, payment_order_id, payment_order_stage, payment_reference, payment_paid_at")
        .eq("project_code", normalizedCode)
        .maybeSingle();

      if (projectError || !project) {
        throw new Error("Project code was not found");
      }

      const expectedLoginPrefix = project.project_category === "college_student"
        ? "STP-"
        : project.project_category === "individual_client"
          ? "CLP-"
          : project.project_category === "company"
            ? "CMP-"
            : "";
      const isCorrectPortalAccount = Boolean(
        expectedLoginPrefix &&
          project.project_portal_account_id?.toUpperCase().startsWith(expectedLoginPrefix),
      );
      const isLinkedProjectUser =
        (project.project_portal_user_id === authUser.id && isCorrectPortalAccount) ||
        (project.project_category === "college_student" && project.student_user_id === authUser.id);

      if (!isLinkedProjectUser) {
        return jsonResponse({
          success: false,
          error: `This project must be linked to its ${expectedLoginPrefix || "matching"} project login ID before payment.`,
        }, 403);
      }

      if (project.payment_order_id !== razorpay_order_id || project.payment_order_stage !== payment_stage) {
        return jsonResponse({
          success: false,
          error: "The Razorpay order does not match this project and payment stage.",
        }, 409);
      }

      if (project.payment_reference === razorpay_payment_id && project.payment_paid_at) {
        return jsonResponse({ success: true, project_payment: true, payment_id: razorpay_payment_id }, 200);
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

      const keyId = Deno.env.get("RAZORPAY_KEY_ID")?.trim();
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
        if (!captureResponse.ok) {
          throw new Error(payment?.error?.description || "Razorpay could not capture the project payment");
        }
      }

      if (payment.status !== "captured") {
        throw new Error("Razorpay has not captured this project payment yet");
      }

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
        .or(`project_portal_user_id.eq.${authUser.id},student_user_id.eq.${authUser.id}`)
        .select("id")
        .maybeSingle();

      if (saveError) throw saveError;
      if (!savedPayment) {
        throw new Error("Payment was captured, but the project payment record could not be updated. Contact HR before paying again.");
      }

      return jsonResponse({ success: true, project_payment: true, payment_id: razorpay_payment_id }, 200);
    }

    // -------------------------------------------------------------------------
    // Branch 3: Internship / Course Enrollment Order Activation
    // -------------------------------------------------------------------------
    const admin = createServiceClient();
    const { data: coursePaymentRow } = await admin
      .from("course_payments")
      .select("user_id")
      .eq("razorpay_order_id", razorpay_order_id)
      .maybeSingle();

    if (coursePaymentRow) {
      const auth = await requireAuthenticatedUser(req);
      if (auth.error || !auth.user) {
        return jsonResponse({ success: false, error: auth.error || "Unauthorized session" }, auth.status);
      }

      if (coursePaymentRow.user_id !== auth.user.id) {
        return jsonResponse({ success: false, error: "Order ownership mismatch" }, 403);
      }

      const result = await activateVerifiedOrder(admin, {
        razorpayOrderId: razorpay_order_id,
        razorpayPaymentId: razorpay_payment_id,
        razorpaySignature: razorpay_signature,
      });

      return jsonResponse({
        success: true,
        message: "Payment verified and enrollment activated",
        internship: result.internship,
        alreadyActivated: result.alreadyActivated,
      }, 200);
    }

    // -------------------------------------------------------------------------
    // Branch 4: Legacy/Generic PaymentModal signature verification
    // -------------------------------------------------------------------------
    return jsonResponse({ success: true, message: "Payment verified successfully" }, 200);
  } catch (error) {
    return jsonResponse({
      success: false,
      error: error instanceof Error ? error.message : "Payment verification failed",
    }, 400);
  }
});
