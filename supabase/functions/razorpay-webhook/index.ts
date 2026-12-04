import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.49.1";

serve(async (req) => {
  if (req.method !== "POST") {
    return new Response("Method not allowed", { status: 405 });
  }

  try {
    const webhookSecret = Deno.env.get("RAZORPAY_WEBHOOK_SECRET")?.trim();
    const supabaseUrl = Deno.env.get("SUPABASE_URL");
    const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");

    if (!webhookSecret || !supabaseUrl || !serviceRoleKey) {
      return new Response("Webhook configuration missing", { status: 500 });
    }

    const signature = req.headers.get("x-razorpay-signature");
    if (!signature) {
      return new Response("Missing signature", { status: 400 });
    }

    const rawBody = await req.text();

    const encoder = new TextEncoder();
    const cryptoKey = await crypto.subtle.importKey(
      "raw",
      encoder.encode(webhookSecret),
      { name: "HMAC", hash: "SHA-256" },
      false,
      ["sign"],
    );
    const sigBuf = await crypto.subtle.sign("HMAC", cryptoKey, encoder.encode(rawBody));
    const expectedSig = Array.from(new Uint8Array(sigBuf))
      .map((b) => b.toString(16).padStart(2, "0"))
      .join("");

    if (expectedSig !== signature) {
      return new Response("Invalid webhook signature", { status: 401 });
    }

    const event = JSON.parse(rawBody);
    const eventType = event.event;

    if (eventType === "payment.captured" || eventType === "order.paid") {
      const paymentEntity = event.payload?.payment?.entity;
      const orderId = paymentEntity?.order_id;
      const paymentId = paymentEntity?.id;
      const notes = paymentEntity?.notes || {};

      if (notes.purpose === "career_fee" && orderId && paymentId) {
        const serviceClient = createClient(supabaseUrl, serviceRoleKey);
        const nowIso = new Date().toISOString();

        const { data: payRow } = await serviceClient
          .from("career_fee_payments")
          .select("id, application_id, user_id, status")
          .eq("razorpay_order_id", orderId)
          .maybeSingle();

        if (payRow && payRow.status !== "paid") {
          await serviceClient
            .from("career_fee_payments")
            .update({
              razorpay_payment_id: paymentId,
              status: "paid",
              verified_at: nowIso,
              metadata: { webhook_event: eventType },
            })
            .eq("id", payRow.id);

          await serviceClient
            .from("career_applications")
            .update({
              payment_status: "paid",
              overall_status: "paid",
              current_step: 6,
            })
            .eq("id", payRow.application_id);
        }
      }
    }

    return new Response(JSON.stringify({ received: true }), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    });
  } catch (err) {
    console.error("razorpay-webhook error:", err);
    return new Response("Webhook error", { status: 400 });
  }
});
