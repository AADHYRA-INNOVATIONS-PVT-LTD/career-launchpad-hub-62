import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import {
  activateVerifiedOrder,
  corsHeaders,
  createServiceClient,
  logAudit,
  verifyHmacSha256Hex,
} from "../_shared/activation.ts";

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  if (req.method !== "POST") {
    return new Response("Method not allowed", { status: 405 });
  }

  try {
    const webhookSecret = Deno.env.get("RAZORPAY_WEBHOOK_SECRET")?.trim();
    if (!webhookSecret) {
      return new Response(JSON.stringify({ error: "RAZORPAY_WEBHOOK_SECRET not configured" }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
        status: 500,
      });
    }

    const signature = req.headers.get("x-razorpay-signature");
    const rawBody = await req.text();

    if (!signature || !(await verifyHmacSha256Hex(webhookSecret, rawBody, signature))) {
      return new Response(JSON.stringify({ error: "Invalid webhook signature" }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
        status: 401,
      });
    }

    const payload = JSON.parse(rawBody);
    const event = payload.event as string;
    const eventId = req.headers.get("x-razorpay-event-id") || `${event}_${Date.now()}`;
    const paymentEntity = payload?.payload?.payment?.entity;
    const orderEntity = payload?.payload?.order?.entity;

    const orderId: string | undefined = paymentEntity?.order_id || orderEntity?.id;
    const paymentId: string | undefined = paymentEntity?.id;
    const method: string | undefined = paymentEntity?.method;
    const notes = (paymentEntity?.notes || orderEntity?.notes || {}) as Record<string, string>;

    const admin = createServiceClient();

    if ((event === "payment.captured" || event === "order.paid") && orderId && paymentId) {
      if (notes.purpose === "career_fee") {
        const nowIso = new Date().toISOString();
        const { data: payRow } = await admin
          .from("career_fee_payments")
          .select("id, application_id, user_id, status")
          .eq("razorpay_order_id", orderId)
          .maybeSingle();

        if (payRow && payRow.status !== "paid") {
          await admin
            .from("career_fee_payments")
            .update({
              razorpay_payment_id: paymentId,
              status: "paid",
              verified_at: nowIso,
              metadata: { webhook_event: event, event_id: eventId },
            })
            .eq("id", payRow.id);

          await admin
            .from("career_applications")
            .update({
              payment_status: "paid",
              overall_status: "paid",
              current_step: 6,
            })
            .eq("id", payRow.application_id);
        }
      } else {
        await activateVerifiedOrder(admin, {
          razorpayOrderId: orderId,
          razorpayPaymentId: paymentId,
          webhookEventId: eventId,
          paymentMethod: method || "razorpay_webhook",
        });
      }
    } else if (event === "payment.failed" && orderId) {
      if (notes.purpose === "career_fee") {
        await admin
          .from("career_fee_payments")
          .update({
            status: "failed",
            metadata: { webhook_event: event, event_id: eventId, reason: paymentEntity?.error_description },
          })
          .eq("razorpay_order_id", orderId)
          .neq("status", "paid");
      } else {
        await admin
          .from("course_payments")
          .update({ status: "failed", webhook_event_id: eventId })
          .eq("razorpay_order_id", orderId)
          .not("status", "in", "(success,completed)");

        await logAudit(admin, {
          action: "razorpay_payment_failed",
          entityType: "payment_order",
          entityId: orderId,
          metadata: { event_id: eventId, reason: paymentEntity?.error_description },
        });
      }
    }

    return new Response(JSON.stringify({ received: true, event }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
      status: 200,
    });
  } catch (error) {
    return new Response(
      JSON.stringify({ error: error instanceof Error ? error.message : "Webhook processing error" }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" }, status: 400 },
    );
  }
});
