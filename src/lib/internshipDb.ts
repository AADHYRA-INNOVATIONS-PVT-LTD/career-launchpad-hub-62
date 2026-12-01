import { supabase } from "@/integrations/supabase/client";
import type { SupabaseClient } from "@supabase/supabase-js";
import type {
  AssignmentRecord,
  AssignmentSubmission,
  AuditLogRecord,
  CandidateRecord,
  ClientRecord,
  EmailLogRecord,
  HrTaskSubmission,
  InternDocument,
  InternshipPlan,
  InternshipProgram,
  InternshipProject,
  InternshipRecord,
  InterviewerRecord,
  InvoiceRecord,
  ProgramType,
  SessionAttendance,
  SyncLogRecord,
  Task3Selection,
  TrainerRecord,
  TrainingSession,
} from "@/types/internship";

/**
 * Typed client accessor for tables added in 20261130000000_internship_management_system.sql
 * so components avoid scattered `any` casts while keeping generated types.ts untouched.
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export const untypedSupabase = supabase as unknown as SupabaseClient<any>;

export async function fetchInternshipProgramsWithPlans(): Promise<{
  programs: InternshipProgram[];
  plans: InternshipPlan[];
}> {
  const [{ data: programs }, { data: plans }] = await Promise.all([
    untypedSupabase.from("internship_programs").select("*").eq("is_active", true).order("code"),
    untypedSupabase.from("internship_plans").select("*").eq("is_active", true).order("fee_inr"),
  ]);
  return {
    programs: (programs || []) as InternshipProgram[],
    plans: (plans || []) as InternshipPlan[],
  };
}

export async function fetchUserInternships(userId: string): Promise<InternshipRecord[]> {
  const { data } = await untypedSupabase
    .from("internships")
    .select("*, trainer:trainers(*)")
    .eq("user_id", userId)
    .order("created_at", { ascending: false });
  return (data || []) as InternshipRecord[];
}

export async function fetchUserInternshipByProgram(
  userId: string,
  programType: ProgramType,
): Promise<InternshipRecord | null> {
  const { data } = await untypedSupabase
    .from("internships")
    .select("*, trainer:trainers(*)")
    .eq("user_id", userId)
    .eq("program_type", programType)
    .maybeSingle();
  return (data as InternshipRecord) || null;
}

export async function fetchUserDocuments(userId: string, internshipId?: string): Promise<InternDocument[]> {
  let query = untypedSupabase
    .from("intern_documents")
    .select("*")
    .eq("user_id", userId)
    .order("issued_at", { ascending: false });
  if (internshipId) query = query.eq("internship_id", internshipId);
  const { data } = await query;
  return (data || []) as InternDocument[];
}

export async function fetchUserInvoices(userId: string): Promise<InvoiceRecord[]> {
  const { data } = await untypedSupabase
    .from("invoices")
    .select("*")
    .eq("user_id", userId)
    .order("issued_at", { ascending: false });
  return (data || []) as InvoiceRecord[];
}

export async function fetchHrWorkspaceData(userId: string, internshipId: string) {
  const [tasksRes, candidatesRes, task3Res, projectsRes, interviewersRes, clientsRes, docsRes, invoicesRes, certsRes] =
    await Promise.all([
      untypedSupabase
        .from("hr_task_submissions")
        .select("*")
        .eq("internship_id", internshipId)
        .order("task_number"),
      untypedSupabase
        .from("candidates")
        .select("*")
        .eq("internship_id", internshipId)
        .order("created_at", { ascending: false }),
      untypedSupabase
        .from("task3_selections")
        .select("*")
        .eq("internship_id", internshipId)
        .maybeSingle(),
      untypedSupabase
        .from("internship_projects")
        .select("*")
        .eq("internship_id", internshipId)
        .eq("program_type", "hr")
        .order("submitted_at", { ascending: false }),
      untypedSupabase
        .from("interviewers")
        .select("*")
        .eq("internship_id", internshipId)
        .order("created_at", { ascending: false }),
      untypedSupabase
        .from("clients")
        .select("*")
        .eq("internship_id", internshipId)
        .order("created_at", { ascending: false }),
      fetchUserDocuments(userId, internshipId),
      fetchUserInvoices(userId),
      supabase
        .from("certificates")
        .select("*")
        .eq("user_id", userId)
        .order("issue_date", { ascending: false }),
    ]);

  return {
    tasks: (tasksRes.data || []) as HrTaskSubmission[],
    candidates: (candidatesRes.data || []) as CandidateRecord[],
    task3Selection: (task3Res.data as Task3Selection) || null,
    projects: (projectsRes.data || []) as InternshipProject[],
    interviewers: (interviewersRes.data || []) as InterviewerRecord[],
    clients: (clientsRes.data || []) as ClientRecord[],
    documents: docsRes,
    invoices: invoicesRes,
    certificates: certsRes.data || [],
  };
}

export async function fetchSoftwareWorkspaceData(userId: string, internshipId: string) {
  const [sessionsRes, attendanceRes, assignmentsRes, submissionsRes, projectsRes, docsRes, invoicesRes, certsRes] =
    await Promise.all([
      untypedSupabase
        .from("training_sessions")
        .select("*, trainer:trainers(*)")
        .eq("program_code", "software")
        .order("session_date", { ascending: true }),
      untypedSupabase
        .from("session_attendance")
        .select("*")
        .eq("user_id", userId),
      untypedSupabase
        .from("assignments")
        .select("*")
        .eq("program_code", "software")
        .eq("is_active", true)
        .order("week_number", { ascending: true }),
      untypedSupabase
        .from("assignment_submissions")
        .select("*")
        .eq("user_id", userId),
      untypedSupabase
        .from("internship_projects")
        .select("*")
        .eq("internship_id", internshipId)
        .eq("program_type", "software")
        .order("submitted_at", { ascending: false }),
      fetchUserDocuments(userId, internshipId),
      fetchUserInvoices(userId),
      supabase
        .from("certificates")
        .select("*")
        .eq("user_id", userId)
        .order("issue_date", { ascending: false }),
    ]);

  return {
    sessions: (sessionsRes.data || []) as TrainingSession[],
    attendance: (attendanceRes.data || []) as SessionAttendance[],
    assignments: (assignmentsRes.data || []) as AssignmentRecord[],
    assignmentSubmissions: (submissionsRes.data || []) as AssignmentSubmission[],
    projects: (projectsRes.data || []) as InternshipProject[],
    documents: docsRes,
    invoices: invoicesRes,
    certificates: certsRes.data || [],
  };
}

export function loadRazorpayCheckoutScript(): Promise<boolean> {
  if (typeof window !== "undefined" && window.Razorpay) {
    return Promise.resolve(true);
  }
  return new Promise((resolve) => {
    const script = document.createElement("script");
    script.src = "https://checkout.razorpay.com/v1/checkout.js";
    script.async = true;
    script.onload = () => resolve(true);
    script.onerror = () => resolve(false);
    document.body.appendChild(script);
  });
}

export function exportRowsToCsv(headers: string[], rows: Array<Array<string | number>>, filename: string) {
  const escape = (val: string | number) => {
    const str = String(val ?? "");
    return /[",\n]/.test(str) ? `"${str.replace(/"/g, '""')}"` : str;
  };
  const csv = [headers.map(escape).join(","), ...rows.map((r) => r.map(escape).join(","))].join("\n");
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `${filename}.csv`;
  a.click();
  URL.revokeObjectURL(url);
}

export type {
  TrainerRecord,
  EmailLogRecord,
  SyncLogRecord,
  AuditLogRecord,
};
