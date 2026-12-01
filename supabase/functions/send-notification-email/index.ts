import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.49.1";
import { corsHeaders, createServiceClient, dispatchTransactionalEmail } from "../_shared/activation.ts";

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  try {
    const authHeader = req.headers.get("Authorization");
    if (!authHeader) {
      return new Response(JSON.stringify({ error: "Authorization required" }), {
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
    const { data: userData } = await userClient.auth.getUser();
    if (!userData?.user) {
      return new Response(JSON.stringify({ error: "Unauthorized" }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
        status: 401,
      });
    }

    const { to, name, type, subject, html, metadata } = await req.json();
    if (!to || !type) {
      return new Response(JSON.stringify({ error: "Missing recipient email or template type" }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
        status: 400,
      });
    }

    const admin = createServiceClient();
    const resolvedSubject = subject || `AADHYRA INNOVATIONS — Notification (${type})`;
    const resolvedHtml =
      html ||
      `<p>Dear ${name || "Learner"},</p><p>You have a new update regarding <strong>${type}</strong> on AADHYRA INNOVATIONS.</p><p>Regards,<br/>AADHYRA TECH VANTA PRIVATE LIMITED</p>`;

    const result = await dispatchTransactionalEmail(admin, {
      userId: userData.user.id,
      recipientEmail: to,
      recipientName: name || null,
      template: type,
      subject: resolvedSubject,
      htmlBody: resolvedHtml,
      metadata: metadata || {},
    });

    return new Response(JSON.stringify({ success: true, ...result }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
      status: 200,
    });
  } catch (error) {
    return new Response(
      JSON.stringify({ success: false, error: error instanceof Error ? error.message : "Email error" }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" }, status: 400 },
    );
  }
});
