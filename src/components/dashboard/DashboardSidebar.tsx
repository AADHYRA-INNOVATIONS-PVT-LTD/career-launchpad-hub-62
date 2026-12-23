import { Link, useLocation, useNavigate } from "react-router-dom";
import { cn } from "@/lib/utils";
import { useAuth } from "@/contexts/AuthContext";
import {
  BookOpen,
  GraduationCap,
  CreditCard,
  Award,
  Briefcase,
  FileText,
  FolderOpen,
  BarChart3,
  User,
  LogOut,
  Home,
  ClipboardCheck,
  Code,
  Settings,
  Users,
  Layers,
  Building2,
  UserCheck,
  Calendar,
  Mail,
  FileSpreadsheet,
  ShieldCheck,
  IdCard,
} from "lucide-react";
import { Button } from "@/components/ui/button";

const adminMenuItems = [
  { icon: Home, label: "Overview", href: "/admin" },
  { icon: BarChart3, label: "Analytics", href: "/admin/analytics" },
  { icon: Award, label: "Ambassador Program Portal", href: "/admin/ambassadors" },
  { icon: UserCheck, label: "HR Interns", href: "/admin/hr" },
  { icon: Code, label: "Software Interns", href: "/admin/software" },
  { icon: ClipboardCheck, label: "Software Live Tasks", href: "/admin/software-tasks" },
  { icon: ClipboardCheck, label: "HR Recruitment & Tasks", href: "/admin/recruitment" },
  { icon: Users, label: "Interviewers & Clients", href: "/admin/partners" },
  { icon: Calendar, label: "Trainers & Sessions", href: "/admin/training" },
  { icon: Layers, label: "Project Dashboard", href: "/admin/project-dashboard" },
  { icon: Layers, label: "Projects & Verification", href: "/admin/projects" },
  { icon: CreditCard, label: "Payments & Invoices", href: "/admin/payments" },
  { icon: Award, label: "Docs & Certificates", href: "/admin/certificates" },
  { icon: Mail, label: "Email Logs", href: "/admin/emails" },
  { icon: FileSpreadsheet, label: "Google Sheets Sync", href: "/admin/sheets" },
  { icon: ShieldCheck, label: "Reports & Audit Logs", href: "/admin/reports" },
  { icon: Users, label: "All Students", href: "/admin/students" },
  { icon: BookOpen, label: "Courses", href: "/admin/courses" },
  { icon: ClipboardCheck, label: "Interviews", href: "/admin/interviews" },
  { icon: Briefcase, label: "Employers", href: "/admin/employers" },
  { icon: Settings, label: "Settings", href: "/admin/settings" },
];

export type PortalRole =
  | "student"
  | "student_project"
  | "hr_intern"
  | "software_intern"
  | "freelancer"
  | "patient"
  | "doctor"
  | "employer";

interface DashboardSidebarProps {
  isAdmin?: boolean;
  role?: PortalRole;
  hasHr?: boolean;
  hasSw?: boolean;
}

const DashboardSidebar = ({
  isAdmin = false,
  role = "student",
  hasHr: propHasHr,
  hasSw: propHasSw,
}: DashboardSidebarProps) => {
  const navigate = useNavigate();
  const location = useLocation();
  const { signOut, profile, roles } = useAuth();
  const hasHrTrack = propHasHr ?? roles.includes("hr_intern");
  const hasSwTrack = propHasSw ?? roles.includes("software_intern");

  const hrInternLinks = [
    { icon: Home, label: "HR Intern Hub", href: "/dashboard/hr" },
    { icon: Layers, label: "Project Dashboard", href: "/dashboard/hr/project-dashboard" },
    { icon: FolderOpen, label: "Project Registration", href: "/dashboard/hr/student-projects" },
    { icon: Briefcase, label: "HR Assigned Projects", href: "/dashboard/hr/assigned-projects" },
    { icon: ClipboardCheck, label: "HR Live Tasks", href: "/dashboard/hr-tasks" },
    { icon: IdCard, label: "ID Card & Bill", href: "/dashboard/id-card?program=hr" },
    { icon: CreditCard, label: "Payments & Invoices", href: "/dashboard/payments" },
    { icon: Award, label: "Certificates", href: "/dashboard/certificates" },
    { icon: User, label: "Profile", href: "/dashboard/profile" },
  ];

  // Strictly isolated Software Intern navigation — zero HR recruitment links
  const softwareInternLinks = [
    { icon: Home, label: "Software Intern Hub", href: "/dashboard/software" },
    { icon: ClipboardCheck, label: "Software Live Tasks", href: "/dashboard/software-tasks" },
    { icon: IdCard, label: "ID Card & Bill", href: "/dashboard/id-card?program=software" },
    { icon: BookOpen, label: "My Courses", href: "/dashboard/courses" },
    { icon: Code, label: "Live Projects", href: "/dashboard/projects" },
    { icon: CreditCard, label: "Payments & Invoices", href: "/dashboard/payments" },
    { icon: Award, label: "Certificates", href: "/dashboard/certificates" },
    { icon: FileText, label: "Resume Builder", href: "/dashboard/resume" },
    { icon: FolderOpen, label: "Portfolio", href: "/dashboard/portfolio" },
    { icon: User, label: "Profile", href: "/dashboard/profile" },
  ];

  const studentLinks = [
    { icon: Home, label: "Dashboard", href: "/dashboard" },
    { icon: BookOpen, label: "My Courses", href: "/dashboard/courses" },
    { icon: ClipboardCheck, label: "Interview / Exam", href: "/dashboard/interview" },
    { icon: Building2, label: "Placement Portal", href: "/dashboard/placement" },
    { icon: CreditCard, label: "Payments", href: "/dashboard/payments" },
    { icon: Award, label: "Certificates", href: "/dashboard/certificates" },
    { icon: Briefcase, label: "Internship", href: "/dashboard/internship" },
    { icon: Award, label: "Ambassador Portal", href: "/ambassador/dashboard" },
    ...(hasHrTrack ? [{ icon: ClipboardCheck, label: "HR Live Tasks", href: "/dashboard/hr-tasks" }] : []),
    ...(hasSwTrack ? [{ icon: ClipboardCheck, label: "Software Live Tasks", href: "/dashboard/software-tasks" }] : []),
    { icon: IdCard, label: "ID Card & Bill", href: "/dashboard/id-card" },
    { icon: FileText, label: "Resume Builder", href: "/dashboard/resume" },
    { icon: FolderOpen, label: "Portfolio", href: "/dashboard/portfolio" },
    { icon: Code, label: "Live Projects", href: "/dashboard/projects" },
    { icon: BarChart3, label: "Progress Report", href: "/dashboard/progress" },
    { icon: User, label: "Profile", href: "/dashboard/profile" },
  ];

  const freelancerLinks = [
    { icon: Home, label: "Overview", href: "/freelancer-dashboard" },
    { icon: Briefcase, label: "Contracts", href: "/freelancer-dashboard/contracts" },
  ];

  const patientLinks = [
    { icon: Home, label: "Overview", href: "/patient-dashboard" },
    { icon: ClipboardCheck, label: "Appointments", href: "/patient-dashboard/appointments" },
    { icon: FileText, label: "Medical Records", href: "/patient-dashboard/records" },
    { icon: CreditCard, label: "Billing & Insurance", href: "/patient-dashboard/billing" },
    { icon: User, label: "My Health Profile", href: "/patient-dashboard/profile" },
  ];

  const doctorLinks = [
    { icon: Home, label: "Overview Hub", href: "/doctor-dashboard" },
    { icon: ClipboardCheck, label: "Patient Queue", href: "/doctor-dashboard/appointments" },
    { icon: FileText, label: "E-Prescriptions", href: "/doctor-dashboard/prescriptions" },
    { icon: Users, label: "Medical Records Vault", href: "/doctor-dashboard/records" },
    { icon: User, label: "Practitioner Profile", href: "/doctor-dashboard/profile" },
  ];

  const studentProjectLinks = [
    { icon: Home, label: "Project Dashboard", href: "/project-dashboard" },
  ];

  const activeLinks =
    role === "hr_intern"
      ? hrInternLinks
      : role === "software_intern"
      ? softwareInternLinks
      : role === "student_project"
      ? studentProjectLinks
      : role === "freelancer"
      ? freelancerLinks
      : role === "patient"
      ? patientLinks
      : role === "doctor"
      ? doctorLinks
      : studentLinks;

  const menuItems = isAdmin ? adminMenuItems : activeLinks;

  const getPortalLabel = () => {
    if (isAdmin) return "Admin Panel";
    switch (role) {
      case "hr_intern":
        return "HR Intern Portal";
      case "software_intern":
        return "Software Intern Portal";
      case "student_project":
        return "Student Project Portal";
      case "freelancer":
        return "Freelancer Portal";
      case "patient":
        return "Patient Portal";
      case "doctor":
        return "Medical Portal";
      case "employer":
        return "Employer Portal";
      case "student":
        return "Student Dashboard";
      default:
        return "Student Dashboard";
    }
  };

  const getRoleBadgeLabel = () => {
    if (isAdmin) return "Administrator";
    switch (role) {
      case "hr_intern":
        return "HR Intern";
      case "software_intern":
        return "Software Intern";
      case "student_project":
        return "Project Student";
      case "freelancer":
        return "Freelancer";
      case "patient":
        return "Patient";
      case "doctor":
        return "Doctor / Nurse";
      case "employer":
        return "Employer";
      case "student":
        return "Student";
      default:
        return "Student";
    }
  };

  const handleLogout = async () => {
    try {
      await signOut();
      if (isAdmin) {
        navigate("/admin/login");
      } else if (role === "student_project") {
        navigate("/project-login");
      } else if (role === "freelancer" || role === "patient") {
        navigate(`/auth?role=${role}`);
      } else {
        navigate("/auth?role=student");
      }
    } catch (error) {
      console.error("Error signing out:", error);
    }
  };

  return (
    <aside className="w-64 bg-card border-r border-border h-full lg:h-screen lg:sticky lg:top-0 flex flex-col overflow-hidden">
      <div className="p-4 border-b border-border shrink-0">
        <Link to="/" className="flex items-center gap-2">
          <div className="flex h-10 w-10 items-center justify-center rounded-lg gradient-primary">
            <GraduationCap className="h-6 w-6 text-primary-foreground" />
          </div>
          <div>
            <span className="text-base font-heading font-bold text-foreground">Aadhyra Innovations</span>
            <span className="block text-xs text-muted-foreground">{getPortalLabel()}</span>
          </div>
        </Link>
      </div>

      <div className="p-4 border-b border-border shrink-0">
        <div className="flex items-center gap-3">
          <div className="h-10 w-10 rounded-full bg-primary/10 flex items-center justify-center">
            <User className="h-5 w-5 text-primary" />
          </div>
          <div className="flex-1 min-w-0">
            <p className="font-medium text-foreground truncate">{profile?.full_name || getRoleBadgeLabel()}</p>
            <p className="text-xs text-muted-foreground">{getRoleBadgeLabel()}</p>
          </div>
        </div>
      </div>

      <nav className="flex-1 min-h-0 p-3 space-y-1 overflow-y-auto">
        {menuItems.map((item) => {
          const isActive =
            location.pathname === item.href ||
            (item.href === "/dashboard/software-tasks" && location.pathname.startsWith("/dashboard/software-tasks/"));
          const IconComponent = item.icon;
          return (
            <Link
              key={item.href}
              to={item.href}
              className={cn(
                "flex items-center gap-3 px-3 py-2 rounded-lg text-sm font-medium transition-colors",
                isActive ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground hover:bg-muted",
              )}
            >
              <IconComponent className="h-4 w-4 shrink-0" />
              <span className="truncate">{item.label}</span>
            </Link>
          );
        })}
      </nav>

      <div className="p-4 border-t border-border shrink-0 bg-card">
        <Button
          variant="ghost"
          className="w-full justify-start text-muted-foreground hover:text-destructive"
          onClick={handleLogout}
        >
          <LogOut className="h-5 w-5 mr-3" />
          Sign Out
        </Button>
      </div>
    </aside>
  );
};

export default DashboardSidebar;
