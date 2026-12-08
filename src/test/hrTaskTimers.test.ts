import { describe, it, expect } from "vitest";
import {
  computeHrTaskDueAt,
  formatHrTaskCountdown,
  getHrTasksNeedingTimerSync,
  HR_TASK_DURATION_DAYS,
} from "@/lib/hrTaskTimers";
import type { HrTaskSubmission } from "@/types/internship";

const DAY_MS = 24 * 60 * 60 * 1000;

const makeSubmission = (taskNumber: 1 | 2 | 3 | 4, dueAt: string | null): HrTaskSubmission => ({
  id: `sub-${taskNumber}`,
  internship_id: "intern-hr-1",
  user_id: "user-1",
  task_number: taskNumber,
  title: `Task ${taskNumber}`,
  target_count: taskNumber === 2 ? 8 : taskNumber === 4 ? 5 : 1,
  submitted_count: 0,
  approved_count: 0,
  status: "in_progress",
  submission_notes: null,
  due_at: dueAt,
  created_at: "2026-12-01T00:00:00.000Z",
  updated_at: "2026-12-01T00:00:00.000Z",
});

describe("HR sequential task timers", () => {
  it("enforces 5d, 10d, 5d, 10d durations for Tasks 1-4", () => {
    expect(HR_TASK_DURATION_DAYS).toEqual({
      1: 5,
      2: 10,
      3: 5,
      4: 10,
    });
  });

  it("starts timers for unlocked incomplete tasks missing due_at and skips locked or completed tasks", () => {
    const now = new Date("2026-12-08T10:00:00.000Z").getTime();
    const sync = getHrTasksNeedingTimerSync(
      [
        { taskNumber: 1, unlocked: true, completed: true, record: makeSubmission(1, "2026-12-05T00:00:00.000Z") },
        { taskNumber: 2, unlocked: true, completed: false, record: makeSubmission(2, null) },
        { taskNumber: 3, unlocked: false, completed: false, record: makeSubmission(3, null) },
        { taskNumber: 4, unlocked: false, completed: false, record: null },
      ],
      now,
    );

    expect(sync).toHaveLength(1);
    expect(sync[0]).toMatchObject({
      taskNumber: 2,
      durationDays: 10,
      reason: "start",
      previousDueAt: null,
    });
  });

  it("restarts the timer from starting when an unlocked task deadline passes without completion", () => {
    const now = new Date("2026-12-08T10:00:00.000Z").getTime();
    const expiredDueAt = new Date(now - 60_000).toISOString();

    const sync = getHrTasksNeedingTimerSync(
      [
        { taskNumber: 1, unlocked: true, completed: false, record: makeSubmission(1, expiredDueAt) },
        { taskNumber: 3, unlocked: true, completed: false, record: makeSubmission(3, expiredDueAt) },
        { taskNumber: 4, unlocked: true, completed: false, record: makeSubmission(4, expiredDueAt) },
      ],
      now,
    );

    expect(sync.map((item) => [item.taskNumber, item.durationDays, item.reason])).toEqual([
      [1, 5, "restart"],
      [3, 5, "restart"],
      [4, 10, "restart"],
    ]);

    expect(computeHrTaskDueAt(HR_TASK_DURATION_DAYS[1], now)).toBe(new Date(now + 5 * DAY_MS).toISOString());
    expect(computeHrTaskDueAt(HR_TASK_DURATION_DAYS[2], now)).toBe(new Date(now + 10 * DAY_MS).toISOString());
  });

  it("formats active countdowns, completed status, and restarts seamlessly when expired", () => {
    const now = new Date("2026-12-08T10:00:00.000Z").getTime();
    expect(
      formatHrTaskCountdown({
        unlocked: true,
        completed: false,
        dueAt: new Date(now + 5 * DAY_MS).toISOString(),
        durationDays: 5,
        now,
      }),
    ).toBe("5d 0h 0m 0s remaining");

    expect(
      formatHrTaskCountdown({
        unlocked: true,
        completed: false,
        dueAt: new Date(now - 1000).toISOString(),
        durationDays: 10,
        now,
      }),
    ).toBe("Restarting 10d timer...");

    expect(
      formatHrTaskCountdown({
        unlocked: true,
        completed: true,
        dueAt: new Date(now - 1000).toISOString(),
        durationDays: 5,
        now,
      }),
    ).toBe("Completed");
  });
});
