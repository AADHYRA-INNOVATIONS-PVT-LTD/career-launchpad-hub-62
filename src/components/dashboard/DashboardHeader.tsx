import { useEffect, useState } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { Button } from "@/components/ui/button";
import { Menu, User, Bell, LogOut } from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useNavigate } from "react-router-dom";
import type { PortalRole } from "@/components/dashboard/DashboardSidebar";
import { fetchUserInternshipByProgram } from "@/lib/internshipDb";

interface DashboardHeaderProps {
  title?: string;
  role?: PortalRole | "candidate";
  onMenuToggle: () => void;
}

const DashboardHeader = ({ title, role = "student", onMenuToggle }: DashboardHeaderProps) => {
  const { user, profile, signOut } = useAuth();
  const [hrDurationMonths, setHrDurationMonths] = useState<number | null>(null);
  const navigate = useNavigate();

  useEffect(() => {
    let active = true;
    if (role !== "hr_intern" || !user?.id) {
      setHrDurationMonths(null);
      return () => { active = false; };
    }
    void fetchUserInternshipByProgram(user.id, "hr")
      .then((internship) => {
        if (active) setHrDurationMonths(internship?.duration_months ?? null);
      })
      .catch(() => {
        if (active) setHrDurationMonths(null);
      });
    return () => { active = false; };
  }, [role, user?.id]);

  const getContextLabel = () => {
    if (title?.toLowerCase().includes("admin")) return "System Administration";
    switch (role) {
      case "hr_intern":
        return `AADHYRA INNOVATIONS (${hrDurationMonths ? `${hrDurationMonths} ${hrDurationMonths === 1 ? "Month" : "Months"}` : "1–6 Months"} HR Internship)`;
      case "software_intern":
        return "AADHYRA INNOVATIONS (6-Month Software Internship)";
      case "patient":
        return "Aadhyra Health Connect (Patient)";
      case "doctor":
        return "Aadhyra Health Connect (Medical Personnel)";
      case "freelancer":
        return "Aadhyra Tech Partner (Freelancer)";
      case "employer":
        return "Aadhyra Talent Connect (Employer)";
      default:
        return "Aadhyra Talent Connect (Employee)";
    }
  };

  const handleLogoutAction = async () => {
    try {
      await signOut();
      navigate(`/auth?role=${role === "hr_intern" || role === "software_intern" ? "student" : role}`);
    } catch (err) {
      console.error("Sign out context failure:", err);
    }
  };

  return (
    <header className="h-16 border-b border-border bg-card px-4 lg:px-6 flex items-center justify-between sticky top-0 z-30">
      <div className="flex items-center gap-3">
        <Button variant="ghost" size="icon" className="lg:hidden text-muted-foreground" onClick={onMenuToggle}>
          <Menu className="h-5 w-5" />
        </Button>
        <div>
          <h2 className="text-sm lg:text-base font-heading font-bold text-foreground leading-none">
            {title || "Dashboard Hub"}
          </h2>
          <span className="text-[11px] text-muted-foreground mt-0.5 block">{getContextLabel()}</span>
        </div>
      </div>

      <div className="flex items-center gap-2">
        <Button variant="ghost" size="icon" className="text-muted-foreground relative">
          <Bell className="h-4 w-4" />
          <span className="absolute top-2.5 right-2.5 h-1.5 w-1.5 rounded-full bg-destructive" />
        </Button>

        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="ghost" className="relative h-9 w-9 rounded-full bg-muted/60 p-0 border">
              <User className="h-4 w-4 text-muted-foreground" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent className="w-56" align="end" forceMount>
            <DropdownMenuLabel className="font-normal">
              <div className="flex flex-col space-y-1">
                <p className="text-sm font-medium leading-none text-foreground truncate">
                  {profile?.full_name || "Account User"}
                </p>
                <p className="text-xs leading-none text-muted-foreground capitalize">
                  {role.replace("_", " ")} account
                </p>
              </div>
            </DropdownMenuLabel>
            <DropdownMenuSeparator />
            <DropdownMenuItem onClick={() => navigate("/dashboard/profile")}>
              <User className="mr-2 h-4 w-4 text-muted-foreground" />
              <span>My Profile View</span>
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem
              onClick={handleLogoutAction}
              className="text-destructive focus:bg-destructive/10 focus:text-destructive"
            >
              <LogOut className="mr-2 h-4 w-4" />
              <span>Log Out</span>
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </header>
  );
};

export default DashboardHeader;
