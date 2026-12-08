import { describe, expect, it, vi } from "vitest";
import {
  canInternSubmitProject,
  evaluateHrProjectDeadline,
  parseCommaOrLineList,
  parseLineList,
} from "../hrProjectLifecycle";
import {
  fetchInternAssignedProjectsEnriched,
  formatReadableDbError,
  lookupSoftwareInternByUniqueId,
  saveOrSubmitInternDetailedProject,
} from "../hrSoftwareProjectsDb";
import { untypedSupabase } from "../internshipDb";
import type { HrAssignedProject } from "../../types/internship";

const makeProject = (overrides: Partial<HrAssignedProject> = {}): HrAssignedProject => ({
  id: "proj-1",
  project_code: "HR-PRJ-2026-001",
  intern_code: "ADH-SW-2026-WBJ2PZ",
  internship_id: "intern-rec-1",
  software_intern_id: "sw-user-1",
  assigned_by_hr_id: "hr-user-1",
  hr_reference_code: "ADH-HR-2026-001",
  assigned_by_name: "HR Lead",
  project_title: "SaaS Analytics Portal",
  project_description: "Build real-time analytics cards and CSV export.",
  requirements: ["Auth login", "Strict RLS"],
  technologies: ["React", "TypeScript", "PostgreSQL"],
  resource_url: null,
  deadline: "2026-12-15T18:00:00.000Z",
  status: "assigned",
  submission_github_url: null,
  submission_live_url: null,
  submission_doc_url: null,
  submission_notes: null,
  supporting_files: [],
  submitted_at: null,
  hr_feedback: null,
  reviewed_at: null,
  assigned_at: "2026-12-08T09:00:00.000Z",
  ...overrides,
});

describe("hrProjectLifecycle", () => {
  it("never marks a project overdue when submitted on or before the deadline", () => {
    const submittedOnTimeProj = makeProject({
      status: "submitted",
      deadline: "2026-12-10T18:00:00.000Z",
      submitted_at: "2026-12-10T12:00:00.000Z",
    });
    const laterNow = new Date("2026-12-15T12:00:00.000Z").getTime();
    const res = evaluateHrProjectDeadline(submittedOnTimeProj, laterNow);
    expect(res.effectiveStatus).toBe("submitted");
    expect(res.isOverdue).toBe(false);
    expect(res.submittedOnTime).toBe(true);
    expect(res.submittedLate).toBe(false);
  });

  it("marks unsubmitted past-deadline assignments overdue automatically", () => {
    const lateProj = makeProject({
      status: "in_progress",
      deadline: "2026-12-05T18:00:00.000Z",
      submitted_at: null,
    });
    const now = new Date("2026-12-08T12:00:00.000Z").getTime();
    const res = evaluateHrProjectDeadline(lateProj, now);
    expect(res.effectiveStatus).toBe("overdue");
    expect(res.isOverdue).toBe(true);
  });

  it("guards duplicate submissions while allowing revisions and HR-permitted resubmissions", () => {
    expect(canInternSubmitProject(makeProject({ status: "assigned" }))).toBe(true);
    expect(canInternSubmitProject(makeProject({ status: "submitted", allow_resubmission: false }))).toBe(false);
    expect(canInternSubmitProject(makeProject({ status: "submitted", allow_resubmission: true }))).toBe(true);
    expect(canInternSubmitProject(makeProject({ status: "revision_requested", allow_resubmission: false }))).toBe(true);
    expect(canInternSubmitProject(makeProject({ status: "approved" }))).toBe(false);
    expect(canInternSubmitProject(makeProject({ status: "cancelled" }))).toBe(false);
    expect(canInternSubmitProject(makeProject({ is_draft: true }))).toBe(false);
  });

  it("parses comma and newline lists and PostgREST error objects cleanly", () => {
    expect(parseCommaOrLineList("React, TypeScript\nSupabase")).toEqual(["React", "TypeScript", "Supabase"]);
    expect(parseLineList("Objective 1\n\nObjective 2")).toEqual(["Objective 1", "Objective 2"]);
    expect(formatReadableDbError({ message: "permission denied for table hr_assigned_projects" })).toBe(
      "permission denied for table hr_assigned_projects",
    );
  });
});

describe("hrSoftwareProjectsDb", () => {
  it("resolves verified Software Intern via RPC lookup and returns null for empty input", async () => {
    expect(await lookupSoftwareInternByUniqueId("   ")).toBeNull();

    const rpcSpy = vi.spyOn(untypedSupabase, "rpc").mockResolvedValue({
      data: [
        {
          internship_id: "intern-rec-1",
          user_id: "sw-user-1",
          intern_code: "ADH-SW-2026-WBJ2PZ",
          full_name: "Aarav Sharma",
          email: "aarav@example.com",
          qualification: "B.Tech CSE",
          batch_name: "SW-2026-A",
          status: "active",
          start_date: "2026-12-01",
          end_date: "2027-06-01",
          duration_months: 6,
        },
      ],
      error: null,
    } as never);

    try {
      const candidate = await lookupSoftwareInternByUniqueId(" adh-sw-2026-wbj2pz ");
      expect(rpcSpy).toHaveBeenCalledWith("lookup_software_intern_by_code", {
        p_intern_code: "ADH-SW-2026-WBJ2PZ",
      });
      expect(candidate?.full_name).toBe("Aarav Sharma");
    } finally {
      rpcSpy.mockRestore();
    }
  });

  it("blocks duplicate submission attempts when already submitted and locked", async () => {
    await expect(
      saveOrSubmitInternDetailedProject({
        project: makeProject({ status: "submitted", allow_resubmission: false, submitted_at: "2026-12-08T10:00:00Z" }),
        userId: "sw-user-1",
        userName: "Aarav Sharma",
        githubUrl: "https://github.com/aadhyra/demo",
        projectDescription: "Completed portal modules and tests.",
        screenshots: [],
        additionalAttachments: [],
        submitFinal: true,
      }),
    ).rejects.toThrow(/Duplicate or locked submission is blocked/i);
  });

  it("returns empty array cleanly when intern identifiers are absent", async () => {
    expect(await fetchInternAssignedProjectsEnriched("", null)).toEqual([]);
  });
});
