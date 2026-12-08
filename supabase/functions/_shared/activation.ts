import { createClient, SupabaseClient } from "https://esm.sh/@supabase/supabase-js@2.49.1";

export const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-razorpay-signature",
};

export function createServiceClient(): SupabaseClient {
  const url = Deno.env.get("SUPABASE_URL");
  const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!url || !serviceRoleKey) {
    throw new Error("Missing SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY");
  }
  return createClient(url, serviceRoleKey, { auth: { persistSession: false } });
}

export async function verifyHmacSha256Hex(secret: string, payload: string, expectedHex: string): Promise<boolean> {
  const encoder = new TextEncoder();
  const cryptoKey = await crypto.subtle.importKey(
    "raw",
    encoder.encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const sigBuffer = await crypto.subtle.sign("HMAC", cryptoKey, encoder.encode(payload));
  const generatedHex = Array.from(new Uint8Array(sigBuffer))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
  return generatedHex === expectedHex;
}

export async function logAudit(
  admin: SupabaseClient,
  params: {
    actorId?: string | null;
    action: string;
    entityType: string;
    entityId?: string | null;
    oldData?: Record<string, unknown> | null;
    newData?: Record<string, unknown> | null;
    metadata?: Record<string, unknown>;
  },
) {
  await admin.from("audit_logs").insert({
    actor_id: params.actorId ?? null,
    action: params.action,
    entity_type: params.entityType,
    entity_id: params.entityId ?? null,
    old_data: params.oldData ?? null,
    new_data: params.newData ?? null,
    metadata: params.metadata ?? {},
  });
}

export async function dispatchTransactionalEmail(
  admin: SupabaseClient,
  params: {
    userId?: string | null;
    recipientEmail: string;
    recipientName?: string | null;
    template: string;
    subject: string;
    htmlBody: string;
    metadata?: Record<string, unknown>;
  },
) {
  const resendKey = Deno.env.get("RESEND_API_KEY");
  const fromAddress = Deno.env.get("EMAIL_FROM") || "AADHYRA INNOVATIONS <noreply@aadhyrainnovations.in>";

  let status: "sent" | "failed" | "queued_provider_pending" = "queued_provider_pending";
  let providerMessageId: string | null = null;
  let errorMessage: string | null = null;

  if (resendKey) {
    try {
      const resp = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${resendKey}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          from: fromAddress,
          to: [params.recipientEmail],
          subject: params.subject,
          html: params.htmlBody,
        }),
      });
      const json = await resp.json();
      if (resp.ok) {
        status = "sent";
        providerMessageId = json.id || null;
      } else {
        status = "failed";
        errorMessage = json.message || "Email provider returned an error";
      }
    } catch (err) {
      status = "failed";
      errorMessage = err instanceof Error ? err.message : "Email dispatch failed";
    }
  } else {
    errorMessage = "RESEND_API_KEY not configured; email recorded in email_logs for delivery.";
  }

  await admin.from("email_logs").insert({
    user_id: params.userId ?? null,
    recipient_email: params.recipientEmail,
    recipient_name: params.recipientName ?? null,
    template: params.template,
    subject: params.subject,
    status,
    provider: resendKey ? "resend" : "transactional_queue",
    provider_message_id: providerMessageId,
    error_message: errorMessage,
    metadata: params.metadata ?? {},
  });

  return { status, providerMessageId };
}

function generateCode(prefix: string): string {
  const year = new Date().getFullYear();
  const suffix = Math.random().toString(36).substring(2, 8).toUpperCase();
  return `${prefix}-${year}-${suffix}`;
}

export async function activateVerifiedOrder(
  admin: SupabaseClient,
  params: {
    razorpayOrderId: string;
    razorpayPaymentId: string;
    razorpaySignature?: string | null;
    webhookEventId?: string | null;
    paymentMethod?: string | null;
  },
) {
  const { data: payment, error: payErr } = await admin
    .from("course_payments")
    .select("*")
    .eq("razorpay_order_id", params.razorpayOrderId)
    .maybeSingle();

  if (payErr || !payment) {
    throw new Error("Payment order record not found");
  }

  // Idempotency guard: if already completed/success, return existing state cleanly
  if (payment.status === "completed" || payment.status === "success") {
    const { data: existingIntern } = await admin
      .from("internships")
      .select("*")
      .eq("user_id", payment.user_id)
      .eq("program_type", payment.program_type || "software")
      .maybeSingle();

    return { alreadyActivated: true, payment, internship: existingIntern };
  }

  const nowIso = new Date().toISOString();

  // 1. Mark payment verified/success (matches base CHECK constraint: pending | success | failed)
  const { error: updatePayErr } = await admin
    .from("course_payments")
    .update({
      status: "success",
      razorpay_payment_id: params.razorpayPaymentId,
      razorpay_signature: params.razorpaySignature ?? payment.razorpay_signature,
      payment_method: params.paymentMethod ?? payment.payment_method ?? "razorpay",
      verified_at: nowIso,
      webhook_event_id: params.webhookEventId ?? payment.webhook_event_id,
    })
    .eq("id", payment.id);

  if (updatePayErr) throw updatePayErr;

  // 2. Activate enrollment
  if (payment.enrollment_id) {
    await admin
      .from("enrollments")
      .update({
        status: "active",
        plan_id: payment.plan_id,
        program_type: payment.program_type,
      })
      .eq("id", payment.enrollment_id);
  }

  const programType = payment.program_type as "hr" | "software" | null;
  let internshipRecord: Record<string, unknown> | null = null;

  if (programType === "hr" || programType === "software") {
    // Load enrollment course_id & plan duration
    const { data: enrollment } = await admin
      .from("enrollments")
      .select("course_id, user_id")
      .eq("id", payment.enrollment_id)
      .maybeSingle();

    const selectedDurationMonths = Math.min(
      6,
      Math.max(1, Number(payment.selected_duration_months) || (programType === "hr" ? 1 : 6)),
    );
    const durationDays = selectedDurationMonths * 30;
    const startDate = new Date();

    // Assign default trainer for software interns
    let defaultTrainerId: string | null = null;
    if (programType === "software") {
      const { data: trainer } = await admin
        .from("trainers")
        .select("id")
        .eq("is_active", true)
        .limit(1)
        .maybeSingle();
      defaultTrainerId = trainer?.id ?? null;
    }

    const internCode = generateCode(programType === "hr" ? "ADH-HR" : "ADH-SW");

    // Create or activate internship record
    const { data: existingIntern } = await admin
      .from("internships")
      .select("*")
      .eq("user_id", payment.user_id)
      .eq("program_type", programType)
      .maybeSingle();

    const effectiveStartDate = existingIntern?.start_date
      ? new Date(`${existingIntern.start_date}T00:00:00`)
      : startDate;
    const effectiveEndDate = new Date(effectiveStartDate.getTime() + durationDays * 24 * 60 * 60 * 1000);

    if (existingIntern) {
      const { data: updatedIntern, error: updIntErr } = await admin
        .from("internships")
        .update({
          status: "active",
          plan_id: payment.plan_id,
          enrollment_id: payment.enrollment_id,
          trainer_id: existingIntern.trainer_id ?? defaultTrainerId,
          start_date: effectiveStartDate.toISOString().slice(0, 10),
          end_date: effectiveEndDate.toISOString().slice(0, 10),
          duration_months: selectedDurationMonths,
        })
        .eq("id", existingIntern.id)
        .select("*")
        .single();
      if (updIntErr) throw updIntErr;
      internshipRecord = updatedIntern;
    } else {
      const { data: newIntern, error: insIntErr } = await admin
        .from("internships")
        .insert({
          user_id: payment.user_id,
          course_id: enrollment?.course_id,
          enrollment_id: payment.enrollment_id,
          plan_id: payment.plan_id,
          program_type: programType,
          intern_code: internCode,
          trainer_id: defaultTrainerId,
          batch_name: programType === "software" ? "Batch-2026-A" : "HR-Cohort-2026",
          status: "active",
          start_date: effectiveStartDate.toISOString().slice(0, 10),
          end_date: effectiveEndDate.toISOString().slice(0, 10),
          duration_months: selectedDurationMonths,
          stipend_status: "performance_based",
          fte_status: "performance_based",
        })
        .select("*")
        .single();
      if (insIntErr) throw insIntErr;
      internshipRecord = newIntern;
    }

    if (internshipRecord?.id) {
      await admin
        .from("intern_enrollment_documents")
        .update({ internship_id: String(internshipRecord.id), updated_at: new Date().toISOString() })
        .eq("user_id", payment.user_id)
        .eq("program_type", programType);
    }

    // Assign role (preserve admin if already admin)
    const targetRole = programType === "hr" ? "hr_intern" : "software_intern";
    await admin
      .from("user_roles")
      .upsert({ user_id: payment.user_id, role: targetRole }, { onConflict: "user_id,role" });

    // Start Task 1 at enrollment. Later task clocks begin when each task unlocks.
    if (programType === "hr" && internshipRecord?.id) {
      const internId = String(internshipRecord.id);
      const hrTasksSeed = [
        {
          internship_id: internId,
          user_id: payment.user_id,
          task_number: 1,
          title: "Task 1: Paid Software Intern Recruitment (Min 2)",
          target_count: 2,
          due_at: new Date(effectiveStartDate.getTime() + 5 * 24 * 60 * 60 * 1000).toISOString(),
        },
        {
          internship_id: internId,
          user_id: payment.user_id,
          task_number: 2,
          title: "Task 2: Paid HR Intern Recruitment (8-10 Interns)",
          target_count: 8,
          due_at: null,
        },
        {
          internship_id: internId,
          user_id: payment.user_id,
          task_number: 3,
          title: "Task 3: Capstone Specialization (Select 1)",
          target_count: 1,
          due_at: null,
        },
        {
          internship_id: internId,
          user_id: payment.user_id,
          task_number: 4,
          title: "Task 4: Student Project Acquisition (Min 5)",
          target_count: 5,
          due_at: null,
        },
      ];

      for (const t of hrTasksSeed) {
        await admin.from("hr_task_submissions").upsert(t, { onConflict: "internship_id,task_number", ignoreDuplicates: true });
      }
    }

    // Initialize sequential 6 Software Internship tasks if Software internship
    if (programType === "software" && internshipRecord?.id) {
      await admin.rpc("initialize_software_tasks_for_internship", {
        _internship_id: String(internshipRecord.id),
      });
    }

    // Load user profile & auth email for documents/invoice/email
    const [{ data: profile }, { data: authUserRes }] = await Promise.all([
      admin.from("profiles").select("full_name, mobile, qualification").eq("user_id", payment.user_id).maybeSingle(),
      admin.auth.admin.getUserById(payment.user_id),
    ]);

    const recipientEmail = authUserRes?.user?.email || "";
    const recipientName = profile?.full_name || "Intern";
    const resolvedInternCode = String(internshipRecord?.intern_code || internCode);
    const durationLabel = `${selectedDurationMonths} ${selectedDurationMonths === 1 ? "Month" : "Months"}`;
    const programTitle = programType === "hr"
      ? `HR Internship Program (${durationLabel})`
      : `Software Internship Program (${durationLabel})`;

    // Create Invoice
    const invoiceNumber = generateCode("INV-ADH");
    await admin.from("invoices").insert({
      invoice_number: invoiceNumber,
      user_id: payment.user_id,
      payment_id: payment.id,
      enrollment_id: payment.enrollment_id,
      program_type: programType,
      subtotal_inr: payment.amount,
      tax_inr: 0,
      total_inr: payment.amount,
      status: "paid",
      line_items: [{ description: programTitle, amount_inr: payment.amount, qty: 1 }],
      billing_details: {
        name: recipientName,
        email: recipientEmail,
        mobile: profile?.mobile ?? "",
        intern_code: resolvedInternCode,
        razorpay_payment_id: params.razorpayPaymentId,
        razorpay_order_id: params.razorpayOrderId,
      },
    });

    // Issue Offer Letter, ID Card, and Invoice document records
    const docsToInsert = [
      {
        user_id: payment.user_id,
        internship_id: String(internshipRecord?.id),
        doc_type: "offer_letter",
        doc_number: generateCode("OFR-ADH"),
        title: `${programTitle} — Offer Letter`,
        metadata: { intern_code: resolvedInternCode, program_type: programType, start_date: startDate.toISOString().slice(0, 10) },
      },
      {
        user_id: payment.user_id,
        internship_id: String(internshipRecord?.id),
        doc_type: "id_card",
        doc_number: generateCode("IDC-ADH"),
        title: `${programTitle} — Official Intern ID Card`,
        metadata: { intern_code: resolvedInternCode, program_type: programType, valid_until: effectiveEndDate.toISOString().slice(0, 10) },
      },
      {
        user_id: payment.user_id,
        internship_id: String(internshipRecord?.id),
        doc_type: "invoice",
        doc_number: invoiceNumber,
        title: `Enrollment Receipt — ${programTitle}`,
        metadata: { amount_inr: payment.amount, razorpay_payment_id: params.razorpayPaymentId },
      },
    ];

    for (const d of docsToInsert) {
      await admin.from("intern_documents").insert(d);
    }

    if (recipientEmail) {
      await dispatchTransactionalEmail(admin, {
        userId: payment.user_id,
        recipientEmail,
        recipientName,
        template: "internship_enrollment_activated",
        subject: `Welcome to AADHYRA INNOVATIONS — ${programTitle} Activated (${resolvedInternCode})`,
        htmlBody: `
          <h2>Enrollment Confirmed!</h2>
          <p>Dear ${recipientName},</p>
          <p>Your payment of <strong>INR ${payment.amount}</strong> (Payment ID: ${params.razorpayPaymentId}) has been verified and your <strong>${programTitle}</strong> is now active.</p>
          <p><strong>Intern ID:</strong> ${resolvedInternCode}<br/><strong>Invoice #:</strong> ${invoiceNumber}</p>
          <p>Please log in to your dashboard to download your Offer Letter, ID Card, and Invoice. Note: Stipend and FTE conversion opportunities are strictly performance-based and merit-evaluated upon admin approval.</p>
          <p>Regards,<br/>AADHYRA INNOVATIONS<br/>(UNIT OF AADHYRA TECH VANTA PVT LTD)</p>
        `,
        metadata: { intern_code: resolvedInternCode, invoice_number: invoiceNumber, program_type: programType },
      });
    }

    await logAudit(admin, {
      actorId: payment.user_id,
      action: "enrollment_activated",
      entityType: "internship",
      entityId: String(internshipRecord?.id || payment.enrollment_id),
      newData: {
        intern_code: resolvedInternCode,
        program_type: programType,
        amount_inr: payment.amount,
        razorpay_order_id: params.razorpayOrderId,
        razorpay_payment_id: params.razorpayPaymentId,
      },
    });
  }

  return { alreadyActivated: false, payment, internship: internshipRecord };
}
