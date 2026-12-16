import { untypedSupabase } from "@/lib/internshipDb";
import { fetchAllProjectPortalAccounts, type ProjectPortalAccount } from "@/lib/projectAccountsStore";
import {
  STUDENT_PROJECT_PRICE_OPTIONS,
  type HrStudentProject,
  type StudentProjectCategory,
  type StudentProjectPrice,
} from "@/types/internship";

export interface HrProjectLookupResult {
  project: HrStudentProject;
  portalAccount: ProjectPortalAccount | null;
}

const STORAGE_KEY = "aadhyra_hr_student_projects_v1";
export const STUDENT_PROJECTS_UPDATED_EVENT = "aadhyra:student-projects-updated";
const PAYMENT_PROOF_BUCKET = "student-project-payment-proofs";

export async function getStudentProjectPaymentProofUrl(storedValue?: string | null): Promise<string | null> {
  if (!storedValue) return null;
  if (/^(https?:|data:|blob:)/i.test(storedValue)) return storedValue;
  try {
    const { data, error } = await untypedSupabase.storage
      .from(PAYMENT_PROOF_BUCKET)
      .createSignedUrl(storedValue, 60 * 60);
    if (!error && data?.signedUrl) return data.signedUrl;
  } catch {
    // Older local-only records may not have a file in Supabase Storage.
  }
  return null;
}

function readLocalProjects(): HrStudentProject[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as HrStudentProject[]) : [];
  } catch {
    return [];
  }
}

function writeLocalProjects(projects: HrStudentProject[], emitEvent = true) {
  if (typeof window === "undefined") return;
  try {
    const nextValue = JSON.stringify(projects);
    if (window.localStorage.getItem(STORAGE_KEY) === nextValue) return;
    window.localStorage.setItem(STORAGE_KEY, nextValue);
    if (emitEvent) {
      window.dispatchEvent(new CustomEvent(STUDENT_PROJECTS_UPDATED_EVENT));
    }
  } catch {
    // Ignore storage quota errors
  }
}

function mergeProjects(remote: HrStudentProject[], local: HrStudentProject[]): HrStudentProject[] {
  const byCode = new Map<string, HrStudentProject>();
  for (const item of local) {
    byCode.set(item.project_code, item);
  }
  for (const item of remote) {
    byCode.set(item.project_code, item);
  }
  return Array.from(byCode.values()).sort(
    (a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime(),
  );
}

export function isValidProjectPrice(amount: number): amount is StudentProjectPrice {
  return amount === 3000 || (STUDENT_PROJECT_PRICE_OPTIONS as readonly number[]).includes(amount);
}

const projectPrefix = (category: StudentProjectCategory) =>
  category === "college_student" ? "STP" : category === "individual_client" ? "CLP" : "CMP";

export function generateProjectCode(
  projects: HrStudentProject[] = readLocalProjects(),
  category: StudentProjectCategory = "college_student",
  year = new Date().getFullYear(),
): string {
  const prefix = projectPrefix(category);
  const highestSequence = projects.reduce((highest, project) => {
    const match = new RegExp(`^${prefix}-(\\d+)-${year}$`, "i").exec(project.project_code.trim());
    return match ? Math.max(highest, Number(match[1])) : highest;
  }, 0);
  return `${prefix}-${String(highestSequence + 1).padStart(2, "0")}-${year}`;
}

async function allocateProjectCode(category: StudentProjectCategory): Promise<string> {
  const prefix = projectPrefix(category);
  const year = new Date().getFullYear();
  try {
    const { data, error } = await untypedSupabase.rpc("generate_hr_student_project_code", { p_category: category });
    if (!error && typeof data === "string" && new RegExp(`^${prefix}-\\d+-${year}$`, "i").test(data)) return data.toUpperCase();
  } catch {
    // Local code generation keeps the HR form usable while the migration is being applied.
  }
  return generateProjectCode(await fetchAllStudentProjects(), category, year);
}

export async function fetchAllStudentProjects(): Promise<HrStudentProject[]> {
  try {
    const { data, error } = await untypedSupabase
      .from("hr_student_projects")
      .select("*")
      .order("created_at", { ascending: false });
    if (!error && Array.isArray(data)) {
      const remote = (data as HrStudentProject[]).sort(
        (a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime(),
      );
      writeLocalProjects(remote, false);
      return remote;
    }
  } catch {
    // Table not migrated on live server yet; seamlessly use local store
  }
  return readLocalProjects();
}

export async function fetchHrStudentProjects(params: {
  internshipId?: string | null;
  hrInternId?: string | null;
}): Promise<HrStudentProject[]> {
  const all = await fetchAllStudentProjects();
  return all.filter((p) => {
    if (params.internshipId && p.internship_id === params.internshipId) return true;
    if (params.hrInternId && p.hr_intern_id === params.hrInternId) return true;
    return !params.internshipId && !params.hrInternId;
  });
}

export async function fetchStudentProjectByCode(projectCode: string): Promise<HrStudentProject | null> {
  const normalized = projectCode.trim().toUpperCase();
  if (!normalized) return null;

  try {
    const { data, error } = await untypedSupabase
      .from("hr_student_projects")
      .select("*")
      .eq("project_code", normalized)
      .maybeSingle();
    if (!error) {
      return (data as HrStudentProject | null) ?? null;
    }
  } catch {
    // Fall back cleanly to local store
  }

  const local = readLocalProjects();
  return local.find((p) => p.project_code.toUpperCase() === normalized) || null;
}

export async function createStudentProject(input: {
  internshipId?: string | null;
  hrInternId?: string | null;
  hrReferenceId?: string | null;
  hrInternName?: string | null;
  hrContactEmail?: string | null;
  studentName: string;
  college: string;
  year: string;
  contactName?: string;
  contactEmail?: string;
  mobile?: string;
  address?: string;
  requirements?: string;
  projectTitle: string;
  projectDescription: string;
  projectCategory?: StudentProjectCategory;
  durationDays?: number;
  paymentFlow?: "split" | "full";
  amountInr: number;
}): Promise<HrStudentProject> {
  const category = input.projectCategory ?? "college_student";
  const usesFullPayment = category === "college_student" || input.paymentFlow === "full";
  if (!Number.isInteger(input.amountInr) || !Number.isFinite(input.amountInr)) {
    throw new Error("Enter a valid whole-rupee project fee.");
  }
  if (input.amountInr < (usesFullPayment ? 2 : 4)) {
    throw new Error(usesFullPayment
      ? "Razorpay project payments must be at least ₹2."
      : "Set a total fee of at least ₹4 so both 50% installments are at least ₹2.");
  }
  if (category === "college_student" && !isValidProjectPrice(input.amountInr)) {
    throw new Error("College student project fee must be ₹4,000, ₹6,000, or ₹9,000.");
  }

  const now = new Date().toISOString();
  const advance = usesFullPayment ? 0 : Math.round(input.amountInr * 0.5);
  const balance = usesFullPayment ? 0 : input.amountInr - advance;
  const record: HrStudentProject = {
    id: typeof crypto !== "undefined" && "randomUUID" in crypto ? crypto.randomUUID() : `prj_${Date.now()}`,
    project_code: await allocateProjectCode(category),
    internship_id: input.internshipId ?? null,
    hr_intern_id: input.hrInternId ?? null,
    hr_reference_id: input.hrReferenceId ?? null,
    hr_intern_name: input.hrInternName ?? null,
    hr_contact_email: input.hrContactEmail?.trim() || null,
    project_category: category,
    project_portal_account_id: null,
    project_portal_user_id: null,
    contact_name: input.contactName?.trim() || null,
    contact_email: input.contactEmail?.trim() || null,
    mobile: input.mobile?.trim() || null,
    address: input.address?.trim() || null,
    requirements: input.requirements?.trim() || null,
    student_name: input.studentName.trim(),
    college: input.college.trim(),
    year: input.year.trim(),
    project_title: input.projectTitle.trim(),
    project_description: input.projectDescription.trim(),
    duration_days: input.durationDays ?? (category === "college_student" ? 3 : category === "individual_client" ? 7 : 15),
    student_user_id: null,
    amount_inr: input.amountInr,
    advance_amount_inr: advance,
    balance_amount_inr: balance,
    payment_status: usesFullPayment ? "awaiting_payment" : "awaiting_advance",
    advance_payment_id: null,
    advance_proof_url: null,
    advance_proof_name: null,
    advance_paid_at: null,
    balance_payment_id: null,
    balance_proof_url: null,
    balance_proof_name: null,
    balance_paid_at: null,
    payment_proof_url: null,
    payment_proof_name: null,
    payment_order_stage: null,
    payment_reference: null,
    payment_submitted_at: null,
    payment_rejected_stage: null,
    payment_rejection_note: null,
    payment_verified_at: null,
    payment_verified_by: null,
    assigned_software_intern_ref: null,
    work_status: "not_started",
    created_at: now,
    updated_at: now,
  };

  try {
    const { data, error } = await untypedSupabase
      .from("hr_student_projects")
      .insert({
        project_code: record.project_code,
        internship_id: record.internship_id,
        hr_intern_id: record.hr_intern_id,
        hr_reference_id: record.hr_reference_id,
        hr_intern_name: record.hr_intern_name,
        hr_contact_email: record.hr_contact_email,
        project_category: record.project_category,
        project_portal_account_id: record.project_portal_account_id,
        project_portal_user_id: record.project_portal_user_id,
        contact_name: record.contact_name,
        contact_email: record.contact_email,
        mobile: record.mobile,
        address: record.address,
        requirements: record.requirements,
        student_name: record.student_name,
        college: record.college,
        year: record.year,
        project_title: record.project_title,
        project_description: record.project_description,
        duration_days: record.duration_days,
        student_user_id: record.student_user_id,
        amount_inr: record.amount_inr,
        advance_amount_inr: record.advance_amount_inr,
        balance_amount_inr: record.balance_amount_inr,
        payment_status: record.payment_status,
      })
      .select("*")
      .single();
    if (error) {
      const dbError = error as { code?: string; message?: string; details?: string; hint?: string };
      const context = [dbError.details, dbError.hint ? `Hint: ${dbError.hint}` : null].filter(Boolean).join(" ");
      throw new Error(
        `Supabase rejected the project save${dbError.code ? ` (${dbError.code})` : ""}: ${dbError.message || "Unknown database error"}${context ? ` ${context}` : ""}`,
      );
    }
    if (data) {
      const inserted = data as HrStudentProject;
      writeLocalProjects([inserted, ...readLocalProjects().filter((p) => p.project_code !== inserted.project_code)]);
      return inserted;
    }
  } catch (err) {
    throw err;
  }

  throw new Error("Supabase completed the request but returned no project row. Check the table's row-level security SELECT policy and database migrations.");
}

export async function recordStudentProjectPayment(input: {
  projectCode: string;
  stage: "advance" | "balance";
  paymentId: string;
  proofUrl?: string | null;
  proofName?: string | null;
}): Promise<HrStudentProject> {
  const existing = await fetchStudentProjectByCode(input.projectCode);
  if (!existing) {
    throw new Error(`Project ${input.projectCode} not found.`);
  }
  if (input.stage === "balance" && existing.payment_status === "awaiting_advance") {
    throw new Error("Please complete the 50% advance payment first.");
  }

  const now = new Date().toISOString();
  const updated: HrStudentProject =
    input.stage === "advance"
      ? {
          ...existing,
          payment_status: existing.payment_status === "fully_paid" ? "fully_paid" : "advance_paid",
          advance_payment_id: input.paymentId.trim(),
          advance_proof_url: input.proofUrl ?? existing.advance_proof_url,
          advance_proof_name: input.proofName ?? existing.advance_proof_name,
          advance_paid_at: now,
          updated_at: now,
        }
      : {
          ...existing,
          payment_status: "fully_paid",
          balance_payment_id: input.paymentId.trim(),
          balance_proof_url: input.proofUrl ?? existing.balance_proof_url,
          balance_proof_name: input.proofName ?? existing.balance_proof_name,
          balance_paid_at: now,
          updated_at: now,
        };

  try {
    const patch =
      input.stage === "advance"
        ? {
            payment_status: updated.payment_status,
            advance_payment_id: updated.advance_payment_id,
            advance_proof_url: updated.advance_proof_url,
            advance_proof_name: updated.advance_proof_name,
            advance_paid_at: updated.advance_paid_at,
            updated_at: updated.updated_at,
          }
        : {
            payment_status: updated.payment_status,
            balance_payment_id: updated.balance_payment_id,
            balance_proof_url: updated.balance_proof_url,
            balance_proof_name: updated.balance_proof_name,
            balance_paid_at: updated.balance_paid_at,
            updated_at: updated.updated_at,
          };

    await untypedSupabase
      .from("hr_student_projects")
      .update(patch)
      .eq("project_code", existing.project_code);
  } catch {
    // Keep local update intact
  }

  const local = readLocalProjects();
  const next = local.some((p) => p.project_code === existing.project_code)
    ? local.map((p) => (p.project_code === existing.project_code ? updated : p))
    : [updated, ...local];
  writeLocalProjects(next);
  return updated;
}

export async function linkStudentProjectToUser(input: {
  projectCode: string;
  studentUserId: string;
}): Promise<HrStudentProject> {
  const existing = await fetchStudentProjectByCode(input.projectCode);
  if (!existing) throw new Error(`Project ${input.projectCode} not found.`);
  if (existing.student_user_id && existing.student_user_id !== input.studentUserId) {
    throw new Error("This project code is already linked to another student account.");
  }

  const updated = { ...existing, student_user_id: input.studentUserId, updated_at: new Date().toISOString() };
  try {
    const { data, error } = await untypedSupabase.rpc("claim_hr_student_project", {
      p_project_code: existing.project_code,
    });
    if (!error && data) {
      const claimed = data as HrStudentProject;
      const local = readLocalProjects();
      writeLocalProjects(local.some((p) => p.project_code === claimed.project_code)
        ? local.map((p) => p.project_code === claimed.project_code ? claimed : p)
        : [claimed, ...local]);
      return claimed;
    }
    if (error && existing.student_user_id && existing.student_user_id !== input.studentUserId) throw error;
  } catch {
    // Keep local project-code linking available before the project portal migration is applied.
  }
  const local = readLocalProjects();
  writeLocalProjects(local.some((p) => p.project_code === existing.project_code)
    ? local.map((p) => p.project_code === existing.project_code ? updated : p)
    : [updated, ...local]);
  return updated;
}

export async function linkProjectToPortalAccount(input: {
  projectCode: string;
  projectAccountId: string;
}): Promise<HrStudentProject> {
  const { data, error } = await untypedSupabase.rpc("link_hr_student_project_portal_account", {
    p_project_code: input.projectCode.trim().toUpperCase(),
    p_project_account_id: input.projectAccountId.trim().toUpperCase(),
  });
  if (error) throw error;
  if (!data) throw new Error("Supabase did not return the linked project.");
  const linked = data as HrStudentProject;
  const local = readLocalProjects();
  writeLocalProjects(local.some((project) => project.project_code === linked.project_code)
    ? local.map((project) => project.project_code === linked.project_code ? linked : project)
    : [linked, ...local]);
  return linked;
}

export async function submitStudentProjectPayment(input: {
  projectCode: string;
  studentUserId: string;
  proofUrl: string;
  proofName: string;
  paymentReference?: string | null;
  paymentStage?: "full" | "advance" | "balance";
}): Promise<HrStudentProject> {
  const existing = await fetchStudentProjectByCode(input.projectCode);
  if (!existing) throw new Error(`Project ${input.projectCode} not found.`);
  const stage = input.paymentStage ?? "full";
  if (existing.payment_status === "fully_paid") throw new Error("This project has already been fully paid and verified.");
  if (["payment_submitted", "advance_submitted", "balance_submitted"].includes(existing.payment_status)) {
    throw new Error("This payment proof is already waiting for HR review.");
  }
  const expectedLoginPrefix = existing.project_category === "college_student"
    ? "STP-"
    : existing.project_category === "individual_client"
      ? "CLP-"
      : "CMP-";
  const linkedPortalAccount = existing.project_portal_user_id === input.studentUserId &&
    Boolean(existing.project_portal_account_id?.toUpperCase().startsWith(expectedLoginPrefix));
  const linkedLegacyStudent = existing.project_category === "college_student" && existing.student_user_id === input.studentUserId;
  if (!linkedPortalAccount && !linkedLegacyStudent) {
    throw new Error(`This project must be linked to its ${expectedLoginPrefix} project login before submitting proof.`);
  }
  if (stage === "advance" && existing.payment_status !== "awaiting_advance" && !(existing.payment_status === "payment_rejected" && existing.payment_rejected_stage === "advance")) {
    throw new Error("This project is not ready for its advance proof.");
  }
  if (stage === "balance" && !["advance_paid", "awaiting_balance", "payment_rejected"].includes(existing.payment_status)) {
    throw new Error("HR must verify the advance before you pay the balance.");
  }
  if (stage === "balance" && existing.payment_status === "payment_rejected" && existing.payment_rejected_stage !== "balance") {
    throw new Error("Resubmit the rejected advance proof before continuing.");
  }

  const { data, error } = await untypedSupabase.rpc("submit_hr_student_project_payment", {
    p_project_code: existing.project_code,
    p_payment_stage: stage,
    p_proof_url: input.proofUrl,
    p_proof_name: input.proofName,
    p_payment_reference: input.paymentReference ?? null,
  });
  if (error) throw error;
  if (data) return replaceLocalProject(data as HrStudentProject);

  throw new Error("Supabase did not save the submitted payment proof.");
}

function replaceLocalProject(updated: HrStudentProject): HrStudentProject {
  const local = readLocalProjects();
  writeLocalProjects(local.some((project) => project.project_code === updated.project_code)
    ? local.map((project) => project.project_code === updated.project_code ? updated : project)
    : [updated, ...local]);
  return updated;
}

export async function reviewStudentProjectPayment(input: {
  projectCode: string;
  verifiedBy: string;
  paymentStage: "full" | "advance" | "balance";
  isValid: boolean;
  note?: string;
}): Promise<HrStudentProject> {
  const existing = await fetchStudentProjectByCode(input.projectCode);
  if (!existing) throw new Error(`Project ${input.projectCode} not found.`);
  const { data, error } = await untypedSupabase.rpc("review_hr_student_project_payment", {
      p_project_code: existing.project_code,
      p_payment_stage: input.paymentStage,
      p_is_valid: input.isValid,
      p_note: input.note || null,
  });
  if (error) throw error;
  if (data) return replaceLocalProject(data as HrStudentProject);
  throw new Error("Supabase did not save the HR payment review.");
}

export async function verifyStudentProjectPayment(input: {
  projectCode: string;
  verifiedBy: string;
}): Promise<HrStudentProject> {
  return reviewStudentProjectPayment({
    projectCode: input.projectCode,
    verifiedBy: input.verifiedBy,
    paymentStage: "full",
    isValid: true,
  });
}

export async function assignStudentProjectToSoftwareIntern(input: {
  projectCode: string;
  internReference: string;
}): Promise<HrStudentProject> {
  const existing = await fetchStudentProjectByCode(input.projectCode);
  if (!existing) throw new Error(`Project ${input.projectCode} not found.`);
  const category = existing.project_category ?? "college_student";
  const isFullyVerified = existing.payment_status === "fully_paid" && Boolean(existing.payment_verified_at);
  const isAdvanceVerified = category !== "college_student" && (
    Boolean(existing.advance_verified_at) ||
    ["advance_paid", "awaiting_balance", "balance_submitted"].includes(existing.payment_status)
  );
  if (!isFullyVerified && !isAdvanceVerified) {
    throw new Error(
      category === "college_student"
        ? "Verify full payment before assigning the project."
        : "Verify the 50% advance payment before assigning the project.",
    );
  }
  const internReference = input.internReference.trim();
  if (!internReference) throw new Error("Enter the Software Intern ID, email, or mobile number.");

  const { data, error } = await untypedSupabase.rpc("assign_hr_student_project_software_intern", {
      p_project_code: existing.project_code,
      p_intern_reference: internReference,
    });
  if (error) throw error;
  if (data) {
    const savedProject = data as HrStudentProject;
    // Bridge Task 4 assignment cleanly into hr_assigned_projects so it reflects in BOTH HR Projects & HR Assigned Projects tabs
    try {
      const { data: authData } = await untypedSupabase.auth.getUser();
      const dueIso = new Date(
        Date.now() + Math.max(1, savedProject.duration_days || 3) * 24 * 60 * 60 * 1000,
      ).toISOString();
      await untypedSupabase.from("hr_assigned_projects").upsert(
        {
          project_code: savedProject.project_code,
          intern_code: internReference.toUpperCase(),
          assigned_by_hr_id: savedProject.hr_intern_id || authData.user?.id || null,
          hr_reference_code: savedProject.hr_reference_id,
          assigned_by_name: savedProject.hr_intern_name || "HR Coordinator",
          project_title: savedProject.project_title,
          project_category:
            savedProject.project_category === "company"
              ? "Company Project"
              : savedProject.project_category === "individual_client"
              ? "Client Project"
              : "College Student Project",
          project_description: savedProject.project_description,
          problem_statement: savedProject.requirements || savedProject.project_description,
          requirements: savedProject.requirements
            ? savedProject.requirements.split(/\n|,/).map((r) => r.trim()).filter(Boolean)
            : [],
          expected_duration: `${savedProject.duration_days || 3} Days`,
          deadline: dueIso,
          expected_completion_date: dueIso,
          is_draft: false,
          status: "assigned",
        },
        { onConflict: "project_code" },
      );
    } catch {
      // Non-blocking sync if hr_assigned_projects isn't initialized in an isolated test env
    }
    return replaceLocalProject(savedProject);
  }
  throw new Error("Supabase did not save the Software Intern assignment.");
}

export async function updateStudentProjectWorkStatus(input: {
  projectCode: string;
  workStatus: HrStudentProject["work_status"];
  note?: string;
}): Promise<HrStudentProject> {
  const { data, error } = await untypedSupabase.rpc("update_hr_student_project_work_status", {
    p_project_code: input.projectCode,
    p_work_status: input.workStatus,
    p_note: input.note || null,
  });
  if (error) throw error;
  if (data) return replaceLocalProject(data as HrStudentProject);
  throw new Error("Supabase did not save the project status.");
}

export async function lookupHrProjectDetails(query: string): Promise<HrProjectLookupResult | null> {
  const normalized = query.trim().toUpperCase();
  if (!normalized) return null;

  try {
    const { data, error } = await untypedSupabase.rpc("hr_lookup_project_details", {
      p_query: normalized,
    });
    if (!error) {
      if (!data || typeof data !== "object") return null;
      const payload = data as { project?: HrStudentProject | null; portal_account?: ProjectPortalAccount | null };
      if (!payload.project) return null;
      return {
        project: payload.project,
        portalAccount: payload.portal_account ?? null,
      };
    }
  } catch {
    // Fall back cleanly when offline/unmigrated
  }

  const [projects, accounts] = await Promise.all([
    fetchAllStudentProjects(),
    fetchAllProjectPortalAccounts(),
  ]);
  const matched = projects.find(
    (p) =>
      p.project_code.toUpperCase() === normalized ||
      (p.project_portal_account_id || "").toUpperCase() === normalized,
  );
  if (!matched) return null;
  const matchedAccount = matched.project_portal_account_id
    ? accounts.find((a) => a.project_account_id.toUpperCase() === matched.project_portal_account_id?.toUpperCase()) ?? null
    : null;
  return { project: matched, portalAccount: matchedAccount };
}

export function countTask4Progress(projects: HrStudentProject[]) {
  const studentProjects = projects.filter((p) => (p.project_category ?? "college_student") === "college_student");
  const totalCount = studentProjects.length;
  const advancePaidCount = studentProjects.filter(
    (p) => p.payment_status === "advance_paid" || p.payment_status === "fully_paid" || p.payment_status === "payment_submitted",
  ).length;
  const submittedCount = studentProjects.filter((p) => p.payment_status === "payment_submitted").length;
  const fullyPaidCount = studentProjects.filter((p) => p.payment_status === "fully_paid").length;
  const isCompleted = fullyPaidCount >= 5;
  return {
    totalCount,
    advancePaidCount,
    submittedCount,
    fullyPaidCount,
    requiredCount: 5,
    isCompleted,
  };
}
