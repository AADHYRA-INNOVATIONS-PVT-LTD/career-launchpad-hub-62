import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.49.1";
import { corsHeaders, createServiceClient, logAudit } from "../_shared/activation.ts";

function base64UrlEncode(input: Uint8Array | string): string {
  const bytes = typeof input === "string" ? new TextEncoder().encode(input) : input;
  let binary = "";
  for (let i = 0; i < bytes.length; i++) binary += String.fromCharCode(bytes[i]);
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function pemToArrayBuffer(pem: string): ArrayBuffer {
  const cleaned = pem
    .replace(/-----BEGIN PRIVATE KEY-----/g, "")
    .replace(/-----END PRIVATE KEY-----/g, "")
    .replace(/\s+/g, "");
  const binary = atob(cleaned);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return bytes.buffer;
}

async function getGoogleAccessToken(serviceAccountJson: string): Promise<string> {
  const creds = JSON.parse(serviceAccountJson);
  const now = Math.floor(Date.now() / 1000);
  const header = base64UrlEncode(JSON.stringify({ alg: "RS256", typ: "JWT" }));
  const claimSet = base64UrlEncode(
    JSON.stringify({
      iss: creds.client_email,
      scope: "https://www.googleapis.com/auth/spreadsheets",
      aud: "https://oauth2.googleapis.com/token",
      exp: now + 3600,
      iat: now,
    }),
  );

  const key = await crypto.subtle.importKey(
    "pkcs8",
    pemToArrayBuffer(creds.private_key),
    { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const signatureBuffer = await crypto.subtle.sign(
    "RSASSA-PKCS1-v1_5",
    key,
    new TextEncoder().encode(`${header}.${claimSet}`),
  );
  const jwt = `${header}.${claimSet}.${base64UrlEncode(new Uint8Array(signatureBuffer))}`;

  const tokenResp = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer",
      assertion: jwt,
    }),
  });
  const tokenJson = await tokenResp.json();
  if (!tokenResp.ok || !tokenJson.access_token) {
    throw new Error(tokenJson.error_description || "Failed to obtain Google OAuth token");
  }
  return tokenJson.access_token;
}

async function writeSheetRange(accessToken: string, spreadsheetId: string, range: string, values: unknown[][]) {
  const url = `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(spreadsheetId)}/values/${encodeURIComponent(range)}?valueInputOption=USER_ENTERED`;
  const resp = await fetch(url, {
    method: "PUT",
    headers: {
      Authorization: `Bearer ${accessToken}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ range, majorDimension: "ROWS", values }),
  });
  if (!resp.ok) {
    const err = await resp.json();
    throw new Error(err?.error?.message || `Google Sheets API error on ${range}`);
  }
  return await resp.json();
}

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

    const admin = createServiceClient();
    const { data: adminRole } = await admin
      .from("user_roles")
      .select("role")
      .eq("user_id", userData.user.id)
      .eq("role", "admin")
      .maybeSingle();

    if (!adminRole) {
      return new Response(JSON.stringify({ error: "Admin privileges required" }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
        status: 403,
      });
    }

    const body = await req.json().catch(() => ({}));
    const entityType = (body?.entity_type as string) || "all";

    const [{ data: config }, { data: internships }, { data: payments }, { data: candidates }, { data: interviewers }, { data: clients }, { data: certificates }] =
      await Promise.all([
        admin.from("sheets_sync_config").select("*").limit(1).maybeSingle(),
        admin.from("internships").select("id, intern_code, user_id, program_type, status, start_date, end_date, completion_percentage").order("created_at", { ascending: false }),
        admin.from("course_payments").select("id, user_id, program_type, amount, status, razorpay_order_id, razorpay_payment_id, created_at").order("created_at", { ascending: false }),
        admin.from("candidates").select("id, hr_intern_id, task_number, candidate_type, full_name, email, phone, program_interested, verification_status, created_at").order("created_at", { ascending: false }),
        admin.from("interviewers").select("id, hr_intern_id, full_name, email, phone, company, domain, verification_status, created_at").order("created_at", { ascending: false }),
        admin.from("clients").select("id, hr_intern_id, company_name, contact_person, email, phone, service_scope, onboarding_status, created_at").order("created_at", { ascending: false }),
        admin.from("certificates").select("id, certificate_id, user_id, program_type, certificate_type, issue_date, verified").order("created_at", { ascending: false }),
      ]);

    const serviceAccountJson = Deno.env.get("GOOGLE_SERVICE_ACCOUNT_JSON");
    const spreadsheetId = config?.spreadsheet_id || Deno.env.get("GOOGLE_SHEETS_SPREADSHEET_ID");

    const totalCount =
      (internships?.length || 0) +
      (payments?.length || 0) +
      (candidates?.length || 0) +
      (interviewers?.length || 0) +
      (clients?.length || 0) +
      (certificates?.length || 0);

    if (!serviceAccountJson || !spreadsheetId) {
      await admin.from("sync_logs").insert({
        sync_target: "google_sheets",
        entity_type: entityType,
        records_synced: 0,
        status: "skipped_missing_credentials",
        details: { prepared_counts: { internships: internships?.length || 0, payments: payments?.length || 0, candidates: candidates?.length || 0, interviewers: interviewers?.length || 0, clients: clients?.length || 0, certificates: certificates?.length || 0 } },
        error_message: "Configure GOOGLE_SERVICE_ACCOUNT_JSON secret and Spreadsheet ID to push live rows.",
        triggered_by: userData.user.id,
      });

      return new Response(
        JSON.stringify({
          success: false,
          status: "skipped_missing_credentials",
          message: `Prepared ${totalCount} rows, but GOOGLE_SERVICE_ACCOUNT_JSON or Spreadsheet ID is not configured.`,
        }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" }, status: 200 },
      );
    }

    const accessToken = await getGoogleAccessToken(serviceAccountJson);
    const tabs = (config?.tabs_config as Record<string, string>) || {};

    if (entityType === "all" || entityType === "enrollments") {
      await writeSheetRange(accessToken, spreadsheetId, `${tabs.enrollments || "Enrollments"}!A1`, [
        ["Intern Code", "User ID", "Program", "Status", "Start Date", "End Date", "Progress %"],
        ...(internships || []).map((r) => [r.intern_code || "", r.user_id, r.program_type || "", r.status, r.start_date || "", r.end_date || "", r.completion_percentage || 0]),
      ]);
    }
    if (entityType === "all" || entityType === "payments") {
      await writeSheetRange(accessToken, spreadsheetId, `${tabs.payments || "Payments"}!A1`, [
        ["Payment Row ID", "User ID", "Program", "Amount INR", "Status", "Razorpay Order ID", "Razorpay Payment ID", "Created At"],
        ...(payments || []).map((r) => [r.id, r.user_id, r.program_type || "", r.amount, r.status, r.razorpay_order_id || "", r.razorpay_payment_id || "", r.created_at]),
      ]);
    }
    if (entityType === "all" || entityType === "hr_candidates") {
      await writeSheetRange(accessToken, spreadsheetId, `${tabs.hr_candidates || "HR_Candidates"}!A1`, [
        ["Candidate ID", "HR Intern User ID", "Task #", "Type", "Full Name", "Email", "Phone", "Program", "Status", "Created At"],
        ...(candidates || []).map((r) => [r.id, r.hr_intern_id, r.task_number, r.candidate_type, r.full_name, r.email, r.phone, r.program_interested, r.verification_status, r.created_at]),
      ]);
    }
    if (entityType === "all" || entityType === "interviewers") {
      await writeSheetRange(accessToken, spreadsheetId, `${tabs.interviewers || "Interviewers"}!A1`, [
        ["Interviewer ID", "HR Intern User ID", "Name", "Email", "Phone", "Company", "Domain", "Status", "Created At"],
        ...(interviewers || []).map((r) => [r.id, r.hr_intern_id, r.full_name, r.email, r.phone, r.company, r.domain, r.verification_status, r.created_at]),
      ]);
    }
    if (entityType === "all" || entityType === "clients") {
      await writeSheetRange(accessToken, spreadsheetId, `${tabs.clients || "Clients"}!A1`, [
        ["Client ID", "HR Intern User ID", "Company", "Contact", "Email", "Phone", "Scope", "Status", "Created At"],
        ...(clients || []).map((r) => [r.id, r.hr_intern_id, r.company_name, r.contact_person, r.email, r.phone, r.service_scope, r.onboarding_status, r.created_at]),
      ]);
    }
    if (entityType === "all" || entityType === "certificates") {
      await writeSheetRange(accessToken, spreadsheetId, `${tabs.certificates || "Certificates"}!A1`, [
        ["Certificate ID", "User ID", "Program", "Type", "Issue Date", "Verified"],
        ...(certificates || []).map((r) => [r.certificate_id, r.user_id, r.program_type || "", r.certificate_type, r.issue_date, r.verified ? "Yes" : "No"]),
      ]);
    }

    if (config?.id) {
      await admin.from("sheets_sync_config").update({ last_synced_at: new Date().toISOString() }).eq("id", config.id);
    }

    await admin.from("sync_logs").insert({
      sync_target: "google_sheets",
      entity_type: entityType,
      records_synced: totalCount,
      status: "success",
      details: { spreadsheet_id: spreadsheetId },
      triggered_by: userData.user.id,
    });

    await logAudit(admin, {
      actorId: userData.user.id,
      action: "google_sheets_sync",
      entityType: "sync_logs",
      newData: { entity_type: entityType, records_synced: totalCount },
    });

    return new Response(JSON.stringify({ success: true, status: "success", records_synced: totalCount }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
      status: 200,
    });
  } catch (error) {
    return new Response(
      JSON.stringify({ success: false, error: error instanceof Error ? error.message : "Sync failed" }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" }, status: 400 },
    );
  }
});
