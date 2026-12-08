import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { Button } from "@/components/ui/button";
import { ArrowLeft, Loader2 } from "lucide-react";
import { fetchUserInternshipByProgram } from "@/lib/internshipDb";
import { HrProjectAssignmentWorkspace } from "@/components/internship/HrProjectAssignmentWorkspace";
import type { InternshipRecord } from "@/types/internship";

const HRSoftwareProjectsPage = () => {
  const { user, profile, isAdmin } = useAuth();
  const [loading, setLoading] = useState(true);
  const [hrInternship, setHrInternship] = useState<InternshipRecord | null>(null);

  useEffect(() => {
    if (!user) {
      setLoading(false);
      return;
    }
    fetchUserInternshipByProgram(user.id, "hr")
      .then(setHrInternship)
      .finally(() => setLoading(false));
  }, [user]);

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <Button asChild variant="ghost" size="sm" className="-ml-2 gap-1.5">
        <Link to="/dashboard/hr">
          <ArrowLeft className="h-4 w-4" /> Back to HR Hub
        </Link>
      </Button>

      <HrProjectAssignmentWorkspace
        userId={user?.id || ""}
        userName={profile?.full_name || user?.email || "HR Coordinator"}
        isAdmin={isAdmin}
        hrInternship={hrInternship}
      />
    </div>
  );
};

export default HRSoftwareProjectsPage;
