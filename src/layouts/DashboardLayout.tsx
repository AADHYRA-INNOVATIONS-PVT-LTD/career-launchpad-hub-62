import { useState, useEffect } from "react";
import { Outlet, useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { isProjectPortalRestrictedUser } from "@/lib/projectAccountsStore";
import DashboardSidebar, { type PortalRole } from "@/components/dashboard/DashboardSidebar";
import DashboardHeader from "@/components/dashboard/DashboardHeader";
import { fetchUserInternships } from "@/lib/internshipDb";
import { resolveInternTrack } from "@/lib/internTrackRouting";
import type { InternshipRecord } from "@/types/internship";
import { Loader2 } from "lucide-react";

interface DashboardLayoutProps {
  isAdmin?: boolean;
  role?: PortalRole;
}

const DashboardLayout = ({ isAdmin, role = "student" }: DashboardLayoutProps) => {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const { user, loading, isAdmin: userIsAdmin, roles } = useAuth();
  const [internships, setInternships] = useState<InternshipRecord[]>([]);
  const navigate = useNavigate();
  const location = useLocation();

  useEffect(() => {
    if (!loading) {
      if (!user) {
        navigate(
          isAdmin
            ? "/admin/login"
            : role === "student_project"
            ? "/project-login?returnTo=%2Fproject-dashboard"
            : `/auth?role=${role === "hr_intern" || role === "software_intern" ? "student" : role}`,
        );
      } else if (isAdmin && !userIsAdmin) {
        navigate("/dashboard");
      } else if (!isAdmin && role !== "student_project" && isProjectPortalRestrictedUser(user, roles)) {
        navigate("/project-dashboard", { replace: true });
      }
    }
  }, [user, loading, isAdmin, userIsAdmin, roles, navigate, role]);

  useEffect(() => {
    let active = true;
    if (!user || isAdmin) {
      setInternships([]);
      return;
    }
    fetchUserInternships(user.id)
      .then((rows) => {
        if (active) setInternships(rows);
      })
      .catch(() => {
        if (active) setInternships([]);
      });
    return () => {
      active = false;
    };
  }, [user, isAdmin]);

  if (loading) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  if (!user) return null;

  const { effectiveRole, hasHr, hasSw } = resolveInternTrack({
    baseRole: role,
    roles,
    internships,
    pathname: location.pathname,
  });

  const getHeaderTitle = () => {
    if (isAdmin) return "Admin Dashboard";
    switch (effectiveRole) {
      case "hr_intern":
        return "HR Intern Dashboard";
      case "software_intern":
        return "Software Intern Dashboard";
      case "student_project":
        return "Student Project Dashboard";
      case "doctor":
        return "Medical Practitioner Portal";
      case "patient":
        return "Patient Dashboard";
      case "freelancer":
        return "Freelancer Dashboard";
      case "employer":
        return "Employer Workspace";
      case "student":
        return "Student Dashboard";
      default:
        return "Employee Dashboard";
    }
  };

  return (
    <div className="min-h-screen bg-background flex">
      <div className="hidden lg:block shrink-0">
        <DashboardSidebar isAdmin={isAdmin} role={effectiveRole} hasHr={hasHr} hasSw={hasSw} />
      </div>

      {sidebarOpen && (
        <div className="fixed inset-0 z-40 bg-black/50 lg:hidden" onClick={() => setSidebarOpen(false)} />
      )}

      <div
        className={`fixed inset-y-0 left-0 z-50 lg:hidden transform transition-transform duration-300 ${
          sidebarOpen ? "translate-x-0" : "-translate-x-full"
        }`}
      >
        <DashboardSidebar isAdmin={isAdmin} role={effectiveRole} hasHr={hasHr} hasSw={hasSw} />
      </div>

      <div className="flex-1 flex flex-col min-w-0">
        <DashboardHeader title={getHeaderTitle()} role={effectiveRole} onMenuToggle={() => setSidebarOpen(!sidebarOpen)} />
        <main className="flex-1 p-4 lg:p-6 overflow-auto">
          <Outlet />
        </main>
      </div>
    </div>
  );
};

export default DashboardLayout;
