import { describe, expect, it } from "vitest";
import { resolveInternTrack } from "../internTrackRouting";
import type { InternshipRecord } from "@/types/internship";

const makeIntern = (program_type: "hr" | "software", id = "i-1"): InternshipRecord => ({
  id,
  user_id: "user-1",
  course_id: null,
  enrollment_id: null,
  plan_id: null,
  program_type,
  intern_code: program_type === "hr" ? "ADH-HR-2026-AAA" : "ADH-SW-2026-BBB",
  trainer_id: null,
  batch_name: null,
  status: "active",
  start_date: "2026-12-01",
  end_date: "2026-12-31",
  mentor_name: null,
  completion_percentage: 0,
  stipend_status: "performance_based",
  fte_status: "performance_based",
  created_at: "2026-12-01T00:00:00Z",
});

describe("resolveInternTrack", () => {
  it("isolates HR-only students to HR dashboard & sidebar without Software links", () => {
    const res = resolveInternTrack({
      baseRole: "student",
      roles: ["student"],
      internships: [makeIntern("hr")],
      pathname: "/dashboard/courses",
    });

    expect(res.hasHr).toBe(true);
    expect(res.hasSw).toBe(false);
    expect(res.effectiveRole).toBe("hr_intern");
    expect(res.defaultDashboardPath).toBe("/dashboard/hr");
  });

  it("isolates Software-only students to Software dashboard & sidebar without HR Live Tasks", () => {
    const res = resolveInternTrack({
      baseRole: "student",
      roles: ["student"],
      internships: [makeIntern("software")],
      pathname: "/dashboard/courses",
    });

    expect(res.hasHr).toBe(false);
    expect(res.hasSw).toBe(true);
    expect(res.effectiveRole).toBe("software_intern");
    expect(res.defaultDashboardPath).toBe("/dashboard/software");
  });

  it("keeps unenrolled students on student role with neither HR nor Software tasks shown", () => {
    const res = resolveInternTrack({
      baseRole: "student",
      roles: ["student"],
      internships: [],
      pathname: "/dashboard/courses",
    });

    expect(res.hasHr).toBe(false);
    expect(res.hasSw).toBe(false);
    expect(res.effectiveRole).toBe("student");
    expect(res.defaultDashboardPath).toBe("/dashboard");
  });

  it("handles dual-enrolled students by respecting route context and latest internship", () => {
    const internships = [makeIntern("software", "i-2"), makeIntern("hr", "i-1")];

    const general = resolveInternTrack({
      baseRole: "student",
      roles: ["student"],
      internships,
      pathname: "/dashboard/courses",
    });
    expect(general.hasHr).toBe(true);
    expect(general.hasSw).toBe(true);
    expect(general.effectiveRole).toBe("student");
    expect(general.defaultDashboardPath).toBe("/dashboard/software");

    const onHrRoute = resolveInternTrack({
      baseRole: "student",
      roles: ["student"],
      internships,
      pathname: "/dashboard/hr-tasks",
    });
    expect(onHrRoute.effectiveRole).toBe("hr_intern");
  });
});
