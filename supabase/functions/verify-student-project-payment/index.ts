import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.49.1";
import {
  corsHeaders,
  createServiceClient,
  verifyHmacSha256Hex,
} from "../_shared/activation.ts";

serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });

  try {
    const authHeader = req.headers.get("Authorization");
    if (!authHeader) throw new Error("Authorization header required");

    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const anonKey = Deno.env.get("SUPABASE_ANON_KEY")!;
    const userClient = createClient(supabaseUrl, anonKey, {
      global: { headers: { Authorization: authHeader } },
      auth: { persistSession: false },
    });
    const { data: userData, error: userError } = await userClient.auth.getUser();
    if (userError || !userData.user) throw new Error("Unauthorized user session");

    const body = await req.json();
    const projectCode = typeof body.project_code === "string" ? body.project_code.trim().toUpperCase() : "";
    const orderId = typeof body.razorpay_order_id === "string" ? body.razorpay_order_id : "";
    const paymentId = typeof body.razorpay_payment_id === "string" ? body.razorpay_payment_id : "";
    const signature = typeof body.razorpay_signature === "string" ? body.razorpay_signature : "";
    if (!projectCode || !orderId || !paymentId || !signature) throw new Error("Payment verification details are missing");

    const admin = createServiceClient();
    const { data: project, error: projectError } = await admin
      .from("hr_student_projects")
      .select("id, project_code, student_user_id, amount_inr, payment_status, payment_order_id, payment_reference, payment_paid_at")
      .eq("project_code", projectCode)
      .maybeSingle();
    if (projectError || !project) throw new Error("Project not found");
    if (project.student_user_id !== userData.user.id) {
      return new Response(JSON.stringify({ success: false, error: "This project belongs to another student account." }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
        status: 403,
      });
    }
    if (project.payment_status !== "awaiting_payment" || project.payment_order_id !== orderId) {
      return new Response(JSON.stringify({ success: false, error: "The Razorpay order does not match this project." }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
        status: 409,
      });
    }

    const keyId = Deno.env.get("RAZORPAY_KEY_ID");
    const keySecret = Deno.env.get("RAZORPAY_KEY_SECRET");
    if (!keyId || !keySecret) throw new Error("Razorpay credentials are not configured");
    const validSignature = await verifyHmacSha256Hex(keySecret, `${orderId}|${paymentId}`, signature);
    if (!validSignature) throw new Error("Invalid Razorpay payment signature");

    const paymentResponse = await fetch(`https://api.razorpay.com/v1/payments/${encodeURIComponent(paymentId)}`, {
      headers: { Authorization: `Basic ${btoa(`${keyId}:${keySecret}`)}` },
    });
    let payment = await paymentResponse.json();
    if (!paymentResponse.ok || payment?.order_id !== orderId) throw new Error("Razorpay payment could not be confirmed for this order");
    if (payment.amount !== Math.round(project.amount_inr * 100) || payment.currency !== "INR") {
      throw new Error("Razorpay payment amount does not match the project fee");
    }

    if (payment.status === "authorized") {
      const captureResponse = await fetch(`https://api.razorpay.com/v1/payments/${encodeURIComponent(paymentId)}/capture`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Basic ${btoa(`${keyId}:${keySecret}`)}`,
        },
        body: JSON.stringify({ amount: Math.round(project.amount_inr * 100), currency: "INR" }),
      });
      payment = await captureResponse.json();
      if (!captureResponse.ok) throw new Error(payment?.error?.description || "Razorpay could not capture the payment");
    }
    if (payment.status !== "captured") throw new Error("Razorpay has not captured this payment yet");

    if (project.payment_reference === paymentId && project.payment_paid_at) {
      return new Response(JSON.stringify({ success: true, payment_id: paymentId, order_id: orderId }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
        status: 200,
      });
    }

    const { data: saved, error: saveError } = await admin
      .from("hr_student_projects")
      .update({ payment_reference: paymentId, payment_paid_at: new Date().toISOString() })
      .eq("id", project.id)
      .eq("student_user_id", userData.user.id)
      .eq("payment_order_id", orderId)
      .eq("payment_status", "awaiting_payment")
      .select("id")
      .maybeSingle();
    if (saveError || !saved) throw new Error("Could not record the verified payment against this project");

    return new Response(JSON.stringify({ success: true, payment_id: paymentId, order_id: orderId }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
      status: 200,
    });
  } catch (error) {
    return new Response(JSON.stringify({ success: false, error: error instanceof Error ? error.message : "Payment verification failed" }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
      status: 400,
    });
  }
});
