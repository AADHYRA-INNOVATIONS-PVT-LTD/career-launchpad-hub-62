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
    // Branch 2: Internship / Course Enrollment Order Activation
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
    // Branch 3: Legacy/Generic PaymentModal signature verification
    // -------------------------------------------------------------------------
    return jsonResponse({ success: true, message: "Payment verified successfully" }, 200);
  } catch (error) {
    return jsonResponse({
      success: false,
      error: error instanceof Error ? error.message : "Payment verification failed",
    }, 400);
  }
});
