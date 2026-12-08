import type { HrTaskSubmission } from "@/types/internship";

const DAY_MS = 24 * 60 * 60 * 1000;

export type HrTaskNumber = 1 | 2 | 3 | 4;

export const HR_TASK_DURATION_DAYS: Record<HrTaskNumber, number> = {
  1: 5,
  2: 10,
  3: 5,
  4: 10,
};

export const HR_TASK_DEFAULTS: Record<
  HrTaskNumber,
  { title: string; targetCount: number; durationDays: number }
> = {
  1: {
    title: "Task 1: Paid Software Intern Recruitment (Min 2)",
    targetCount: 2,
    durationDays: 5,
  },
  2: {
    title: "Task 2: Paid HR Intern Recruitment (8-10 Interns)",
    targetCount: 8,
    durationDays: 10,
  },
  3: {
    title: "Task 3: Capstone Specialization (Select 1)",
    targetCount: 1,
    durationDays: 5,
  },
  4: {
    title: "Task 4: Student Project Acquisition (Min 5)",
    targetCount: 5,
    durationDays: 10,
  },
};

export interface HrTaskTimerState {
  taskNumber: HrTaskNumber;
  unlocked: boolean;
  completed: boolean;
  record?: HrTaskSubmission | null;
}

export interface HrTaskTimerSyncItem {
  taskNumber: HrTaskNumber;
  durationDays: number;
  reason: "start" | "restart";
  hasRow: boolean;
  previousDueAt: string | null;
}

/** Computes a future ISO deadline timestamp from `fromMs` for the given task duration. */
export function computeHrTaskDueAt(durationDays: number, fromMs = Date.now()): string {
  return new Date(fromMs + durationDays * DAY_MS).toISOString();
}

/**
 * Returns unlocked, incomplete HR tasks whose countdown either has not started yet
 * (`due_at` missing) or has expired (`due_at <= now`) so the timer can restart from day 1.
 */
export function getHrTasksNeedingTimerSync(
  tasks: HrTaskTimerState[],
  now = Date.now(),
): HrTaskTimerSyncItem[] {
  const result: HrTaskTimerSyncItem[] = [];

  for (const { taskNumber, unlocked, completed, record } of tasks) {
    if (!unlocked || completed) continue;
    const durationDays = HR_TASK_DURATION_DAYS[taskNumber];
    const dueAt = record?.due_at ?? null;

    if (!dueAt) {
      result.push({
        taskNumber,
        durationDays,
        reason: "start",
        hasRow: Boolean(record),
        previousDueAt: null,
      });
      continue;
    }

    const dueMs = new Date(dueAt).getTime();
    if (!Number.isFinite(dueMs) || dueMs <= now) {
      result.push({
        taskNumber,
        durationDays,
        reason: "restart",
        hasRow: true,
        previousDueAt: dueAt,
      });
    }
  }

  return result;
}

/** Formats the live countdown label for an HR task card or summary tile. */
export function formatHrTaskCountdown({
  unlocked = true,
  completed = false,
  dueAt,
  durationDays,
  now = Date.now(),
  lockedLabel = "Complete previous task to unlock",
}: {
  unlocked?: boolean;
  completed?: boolean;
  dueAt?: string | null;
  durationDays: number;
  now?: number;
  lockedLabel?: string;
}): string {
  if (!unlocked) return lockedLabel;
  if (completed) return "Completed";
  if (!dueAt) return "Timer starts now";

  const remainingMs = new Date(dueAt).getTime() - now;
  if (!Number.isFinite(remainingMs) || remainingMs <= 0) {
    return `Restarting ${durationDays}d timer...`;
  }

  const totalSeconds = Math.floor(remainingMs / 1000);
  const days = Math.floor(totalSeconds / 86400);
  const hours = Math.floor((totalSeconds % 86400) / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  return `${days}d ${hours}h ${minutes}m ${seconds}s remaining`;
}
