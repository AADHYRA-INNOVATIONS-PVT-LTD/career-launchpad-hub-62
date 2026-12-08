import { z } from "zod";
import { supabase } from "@/integrations/supabase/client";
import { untypedSupabase } from "@/lib/internshipDb";
import { canInternSubmitProject } from "@/lib/hrProjectLifecycle";
import type {
  HrAssignedProject,
  HrAssignedProjectStatus,
  HrProjectAttachment,
  HrProjectHistoryRecord,
  HrProjectReviewRecord,
  HrProjectSubmissionRecord,
  SoftwareInternLookupResult,
  SoftwareTaskSupportingFile,
  TechnicalRequirementsSpec,
} from "@/types/internship";

export const HR_PROJECT_ASSETS_BUCKET = "hr-project-assets";
export const HR_ASSIGNED_PROJECTS_SYNC_EVENT = "aadhyra:hr-assigned-projects-sync";

const ALLOWED_ASSET_MIME_TYPES = new Set([
  "application/pdf",
  "application/msword",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  "text/plain",
  "text/markdown",
  "application/zip",
  "application/x-zip-compressed",
  "image/png",
  "image/jpeg",
  "image/webp",
  "video/webm",
  "video/mp4",
]);

export function formatReadableDbError(err: unknown, fallback = "Operation failed"): string {
  if (err instanceof z.ZodError) {
    return err.issues.map((i) => i.message).join(" ");
  }
  if (err instanceof Error) return err.message;
  if (err && typeof err === "object" && "message" in err && typeof (err as { message: unknown }).message === "string") {
    return (err as { message: string }).message;
  }
  return fallback;
}

export const hrProjectAssignmentSchema = z.object({
  intern_code: z.string().trim().min(4, "Enter a valid Software Intern Unique ID."),
  project_title: z.string().trim().min(4, "Project title must be at least 4 characters."),
  project_category: z.string().trim().min(2),
  project_description: z.string().trim().min(20, "Project description must be at least 20 characters."),
  problem_statement: z.string().trim().min(10, "Problem statement must be at least 10 characters."),
  difficulty: z.enum(["Beginner", "Intermediate", "Advanced"]),
  expected_duration: z.string().trim().min(2),
  deadline: z.string().trim().min(1, "Select a submission deadline."),
});

export const internProjectSubmissionSchema = z.object({
  github_url: z.string().trim().url("Enter a valid GitHub repository URL (https://...)"),
  deployment_url: z.string().trim().url("Enter a valid live deployment URL (https://...)").optional().or(z.literal("")),
  project_description: z.string().trim().min(20, "Project description must be at least 20 characters."),
  submission_notes: z.string().trim().optional().or(z.literal("")),
});

export interface EnrichedHrAssignedProject {
  project: HrAssignedProject;
  attachments: HrProjectAttachment[];
  detailedSubmission: HrProjectSubmissionRecord | null;
  reviews: HrProjectReviewRecord[];
  history: HrProjectHistoryRecord[];
}

export async function lookupSoftwareInternByUniqueId(internCode: string): Promise<SoftwareInternLookupResult | null> {
  const clean = internCode.trim().toUpperCase();
  if (!clean) return null;

  const { data, error } = await untypedSupabase.rpc("lookup_software_intern_by_code", {
    p_intern_code: clean,
  });

  if (!error && Array.isArray(data)) {
    return (data[0] as SoftwareInternLookupResult | undefined) ?? null;
  }

  // Fallback for environments where RPC hasn't run yet: check public.internships directly
  const { data: internRow, error: internErr } = await untypedSupabase
    .from("internships")
    .select("id, user_id, intern_code, batch_name, status, start_date, end_date, duration_months")
    .ilike("intern_code", clean)
    .eq("program_type", "software")
    .maybeSingle();

  if (internErr) throw internErr;
  if (!internRow) return null;

  const { data: profileRow } = await supabase
    .from("profiles")
    .select("full_name, qualification")
    .eq("user_id", internRow.user_id)
    .maybeSingle();

  return {
    internship_id: internRow.id,
    user_id: internRow.user_id,
    intern_code: internRow.intern_code || clean,
    full_name: profileRow?.full_name || "Software Intern",
    email: null,
    qualification: profileRow?.qualification || null,
    batch_name: internRow.batch_name,
    status: internRow.status,
    start_date: internRow.start_date,
    end_date: internRow.end_date,
    duration_months: internRow.duration_months ?? null,
  };
}

export async function uploadHrProjectAsset(params: {
  scope: "references" | "submissions";
  ownerId: string;
  projectId: string;
  file: File;
}): Promise<SoftwareTaskSupportingFile> {
  const maxBytes = params.file.type.startsWith("video/") ? 100 * 1024 * 1024 : 25 * 1024 * 1024;
  if (params.file.size > maxBytes) {
    throw new Error(`File "${params.file.name}" exceeds the ${params.file.type.startsWith("video/") ? "100 MB" : "25 MB"} limit.`);
  }
  if (params.file.type && !ALLOWED_ASSET_MIME_TYPES.has(params.file.type)) {
    throw new Error(`Unsupported file type "${params.file.type}" for "${params.file.name}". Allowed: PDF, DOC/DOCX, PNG/JPEG/WEBP, WebM/MP4, ZIP, TXT/MD.`);
  }

  const cleanName = params.file.name.replace(/[^a-zA-Z0-9._-]/g, "_");
  const path =
    params.scope === "references"
      ? `references/${params.projectId}/${Date.now()}_${cleanName}`
      : `submissions/${params.ownerId}/${params.projectId}/${Date.now()}_${cleanName}`;

  const { error } = await supabase.storage.from(HR_PROJECT_ASSETS_BUCKET).upload(path, params.file, {
    upsert: false,
    contentType: params.file.type || "application/octet-stream",
  });
  if (error) throw error;

  return {
    name: params.file.name,
    path,
    size: params.file.size,
    mime_type: params.file.type || "application/octet-stream",
    uploaded_at: new Date().toISOString(),
  };
}

export async function createHrProjectAssetSignedUrl(storagePath: string): Promise<string> {
  const { data, error } = await supabase.storage
    .from(HR_PROJECT_ASSETS_BUCKET)
    .createSignedUrl(storagePath, 3600);
  if (error || !data?.signedUrl) {
    throw error || new Error("Could not generate authorized attachment link.");
  }
  return data.signedUrl;
}

export async function logHrProjectHistory(params: {
  assignedProjectId: string;
  changedBy: string;
  changedByName: string;
  changeType: string;
  previousValues?: Record<string, unknown>;
  newValues?: Record<string, unknown>;
}) {
  await untypedSupabase.from("hr_project_assignment_history").insert({
    assigned_project_id: params.assignedProjectId,
    changed_by: params.changedBy,
    changed_by_name: params.changedByName,
    change_type: params.changeType,
    previous_values: params.previousValues ?? {},
    new_values: params.newValues ?? {},
  });
}

export interface UpsertHrProjectInput {
  id?: string;
  candidate: SoftwareInternLookupResult;
  assignedByHrId: string;
  hrReferenceCode: string | null;
  assignedByName: string;
  projectTitle: string;
  projectCategory: string;
  projectDescription: string;
  projectObjectives: string[];
  problemStatement: string;
  requirements: string[];
  functionalRequirements: string[];
  technicalRequirements: TechnicalRequirementsSpec;
  technologies: string[];
  deliverables: string[];
  submissionInstructions: string;
  additionalInstructions: string;
  difficulty: "Beginner" | "Intermediate" | "Advanced";
  expectedDuration: string;
  assignedDateIso?: string;
  deadlineIso: string;
  expectedCompletionIso?: string | null;
  referenceLinks: string[];
  resourceUrl?: string | null;
  isDraft: boolean;
  newReferenceFiles?: File[];
}

export async function saveOrAssignHrProject(input: UpsertHrProjectInput): Promise<HrAssignedProject> {
  hrProjectAssignmentSchema.parse({
    intern_code: input.candidate.intern_code,
    project_title: input.projectTitle,
    project_category: input.projectCategory,
    project_description: input.projectDescription,
    problem_statement: input.problemStatement,
    difficulty: input.difficulty,
    expected_duration: input.expectedDuration,
    deadline: input.deadlineIso,
  });

  const payload = {
    intern_code: input.candidate.intern_code,
    internship_id: input.candidate.internship_id,
    software_intern_id: input.candidate.user_id,
    assigned_by_hr_id: input.assignedByHrId,
    hr_reference_code: input.hrReferenceCode,
    assigned_by_name: input.assignedByName,
    candidate_name_snapshot: input.candidate.full_name,
    candidate_email_snapshot: input.candidate.email,
    project_title: input.projectTitle.trim(),
    project_category: input.projectCategory.trim(),
    project_description: input.projectDescription.trim(),
    project_objectives: input.projectObjectives,
    problem_statement: input.problemStatement.trim(),
    requirements: input.requirements,
    functional_requirements: input.functionalRequirements,
    technical_requirements: input.technicalRequirements,
    technologies: input.technologies,
    deliverables: input.deliverables,
    submission_instructions: input.submissionInstructions.trim(),
    additional_instructions: input.additionalInstructions.trim(),
    difficulty: input.difficulty,
    expected_duration: input.expectedDuration.trim(),
    assigned_date: undefined as unknown as never,
    assigned_at: input.assignedDateIso || new Date().toISOString(),
    deadline: input.deadlineIso,
    expected_completion_date: input.expectedCompletionIso || input.deadlineIso,
    reference_links: input.referenceLinks,
    resource_url: input.resourceUrl?.trim() || input.referenceLinks[0] || null,
    is_draft: input.isDraft,
    status: "assigned" as HrAssignedProjectStatus,
  };
  delete (payload as Record<string, unknown>).assigned_date;

  let saved: HrAssignedProject;
  if (input.id) {
    const { data, error } = await untypedSupabase
      .from("hr_assigned_projects")
      .update(payload)
      .eq("id", input.id)
      .select("*")
      .single();
    if (error) throw error;
    saved = data as HrAssignedProject;
  } else {
    const { data, error } = await untypedSupabase
      .from("hr_assigned_projects")
      .insert(payload)
      .select("*")
      .single();
    if (error) throw error;
    saved = data as HrAssignedProject;
  }

  // Upload any attached HR reference files into private hr-project-assets bucket
  if (input.newReferenceFiles && input.newReferenceFiles.length > 0) {
    for (const file of input.newReferenceFiles) {
      const uploaded = await uploadHrProjectAsset({
        scope: "references",
        ownerId: input.assignedByHrId,
        projectId: saved.id,
        file,
      });
      await untypedSupabase.from("hr_project_attachments").insert({
        assigned_project_id: saved.id,
        file_name: uploaded.name,
        storage_path: uploaded.path,
        file_type: uploaded.mime_type,
        file_size: uploaded.size,
        uploaded_by: input.assignedByHrId,
      });
    }
  }

  await logHrProjectHistory({
    assignedProjectId: saved.id,
    changedBy: input.assignedByHrId,
    changedByName: input.assignedByName,
    changeType: input.id ? (input.isDraft ? "draft_updated" : "assignment_updated") : input.isDraft ? "draft_created" : "project_assigned",
    newValues: {
      intern_code: saved.intern_code,
      project_title: saved.project_title,
      deadline: saved.deadline,
      is_draft: input.isDraft,
    },
  }).catch(() => {});

  window.dispatchEvent(new CustomEvent(HR_ASSIGNED_PROJECTS_SYNC_EVENT));
  return saved;
}

async function hydrateProjects(projects: HrAssignedProject[]): Promise<EnrichedHrAssignedProject[]> {
  if (projects.length === 0) return [];
  const ids = projects.map((p) => p.id);

  const [attachRes, subRes, revRes, histRes] = await Promise.all([
    untypedSupabase.from("hr_project_attachments").select("*").in("assigned_project_id", ids).order("created_at"),
    untypedSupabase.from("hr_project_submissions").select("*").in("assigned_project_id", ids),
    untypedSupabase.from("hr_project_reviews").select("*").in("assigned_project_id", ids).order("created_at", { ascending: false }),
    untypedSupabase.from("hr_project_assignment_history").select("*").in("assigned_project_id", ids).order("created_at", { ascending: false }),
  ]);

  const attachments = (attachRes.data || []) as HrProjectAttachment[];
  const subs = (subRes.data || []) as HrProjectSubmissionRecord[];
  const reviews = (revRes.data || []) as HrProjectReviewRecord[];
  const history = (histRes.data || []) as HrProjectHistoryRecord[];

  return projects.map((project) => ({
    project,
    attachments: attachments.filter((a) => a.assigned_project_id === project.id),
    detailedSubmission: subs.find((s) => s.assigned_project_id === project.id) ?? null,
    reviews: reviews.filter((r) => r.assigned_project_id === project.id),
    history: history.filter((h) => h.assigned_project_id === project.id),
  }));
}

export async function fetchHrCoordinatorAssignedProjects(hrUserId: string, isAdmin: boolean): Promise<EnrichedHrAssignedProject[]> {
  let query = untypedSupabase
    .from("hr_assigned_projects")
    .select("*")
    .order("assigned_at", { ascending: false });

  if (!isAdmin && hrUserId) {
    query = query.eq("assigned_by_hr_id", hrUserId);
  }

  const { data, error } = await query;
  if (error) throw error;
  return hydrateProjects((data || []) as HrAssignedProject[]);
}

export async function fetchInternAssignedProjectsEnriched(userId: string, internCode: string | null): Promise<EnrichedHrAssignedProject[]> {
  const filters: string[] = [];
  if (userId.trim()) filters.push(`software_intern_id.eq.${userId.trim()}`);
  if (internCode && internCode.trim()) filters.push(`intern_code.ilike.${internCode.trim()}`);
  if (filters.length === 0) return [];

  const { data, error } = await untypedSupabase
    .from("hr_assigned_projects")
    .select("*")
    .or(filters.join(","))
    .eq("is_draft", false)
    .order("deadline", { ascending: true });

  if (error) throw error;
  return hydrateProjects((data || []) as HrAssignedProject[]);
}

export async function saveOrSubmitInternDetailedProject(params: {
  project: HrAssignedProject;
  userId: string;
  userName: string;
  githubUrl: string;
  deploymentUrl?: string;
  projectDescription: string;
  documentationFile?: SoftwareTaskSupportingFile | null;
  screenshots: SoftwareTaskSupportingFile[];
  demonstrationVideoFile?: SoftwareTaskSupportingFile | null;
  additionalAttachments: SoftwareTaskSupportingFile[];
  submissionNotes?: string;
  submitFinal: boolean;
}): Promise<HrAssignedProject> {
  if (!canInternSubmitProject(params.project)) {
    throw new Error("Duplicate or locked submission is blocked. Wait for HR revision permission.");
  }

  if (params.submitFinal) {
    internProjectSubmissionSchema.parse({
      github_url: params.githubUrl,
      deployment_url: params.deploymentUrl || "",
      project_description: params.projectDescription,
      submission_notes: params.submissionNotes || "",
    });
  }

  const nowIso = new Date().toISOString();
  const nextStatus: HrAssignedProjectStatus = params.submitFinal ? "submitted" : "in_progress";
  const allFiles: SoftwareTaskSupportingFile[] = [
    ...(params.documentationFile ? [params.documentationFile] : []),
    ...params.screenshots,
    ...(params.demonstrationVideoFile ? [params.demonstrationVideoFile] : []),
    ...params.additionalAttachments,
  ];

  // 1. Upsert detailed submission record
  const { error: subError } = await untypedSupabase.from("hr_project_submissions").upsert(
    {
      assigned_project_id: params.project.id,
      software_intern_id: params.userId,
      github_url: params.githubUrl.trim(),
      deployment_url: params.deploymentUrl?.trim() || null,
      project_description: params.projectDescription.trim(),
      documentation_path: params.documentationFile?.path || null,
      documentation_name: params.documentationFile?.name || null,
      screenshots: params.screenshots,
      demonstration_video_path: params.demonstrationVideoFile?.path || null,
      demonstration_video_name: params.demonstrationVideoFile?.name || null,
      additional_attachments: params.additionalAttachments,
      submission_notes: params.submissionNotes?.trim() || null,
      submission_status: params.submitFinal ? "submitted" : "draft",
      submitted_at: params.submitFinal ? nowIso : params.project.submitted_at,
    },
    { onConflict: "assigned_project_id" },
  );
  if (subError) throw subError;

  // 2. Sync parent hr_assigned_projects row (notification trigger fires automatically on 'submitted')
  const { data, error } = await untypedSupabase
    .from("hr_assigned_projects")
    .update({
      submission_github_url: params.githubUrl.trim() || null,
      submission_live_url: params.deploymentUrl?.trim() || null,
      submission_doc_url: params.documentationFile?.name || null,
      submission_notes: `${params.projectDescription.trim()}${params.submissionNotes?.trim() ? `\n\nNotes: ${params.submissionNotes.trim()}` : ""}`,
      supporting_files: allFiles,
      status: nextStatus,
      allow_resubmission: params.submitFinal ? false : params.project.allow_resubmission,
      submitted_at: params.submitFinal ? nowIso : params.project.submitted_at,
    })
    .eq("id", params.project.id)
    .select("*")
    .single();

  if (error) throw error;

  await logHrProjectHistory({
    assignedProjectId: params.project.id,
    changedBy: params.userId,
    changedByName: params.userName,
    changeType: params.submitFinal ? "intern_submitted" : "intern_saved_draft",
    previousValues: { status: params.project.status },
    newValues: { status: nextStatus, github_url: params.githubUrl.trim() },
  }).catch(() => {});

  window.dispatchEvent(new CustomEvent(HR_ASSIGNED_PROJECTS_SYNC_EVENT));
  return data as HrAssignedProject;
}

export async function reviewHrAssignedProject(params: {
  project: HrAssignedProject;
  submissionId?: string | null;
  reviewerId: string;
  reviewerName: string;
  reviewStatus: "under_review" | "approved" | "rejected" | "revision_requested";
  feedback: string;
  revisionInstructions?: string;
  allowResubmission: boolean;
}): Promise<HrAssignedProject> {
  const nowIso = new Date().toISOString();

  await untypedSupabase.from("hr_project_reviews").insert({
    assigned_project_id: params.project.id,
    submission_id: params.submissionId || null,
    reviewed_by: params.reviewerId,
    reviewer_name: params.reviewerName,
    review_status: params.reviewStatus,
    feedback: params.feedback.trim(),
    revision_instructions: params.revisionInstructions?.trim() || null,
    allow_resubmission: params.allowResubmission,
    reviewed_at: nowIso,
  });

  if (params.submissionId) {
    await untypedSupabase
      .from("hr_project_submissions")
      .update({ submission_status: params.reviewStatus })
      .eq("id", params.submissionId);
  }

  const { data, error } = await untypedSupabase
    .from("hr_assigned_projects")
    .update({
      status: params.reviewStatus,
      hr_feedback: params.feedback.trim(),
      revision_instructions: params.revisionInstructions?.trim() || null,
      allow_resubmission: params.allowResubmission,
      reviewed_at: nowIso,
    })
    .eq("id", params.project.id)
    .select("*")
    .single();

  if (error) throw error;

  await logHrProjectHistory({
    assignedProjectId: params.project.id,
    changedBy: params.reviewerId,
    changedByName: params.reviewerName,
    changeType: `hr_review_${params.reviewStatus}`,
    previousValues: { status: params.project.status },
    newValues: { status: params.reviewStatus, allow_resubmission: params.allowResubmission },
  }).catch(() => {});

  window.dispatchEvent(new CustomEvent(HR_ASSIGNED_PROJECTS_SYNC_EVENT));
  return data as HrAssignedProject;
}

export async function updateHrAssignmentDeadlineOrCancel(params: {
  project: HrAssignedProject;
  changedBy: string;
  changedByName: string;
  newDeadlineIso?: string;
  newAdditionalInstructions?: string;
  cancel?: boolean;
}): Promise<HrAssignedProject> {
  const patch: Record<string, unknown> = {};
  if (params.newDeadlineIso) patch.deadline = params.newDeadlineIso;
  if (params.newAdditionalInstructions !== undefined) patch.additional_instructions = params.newAdditionalInstructions;
  if (params.cancel) patch.status = "cancelled";

  const { data, error } = await untypedSupabase
    .from("hr_assigned_projects")
    .update(patch)
    .eq("id", params.project.id)
    .select("*")
    .single();

  if (error) throw error;

  await logHrProjectHistory({
    assignedProjectId: params.project.id,
    changedBy: params.changedBy,
    changedByName: params.changedByName,
    changeType: params.cancel ? "assignment_cancelled" : "deadline_or_instructions_updated",
    previousValues: {
      status: params.project.status,
      deadline: params.project.deadline,
    },
    newValues: patch,
  }).catch(() => {});

  window.dispatchEvent(new CustomEvent(HR_ASSIGNED_PROJECTS_SYNC_EVENT));
  return data as HrAssignedProject;
}

export function subscribeToHrAssignedProjectsRealtime(onChange: () => void): () => void {
  const channel = supabase
    .channel(`hr-sw-projects-sync-${Math.random().toString(36).slice(2, 8)}`)
    .on("postgres_changes", { event: "*", schema: "public", table: "hr_assigned_projects" }, () => {
      onChange();
    })
    .on("postgres_changes", { event: "*", schema: "public", table: "hr_project_submissions" }, () => {
      onChange();
    })
    .on("postgres_changes", { event: "*", schema: "public", table: "hr_project_reviews" }, () => {
      onChange();
    })
    .on("postgres_changes", { event: "*", schema: "public", table: "hr_student_projects" }, () => {
      onChange();
    })
    .subscribe();

  return () => {
    void supabase.removeChannel(channel);
  };
}
