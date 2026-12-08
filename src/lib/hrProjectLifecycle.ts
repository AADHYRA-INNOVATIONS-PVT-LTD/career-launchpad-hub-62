import type { HrAssignedProject, HrAssignedProjectStatus } from "@/types/internship";

export const STANDARD_PROJECT_DELIVERABLES = [
  "GitHub repository",
  "Working application",
  "README documentation",
  "Screenshots",
  "Demonstration video",
  "Deployment URL",
  "Technical documentation",
] as const;

export const HR_PROJECT_CATEGORIES = [
  "Full-Stack Web Application",
  "REST API & Backend Microservice",
  "Frontend Dashboard & UI",
  "AI / Data Automation Tool",
  "Internal Operations Portal",
  "Mobile / Cross-Platform App",
] as const;

export interface DeadlineEvaluation {
  effectiveStatus: HrAssignedProjectStatus;
  statusLabel: string;
  remainingMs: number;
  daysRemaining: number;
  hoursRemaining: number;
  isOverdue: boolean;
  submittedOnTime: boolean | null;
  submittedLate: boolean | null;
  countdownText: string;
}

/**
 * Resolves effective project status & deadline timing cleanly.
 * Never marks a project OVERDUE if it was submitted on or before the deadline,
 * or if it is already submitted / under_review / approved / rejected / cancelled.
 */
export function evaluateHrProjectDeadline(
  project: Pick<HrAssignedProject, "status" | "deadline" | "submitted_at">,
  nowMs = Date.now(),
): DeadlineEvaluation {
  const deadlineMs = new Date(project.deadline).getTime();
  const safeDeadlineMs = Number.isFinite(deadlineMs) ? deadlineMs : nowMs;
  const remainingMs = safeDeadlineMs - nowMs;

  const terminalOrSubmittedStatuses: HrAssignedProjectStatus[] = [
    "submitted",
    "under_review",
    "approved",
    "rejected",
    "cancelled",
  ];

  let submittedOnTime: boolean | null = null;
  let submittedLate: boolean | null = null;
  if (project.submitted_at) {
    const subMs = new Date(project.submitted_at).getTime();
    if (Number.isFinite(subMs)) {
      submittedOnTime = subMs <= safeDeadlineMs;
      submittedLate = subMs > safeDeadlineMs;
    }
  }

  let effectiveStatus: HrAssignedProjectStatus = project.status;
  if (
    remainingMs < 0 &&
    !project.submitted_at &&
    !terminalOrSubmittedStatuses.includes(project.status) &&
    project.status !== "revision_requested"
  ) {
    effectiveStatus = "overdue";
  }

  const isOverdue = effectiveStatus === "overdue";
  const absMs = Math.abs(remainingMs);
  const daysRemaining = Math.floor(absMs / (1000 * 60 * 60 * 24));
  const hoursRemaining = Math.floor((absMs % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60));

  let countdownText = "";
  if (effectiveStatus === "cancelled") {
    countdownText = "Assignment cancelled";
  } else if (project.submitted_at && submittedOnTime !== null) {
    countdownText = submittedOnTime ? "Submitted on time" : "Submitted after deadline";
  } else if (remainingMs <= 0) {
    countdownText = `Overdue by ${daysRemaining}d ${hoursRemaining}h`;
  } else {
    countdownText = `${daysRemaining}d ${hoursRemaining}h remaining`;
  }

  return {
    effectiveStatus,
    statusLabel: effectiveStatus.replace(/_/g, " ").toUpperCase(),
    remainingMs,
    daysRemaining: remainingMs < 0 ? -daysRemaining : daysRemaining,
    hoursRemaining,
    isOverdue,
    submittedOnTime,
    submittedLate,
    countdownText,
  };
}

export function canInternSubmitProject(project: Pick<HrAssignedProject, "status" | "allow_resubmission" | "submitted_at" | "is_draft">): boolean {
  if (project.is_draft) return false;
  if (project.status === "approved" || project.status === "cancelled") return false;
  if (project.status === "revision_requested") return true;
  if (project.status === "rejected" && !project.allow_resubmission) return false;
  if (project.status === "submitted" || project.status === "under_review") {
    return Boolean(project.allow_resubmission);
  }
  return true;
}

export function parseCommaOrLineList(raw: string): string[] {
  return raw
    .split(/[\n,]/)
    .map((s) => s.trim())
    .filter(Boolean);
}

export function parseLineList(raw: string): string[] {
  return raw
    .split("\n")
    .map((s) => s.trim())
    .filter(Boolean);
}
