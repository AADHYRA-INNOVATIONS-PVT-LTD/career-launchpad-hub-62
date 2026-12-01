import { useEffect, useState } from "react";
import { Navigate } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { fetchUserInternships } from "@/lib/internshipDb";
import { Loader2 } from "lucide-react";

import StudentDashboard from "./StudentDashboard";
import EmployerDashboard from "../employer/EmployerDashboard";
import AdminDashboard from "../admin/AdminDashboard";
import FreelancerDashboard from "../freelancer/FreelancerDashboard";

const DashboardHome = () => {
  const { user, userRole, isAdmin } = useAuth();
  const [resolvedRoute, setResolvedRoute] = useState<string | null>(null);
  const [userType, setUserType] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const resolveWorkspace = async () => {
      if (!user) return;
      try {
        if (isAdmin) {
          setUserType("admin");
          return;
        }

        // Route enrolled HR or Software interns directly to their isolated portal
        const internships = await fetchUserInternships(user.id);
        const activeHr = internships.find((i) => i.program_type === "hr" && (i.status === "active" || i.status === "completed"));
        const activeSw = internships.find((i) => i.program_type === "software" && (i.status === "active" || i.status === "completed"));

        if (userRole === "hr_intern" || (activeHr && !activeSw)) {
          setResolvedRoute("/dashboard/hr");
          return;
        }
        if (userRole === "software_intern" || activeSw) {
          setResolvedRoute("/dashboard/software");
          return;
        }

        const { data } = await (supabase.from("profiles").select("user_type").eq("user_id", user.id).maybeSingle() as any);
        setUserType(data?.user_type || "student");
      } catch (err) {
        console.error("Failed to parse user workspace role context:", err);
        setUserType("student");
      } finally {
        setLoading(false);
      }
    };

    void resolveWorkspace();
  }, [user, userRole, isAdmin]);

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64 w-full">
        <Loader2 className="h-10 w-10 animate-spin text-primary" />
      </div>
    );
  }

  if (resolvedRoute) {
    return <Navigate to={resolvedRoute} replace />;
  }

  switch (userType) {
    case "admin":
      return <AdminDashboard />;
    case "employer":
      return <EmployerDashboard />;
    case "freelancer":
      return <FreelancerDashboard />;
    case "student":
    default:
      return <StudentDashboard />;
  }
};

export default DashboardHome;
