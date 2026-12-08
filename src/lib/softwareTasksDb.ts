import { z } from "zod";
import { supabase } from "@/integrations/supabase/client";
import { untypedSupabase } from "@/lib/internshipDb";
import { SIX_STAGE_SOFTWARE_TASKS } from "@/lib/softwareTasksCatalog";
import {
  SOFTWARE_EVALUATION_RUBRIC,
  type HrAssignedProject,
  type InternshipRecord,
  type SoftwareTask,
  type SoftwareTaskAdminMaterial,
  type SoftwareTaskAssignment,
  type SoftwareTaskEvaluation,
  type SoftwareTaskEvaluationDecision,
  type SoftwareTaskNumber,
  type SoftwareTaskSubmission,
  type SoftwareTaskSupportingFile,
} from "@/types/internship";

export const SOFTWARE_TASK_BUCKET = "software-task-files";
export const MAX_SUPPORTING_FILE_BYTES = 10 * 1024 * 1024; // 10 MB
export const ALLOWED_SUPPORTING_MIME_TYPES = new Set([
  "application/pdf",
  "application/zip",
  "application/x-zip-compressed",
  "application/msword",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  "text/plain",
  "text/markdown",
  "image/png",
  "image/jpeg",
  "image/webp",
]);

const optionalHttpUrlSchema = z
  .string()
  .trim()
  .optional()
  .default("")
  .refine(
    (val) => {
      if (!val) return true;
      try {
        const parsed = new URL(val);
        return parsed.protocol === "https:" || parsed.protocol === "http:";
      } catch {
        return false;
      }
    },
    { message: "Enter a valid http:// or https:// URL" },
  );

export const softwareTaskSubmissionSchema = z.object({
  github_repo_url: z
    .string()
    .trim()
    .min(1, "GitHub repository URL is required")
    .refine(
      (val) => {
        try {
          const parsed = new URL(val);
          return parsed.protocol === "https:" || parsed.protocol === "http:";
        } catch {
          return false;
        }
      },
      { message: "Enter a valid GitHub repository URL (https://...)" },
    ),
  live_deployment_url: optionalHttpUrlSchema,
  project_description: z
    .string()
    .trim()
    .min(20, "Project description must be at least 20 characters explaining your implementation"),
  technical_doc_url: optionalHttpUrlSchema,
  additional_comments: z.string().trim().max(2000, "Additional comments must be under 2000 characters").optional().default(""),
});

export type SoftwareTaskSubmissionFormInput = z.input<typeof softwareTaskSubmissionSchema>;

export interface RubricScoresInput {
  functionality_score: number;
  code_quality_score: number;
  ui_ux_score: number;
  problem_solving_score: number;
  db_api_score: number;
  documentation_score: number;
}

export const rubricEvaluationSchema = z.object({
  functionality_score: z.number().int().min(0).max(25),
  code_quality_score: z.number().int().min(0).max(20),
  ui_ux_score: z.number().int().min(0).max(15),
  problem_solving_score: z.number().int().min(0).max(15),
  db_api_score: z.number().int().min(0).max(15),
  documentation_score: z.number().int().min(0).max(10),
  decision: z.enum(["approved", "revision_requested"]),
  technical_feedback: z.string().trim().min(5, "Please add clear technical feedback"),
  is_published: z.boolean(),
});

// Strictly enforce sequential locking (Task 1 open -> Tasks 2–6 locked until prior stage is completed & approved)
export const SOFTWARE_TASKS_TEST_UNLOCK_ALL = false;

export const DEV_PREVIEW_SOFTWARE_TASKS: SoftwareTask[] = import.meta.env.DEV
  ? SIX_STAGE_SOFTWARE_TASKS
  : [];

/**
 * Merges DB rows with the canonical Six-Stage Technical Assessment catalog so interactive
 * challenges, broken code snippets, SQL datasets, code-review source files, and all 6 stages
 * always render cleanly—even before the Supabase Six-Stage SQL migration is applied—without ever
 * including Admin-only answers or hidden test cases.
 */
export function enrichSoftwareTaskWithCatalog(task: SoftwareTask): SoftwareTask {
  const canonical = SIX_STAGE_SOFTWARE_TASKS.find((c) => c.task_number === task.task_number);
  if (!canonical) return task;

  // If the DB still holds legacy 4-project curriculum rows (different slug), upgrade all visible
  // curriculum fields cleanly to the Six-Stage Assessment while keeping the DB row's UUID `id`.
  const isLegacyCurriculumRow = Boolean(task.slug && task.slug !== canonical.slug && !task.slug.startsWith("task-"));
  if (isLegacyCurriculumRow) {
    return {
      ...canonical,
      id: task.id,
      is_active: task.is_active,
      created_at: task.created_at,
      updated_at: task.updated_at,
    };
  }

  const dbPayload = task.assessment_payload;
  const hasRichPayload = Boolean(
    dbPayload?.challenges?.length ||
      dbPayload?.debugging_exercises?.length ||
      dbPayload?.api_db_assessment?.sample_tables?.length ||
      dbPayload?.code_review?.source_files?.length ||
      dbPayload?.project_stage?.project_domains?.length,
  );

  return {
    ...canonical,
    ...task,
    introduction: task.introduction && task.introduction.trim().length > 0 ? task.introduction : canonical.introduction,
    deadline_note: task.deadline_note && task.deadline_note.trim().length > 0 ? task.deadline_note : canonical.deadline_note,
    common_mistakes:
      task.common_mistakes && task.common_mistakes.length > 0 ? task.common_mistakes : canonical.common_mistakes,
    plagiarism_guidelines:
      task.plagiarism_guidelines && task.plagiarism_guidelines.length > 0
        ? task.plagiarism_guidelines
        : canonical.plagiarism_guidelines,
    rubric_breakdown:
      task.rubric_breakdown && task.rubric_breakdown.length > 0 ? task.rubric_breakdown : canonical.rubric_breakdown,
    assessment_payload: hasRichPayload ? dbPayload : canonical.assessment_payload,
  };
}

export function mergeWithSixStageCatalog(dbTasks: SoftwareTask[]): SoftwareTask[] {
  return SIX_STAGE_SOFTWARE_TASKS.map((canonical) => {
    const dbRow = dbTasks.find((t) => t.task_number === canonical.task_number);
    return dbRow ? enrichSoftwareTaskWithCatalog(dbRow) : canonical;
  });
}


export function computeTotalRubricMarks(scores: RubricScoresInput): number {
  return (
    Math.min(25, Math.max(0, Math.round(scores.functionality_score || 0))) +
    Math.min(20, Math.max(0, Math.round(scores.code_quality_score || 0))) +
    Math.min(15, Math.max(0, Math.round(scores.ui_ux_score || 0))) +
    Math.min(15, Math.max(0, Math.round(scores.problem_solving_score || 0))) +
    Math.min(15, Math.max(0, Math.round(scores.db_api_score || 0))) +
    Math.min(10, Math.max(0, Math.round(scores.documentation_score || 0)))
  );
}

/**
 * Resolves effective sequential lock & status rules from persisted assignments/submissions/evaluations:
 * Task 1 is always unlocked for an active software intern.
 * Task N (N > 1) unlocks only when Task N-1 is completed or its submission is approved.
 */
export function resolveSoftwareTaskStates(
  tasks: SoftwareTask[],
  assignments: SoftwareTaskAssignment[],
  submissions: SoftwareTaskSubmission[],
  evaluations: SoftwareTaskEvaluation[],
  options?: { unlockAllForTesting?: boolean },
) {
  const orderedTasks = [...tasks].sort((a, b) => a.task_number - b.task_number).map(enrichSoftwareTaskWithCatalog);
  let previousCompleted = true;

  const items = orderedTasks.map((task) => {
    const assignment = assignments.find((a) => a.task_id === task.id || a.task_number === task.task_number) ?? null;
    const submission =
      submissions.find((s) => s.task_id === task.id || s.task_number === task.task_number) ?? null;
    const evaluation =
      evaluations.find((e) => (assignment && e.assignment_id === assignment.id) || e.task_number === task.task_number) ??
      null;

    const isCompleted =
      assignment?.status === "completed" ||
      submission?.status === "approved" ||
      (evaluation?.decision === "approved" && evaluation.is_published);

    const isUnlocked = options?.unlockAllForTesting
      ? true
      : task.task_number === 1
      ? true
      : previousCompleted || (assignment !== null && assignment.status !== "locked");

    const effectiveStatus: SoftwareTaskAssignment["status"] = isCompleted
      ? "completed"
      : !isUnlocked
      ? "locked"
      : submission?.status === "revision_requested" || assignment?.status === "revision_requested"
      ? "revision_requested"
      : submission
      ? "submitted"
      : assignment?.status && assignment.status !== "locked"
      ? assignment.status
      : "assigned";

    previousCompleted = isCompleted;

    return {
      task,
      assignment,
      submission,
      evaluation,
      isUnlocked,
      isCompleted,
      effectiveStatus,
    };
  });

  const totalCount = items.length;
  const completedCount = items.filter((i) => i.isCompleted).length;
  const submittedCount = items.filter((i) => i.submission !== null).length;
  const pendingCount = items.filter((i) => !i.isCompleted).length;
  const evaluatedPublishedCount = items.filter((i) => i.evaluation !== null && i.evaluation.is_published).length;
  const progressPercentage = totalCount > 0 ? Math.round((completedCount / totalCount) * 100) : 0;

  return {
    items,
    summary: {
      totalCount,
      completedCount,
      pendingCount,
      submittedCount,
      evaluatedPublishedCount,
      progressPercentage,
    },
  };
}

export interface SoftwareTasksWorkspace {
  tasks: SoftwareTask[];
  assignments: SoftwareTaskAssignment[];
  submissions: SoftwareTaskSubmission[];
  evaluations: SoftwareTaskEvaluation[];
}

export async function fetchCandidateSoftwareTasksWorkspace(
  userId: string,
  internshipId: string,
): Promise<SoftwareTasksWorkspace> {
  // Ensure existing active interns automatically receive Task 01–06 sequential assignments idempotently
  await untypedSupabase.rpc("initialize_software_tasks_for_internship", {
    _internship_id: internshipId,
  });

  const [tasksRes, assignmentsRes, submissionsRes, evaluationsRes] = await Promise.all([
    untypedSupabase.from("software_tasks").select("*").eq("is_active", true).order("task_number"),
    untypedSupabase
      .from("software_task_assignments")
      .select("*")
      .eq("internship_id", internshipId)
      .order("task_number"),
    untypedSupabase
      .from("software_task_submissions")
      .select("*")
      .eq("internship_id", internshipId)
      .order("task_number"),
    untypedSupabase
      .from("software_task_evaluations")
      .select("*")
      .eq("user_id", userId)
      .eq("internship_id", internshipId)
      .eq("is_published", true)
      .order("task_number"),
  ]);

  if (tasksRes.error) throw tasksRes.error;
  if (assignmentsRes.error) throw assignmentsRes.error;
  if (submissionsRes.error) throw submissionsRes.error;
  if (evaluationsRes.error) throw evaluationsRes.error;

  const rawTasks = (tasksRes.data || []) as SoftwareTask[];
  return {
    tasks: mergeWithSixStageCatalog(rawTasks),
    assignments: (assignmentsRes.data || []) as SoftwareTaskAssignment[],
    submissions: (submissionsRes.data || []) as SoftwareTaskSubmission[],
    evaluations: (evaluationsRes.data || []) as SoftwareTaskEvaluation[],
  };
}

export async function uploadSoftwareTaskSupportingFile(
  userId: string,
  taskNumber: number,
  file: File,
): Promise<SoftwareTaskSupportingFile> {
  if (file.size > MAX_SUPPORTING_FILE_BYTES) {
    throw new Error(`File "${file.name}" exceeds 10 MB size limit.`);
  }
  if (file.type && !ALLOWED_SUPPORTING_MIME_TYPES.has(file.type)) {
    throw new Error(`Unsupported file type (${file.type}) for "${file.name}".`);
  }

  const sanitizedName = file.name.replace(/[^a-zA-Z0-9._-]/g, "_");
  const storagePath = `${userId}/task-${taskNumber}/${Date.now()}-${sanitizedName}`;

  const { error } = await supabase.storage.from(SOFTWARE_TASK_BUCKET).upload(storagePath, file, {
    upsert: false,
    contentType: file.type || "application/octet-stream",
  });
  if (error) throw error;

  return {
    name: file.name,
    path: storagePath,
    size: file.size,
    mime_type: file.type || "application/octet-stream",
    uploaded_at: new Date().toISOString(),
  };
}

export async function createSupportingFileSignedUrl(filePath: string): Promise<string> {
  const { data, error } = await supabase.storage.from(SOFTWARE_TASK_BUCKET).createSignedUrl(filePath, 300);
  if (error || !data?.signedUrl) {
    throw error || new Error("Could not generate download link");
  }
  return data.signedUrl;
}

export async function upsertCandidateSoftwareTaskSubmission(params: {
  assignmentId: string;
  internshipId: string;
  userId: string;
  taskId: string;
  taskNumber: SoftwareTaskNumber;
  form: SoftwareTaskSubmissionFormInput;
  supportingFiles: SoftwareTaskSupportingFile[];
}): Promise<SoftwareTaskSubmission> {
  const validated = softwareTaskSubmissionSchema.parse(params.form);
  const nowIso = new Date().toISOString();

  const { data, error } = await untypedSupabase
    .from("software_task_submissions")
    .upsert(
      {
        assignment_id: params.assignmentId,
        internship_id: params.internshipId,
        user_id: params.userId,
        task_id: params.taskId,
        task_number: params.taskNumber,
        github_repo_url: validated.github_repo_url,
        live_deployment_url: validated.live_deployment_url || null,
        project_description: validated.project_description,
        technical_doc_url: validated.technical_doc_url || null,
        additional_comments: validated.additional_comments || null,
        supporting_files: params.supportingFiles,
        status: "submitted",
        submitted_at: nowIso,
      },
      { onConflict: "assignment_id" },
    )
    .select("*")
    .single();

  if (error) throw error;

  const { error: assignErr } = await untypedSupabase
    .from("software_task_assignments")
    .update({ status: "submitted" })
    .eq("id", params.assignmentId)
    .eq("user_id", params.userId);
  if (assignErr) throw assignErr;

  return data as SoftwareTaskSubmission;
}

export interface AdminSoftwareWorkspaceRow {
  internship: InternshipRecord & { profile_name: string; profile_mobile: string | null };
  assignments: SoftwareTaskAssignment[];
  submissions: SoftwareTaskSubmission[];
  evaluations: SoftwareTaskEvaluation[];
}

export async function fetchAdminSoftwareTasksWorkspace() {
  const [tasksRes, internsRes, profilesRes, assignRes, subRes, evalRes] = await Promise.all([
    untypedSupabase.from("software_tasks").select("*").order("task_number"),
    untypedSupabase
      .from("internships")
      .select("*, trainer:trainers(*)")
      .eq("program_type", "software")
      .order("created_at", { ascending: false }),
    supabase.from("profiles").select("user_id, full_name, mobile"),
    untypedSupabase.from("software_task_assignments").select("*").order("task_number"),
    untypedSupabase.from("software_task_submissions").select("*").order("submitted_at", { ascending: false }),
    untypedSupabase.from("software_task_evaluations").select("*").order("evaluated_at", { ascending: false }),
  ]);

  if (tasksRes.error) throw tasksRes.error;
  if (internsRes.error) throw internsRes.error;
  if (profilesRes.error) throw profilesRes.error;
  if (assignRes.error) throw assignRes.error;
  if (subRes.error) throw subRes.error;
  if (evalRes.error) throw evalRes.error;

  const tasks = mergeWithSixStageCatalog((tasksRes.data || []) as SoftwareTask[]);
  const assignments = (assignRes.data || []) as SoftwareTaskAssignment[];
  const submissions = (subRes.data || []) as SoftwareTaskSubmission[];
  const evaluations = (evalRes.data || []) as SoftwareTaskEvaluation[];
  const profiles = profilesRes.data || [];

  const interns: AdminSoftwareWorkspaceRow[] = ((internsRes.data || []) as InternshipRecord[]).map((intern) => {
    const profile = profiles.find((p) => p.user_id === intern.user_id);
    return {
      internship: {
        ...intern,
        profile_name: profile?.full_name || "Software Intern",
        profile_mobile: profile?.mobile || null,
      },
      assignments: assignments.filter((a) => a.internship_id === intern.id),
      submissions: submissions.filter((s) => s.internship_id === intern.id),
      evaluations: evaluations.filter((e) => e.internship_id === intern.id),
    };
  });

  return { tasks, interns, assignments, submissions, evaluations };
}

export async function adminAssignAndSaveDeadline(params: {
  internshipId: string;
  taskNumber: number;
  deadline: string;
  status?: SoftwareTaskAssignment["status"];
  adminUserId?: string;
}) {
  await untypedSupabase.rpc("initialize_software_tasks_for_internship", {
    _internship_id: params.internshipId,
  });

  const patch: Record<string, unknown> = {
    deadline: new Date(params.deadline).toISOString(),
  };
  if (params.status) {
    patch.status = params.status;
  }
  if (params.adminUserId) {
    patch.assigned_by = params.adminUserId;
  }

  const { error } = await untypedSupabase
    .from("software_task_assignments")
    .update(patch)
    .eq("internship_id", params.internshipId)
    .eq("task_number", params.taskNumber);
  if (error) throw error;
}

export async function adminSaveSoftwareTaskEvaluation(params: {
  adminUserId: string;
  submission: SoftwareTaskSubmission;
  scores: RubricScoresInput;
  decision: SoftwareTaskEvaluationDecision;
  technicalFeedback: string;
  isPublished: boolean;
}) {
  const validated = rubricEvaluationSchema.parse({
    ...params.scores,
    decision: params.decision,
    technical_feedback: params.technicalFeedback,
    is_published: params.isPublished,
  });

  const nowIso = new Date().toISOString();

  const { error: evalErr } = await untypedSupabase.from("software_task_evaluations").upsert(
    {
      submission_id: params.submission.id,
      assignment_id: params.submission.assignment_id,
      internship_id: params.submission.internship_id,
      user_id: params.submission.user_id,
      task_number: params.submission.task_number,
      functionality_score: validated.functionality_score,
      code_quality_score: validated.code_quality_score,
      ui_ux_score: validated.ui_ux_score,
      problem_solving_score: validated.problem_solving_score,
      db_api_score: validated.db_api_score,
      documentation_score: validated.documentation_score,
      decision: validated.decision,
      technical_feedback: validated.technical_feedback,
      is_published: validated.is_published,
      published_at: validated.is_published ? nowIso : null,
      evaluated_by: params.adminUserId,
      evaluated_at: nowIso,
    },
    { onConflict: "submission_id" },
  );
  if (evalErr) throw evalErr;

  const isApproved = validated.decision === "approved";

  const { error: subErr } = await untypedSupabase
    .from("software_task_submissions")
    .update({ status: isApproved ? "approved" : "revision_requested" })
    .eq("id", params.submission.id);
  if (subErr) throw subErr;

  const { error: assignErr } = await untypedSupabase
    .from("software_task_assignments")
    .update({
      status: isApproved ? "completed" : "revision_requested",
      completed_at: isApproved ? nowIso : null,
    })
    .eq("id", params.submission.assignment_id);
  if (assignErr) throw assignErr;

  // Sequential Unlock: when Task N (1..5) is approved, automatically unlock Task N+1 if currently locked!
  if (isApproved && params.submission.task_number < 6) {
    const nextTaskNum = params.submission.task_number + 1;
    await untypedSupabase
      .from("software_task_assignments")
      .update({ status: "assigned" })
      .eq("internship_id", params.submission.internship_id)
      .eq("task_number", nextTaskNum)
      .eq("status", "locked");
  }

  // Keep overall internship completion_percentage synced cleanly across all 6 stages
  const { data: allAssigns } = await untypedSupabase
    .from("software_task_assignments")
    .select("status")
    .eq("internship_id", params.submission.internship_id);

  const assignList = (allAssigns || []) as { status: string }[];
  const completedTasks = assignList.filter((a) => a.status === "completed").length;
  const totalTasks = Math.max(6, assignList.length);
  const pct = Math.min(100, Math.round((completedTasks / totalTasks) * 100));

  await untypedSupabase
    .from("internships")
    .update({ completion_percentage: pct })
    .eq("id", params.submission.internship_id);

  await untypedSupabase.from("audit_logs").insert({
    actor_id: params.adminUserId,
    action: `software_task_${validated.decision}`,
    entity_type: "software_task_evaluations",
    entity_id: params.submission.id,
    new_data: {
      task_number: params.submission.task_number,
      total_marks: computeTotalRubricMarks(validated),
      is_published: validated.is_published,
    },
  });
}

export async function fetchAdminSoftwareTaskMaterials(): Promise<SoftwareTaskAdminMaterial[]> {
  const { data, error } = await untypedSupabase
    .from("software_task_admin_materials")
    .select("*")
    .order("task_number", { ascending: true });
  if (error) throw error;
  return (data || []) as SoftwareTaskAdminMaterial[];
}

export async function fetchHrAssignedProjectsForIntern(
  userId: string,
  internCode?: string | null,
): Promise<HrAssignedProject[]> {
  const filters: string[] = [];
  if (userId.trim()) {
    filters.push(`software_intern_id.eq.${userId.trim()}`);
  }
  if (internCode && internCode.trim()) {
    filters.push(`intern_code.ilike.${internCode.trim()}`);
  }
  if (filters.length === 0) {
    return [];
  }
  const { data, error } = await untypedSupabase
    .from("hr_assigned_projects")
    .select("*")
    .or(filters.join(","))
    .order("deadline", { ascending: true });
  if (error) throw error;
  return (data || []) as HrAssignedProject[];
}

export async function submitHrAssignedProject(params: {
  projectId: string;
  userId: string;
  githubUrl: string;
  liveUrl?: string;
  docUrl?: string;
  notes: string;
  supportingFiles?: SoftwareTaskSupportingFile[];
}): Promise<HrAssignedProject> {
  const validated = softwareTaskSubmissionSchema.parse({
    github_repo_url: params.githubUrl,
    live_deployment_url: params.liveUrl || "",
    technical_doc_url: params.docUrl || "",
    project_description: params.notes,
    additional_comments: "",
  });

  const nowIso = new Date().toISOString();
  const { data, error } = await untypedSupabase
    .from("hr_assigned_projects")
    .update({
      submission_github_url: validated.github_repo_url,
      submission_live_url: validated.live_deployment_url || null,
      submission_doc_url: validated.technical_doc_url || null,
      submission_notes: validated.project_description,
      supporting_files: params.supportingFiles ?? [],
      status: "submitted",
      submitted_at: nowIso,
    })
    .eq("id", params.projectId)
    .select("*")
    .single();
  if (error) throw error;
  return data as HrAssignedProject;
}

export { SOFTWARE_EVALUATION_RUBRIC };
