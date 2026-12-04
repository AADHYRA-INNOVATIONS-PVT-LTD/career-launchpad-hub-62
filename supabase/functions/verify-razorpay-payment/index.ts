import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { corsHeaders, jsonResponse } from "../_shared/cors.ts";
import { requireAuthenticatedUser } from "../_shared/supabase.ts";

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

    const key_secret = Deno.env.get("RAZORPAY_KEY_SECRET")?.trim();
    if (!key_secret) {
      throw new Error("Razorpay secret not configured in environment variables");
    }

    if (!razorpay_order_id || !razorpay_payment_id || !razorpay_signature) {
      throw new Error("Missing required payment verification fields");
    }

    // Verify HMAC-SHA256 signature
    const text = `${razorpay_order_id}|${razorpay_payment_id}`;
    const encoder = new TextEncoder();
    const cryptoKey = await crypto.subtle.importKey(
      "raw",
      encoder.encode(key_secret),
      { name: "HMAC", hash: "SHA-256" },
      false,
      ["sign"],
    );

    const signatureBuffer = await crypto.subtle.sign("HMAC", cryptoKey, encoder.encode(text));
    const generated_signature = Array.from(new Uint8Array(signatureBuffer))
      .map((b) => b.toString(16).padStart(2, "0"))
      .join("");

    if (generated_signature !== razorpay_signature) {
      throw new Error("Invalid payment signature");
    }

    // Persist verified career fee payment atomically on server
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
        return jsonResponse({ success: false, error: `Failed to update application payment status: ${appUpdateErr.message}` }, 500);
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
    }

    return jsonResponse({ success: true, message: "Payment verified successfully" }, 200);
  } catch (error) {
    return jsonResponse({
      success: false,
      error: error instanceof Error ? error.message : "Payment verification failed",
    }, 400);
  }
});
