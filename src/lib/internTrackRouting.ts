import type { PortalRole } from "@/components/dashboard/DashboardSidebar";
import type { InternshipRecord } from "@/types/internship";

export interface ResolvedInternTrack {
  hasHr: boolean;
  hasSw: boolean;
  effectiveRole: PortalRole;
  defaultDashboardPath: string;
}

/**
 * Resolves a signed-in user's internship track isolation from both RBAC roles and active/completed
 * internship rows so HR-only students only see HR portals/tasks and Software-only students only see Software portals/tasks.
 */
export function resolveInternTrack(params: {
  baseRole: PortalRole;
  roles: string[];
  internships: InternshipRecord[];
  pathname?: string;
}): ResolvedInternTrack {
  const { baseRole, roles, internships, pathname = "" } = params;

  // Non-student/specialist portals keep their exact portal identity
  if (
    baseRole === "freelancer" ||
    baseRole === "patient" ||
    baseRole === "doctor" ||
    baseRole === "employer"
  ) {
    return {
      hasHr: false,
      hasSw: false,
      effectiveRole: baseRole,
      defaultDashboardPath: "/dashboard",
    };
  }

  const activeInternships = internships.filter((i) => i.status === "active" || i.status === "completed");
  const hasHr = roles.includes("hr_intern") || activeInternships.some((i) => i.program_type === "hr");
  const hasSw = roles.includes("software_intern") || activeInternships.some((i) => i.program_type === "software");

  let effectiveRole: PortalRole = baseRole;
  if (baseRole === "student") {
    if (hasHr && !hasSw) {
      effectiveRole = "hr_intern";
    } else if (hasSw && !hasHr) {
      effectiveRole = "software_intern";
    } else if (hasHr && hasSw) {
      if (pathname.startsWith("/dashboard/hr")) {
        effectiveRole = "hr_intern";
      } else if (pathname.startsWith("/dashboard/software")) {
        effectiveRole = "software_intern";
      } else {
        effectiveRole = "student";
      }
    }
  }

  let defaultDashboardPath = "/dashboard";
  if (hasHr && !hasSw) {
    defaultDashboardPath = "/dashboard/hr";
  } else if (hasSw && !hasHr) {
    defaultDashboardPath = "/dashboard/software";
  } else if (hasHr && hasSw) {
    const latest = activeInternships[0];
    defaultDashboardPath = latest?.program_type === "hr" ? "/dashboard/hr" : "/dashboard/software";
  }

  return {
    hasHr,
    hasSw,
    effectiveRole,
    defaultDashboardPath,
  };
}
