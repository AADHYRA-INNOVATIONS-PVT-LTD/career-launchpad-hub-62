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

  try {
    const webhookSecret = Deno.env.get("RAZORPAY_WEBHOOK_SECRET");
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

    const admin = createServiceClient();

    if ((event === "payment.captured" || event === "order.paid") && orderId && paymentId) {
      await activateVerifiedOrder(admin, {
        razorpayOrderId: orderId,
        razorpayPaymentId: paymentId,
        webhookEventId: eventId,
        paymentMethod: method || "razorpay_webhook",
      });
    } else if (event === "payment.failed" && orderId) {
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
