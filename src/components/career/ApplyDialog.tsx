import { useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  ArrowRight,
  CreditCard,
  CheckCircle2,
  Briefcase,
  FileText,
  Code,
  Calendar,
  X,
} from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import { CareerRole } from "@/types/career";

interface ApplyDialogProps {
  job: Pick<CareerRole, "slug" | "title" | "company" | "experience_display" | "salary_display" | "requires_coding">;
  open: boolean;
  onClose: () => void;
}

const ApplyDialog = ({ job, open, onClose }: ApplyDialogProps) => {
  const navigate = useNavigate();
  const { user } = useAuth();

  if (!open) return null;

  const steps = [
    { step: 1, title: "Select Role", description: "Role selected — ready to register", icon: Briefcase, done: true },
    { step: 2, title: "Registration Form", description: "Submit personal, academic & resume details", icon: FileText },
    { step: 3, title: "MCQ Round (AI Proctored)", description: "Role-specific randomized test with camera, mic & tab lock", icon: CheckCircle2 },
    ...(job.requires_coding
      ? [{ step: 4, title: "Coding Round (AI Proctored)", description: "Live coding environment with sandboxed execution", icon: Code }]
      : [{ step: 4, title: "Coding Round (Skipped for Non-IT)", description: "Not required for this role — proceeds straight to HR", icon: Code, skipped: true }]),
    { step: 5, title: "HR Interview Round", description: "Schedule Zoom meeting or in-office face-to-face interview", icon: Calendar },
    { step: 6, title: "Pay Evaluation Fee", description: "Fresher: ₹300 | Experienced: ₹700 via Razorpay after rounds", icon: CreditCard },
  ];

  const handleStartApplication = () => {
    const targetPath = `/career/apply/${job.slug}`;
    onClose();
    if (!user) {
      navigate(`/login?returnTo=${encodeURIComponent(targetPath)}`);
      return;
    }
    navigate(targetPath);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4" onClick={onClose}>
      <div className="relative w-full max-w-lg bg-card rounded-2xl overflow-hidden shadow-2xl border" onClick={(e) => e.stopPropagation()}>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close dialog"
          className="absolute top-4 right-4 z-10 h-8 w-8 rounded-full bg-white/15 hover:bg-white/25 text-white flex items-center justify-center"
        >
          <X className="h-4 w-4" />
        </button>

        {/* Header */}
        <div className="gradient-hero text-primary-foreground p-6 pr-12">
          <h3 className="font-heading text-xl font-bold">{job.title}</h3>
          <p className="text-sm text-primary-foreground/80 mt-1">{job.company}</p>
          <div className="flex flex-wrap items-center gap-2 mt-3 text-xs">
            <Badge className="bg-white/20 text-white border-white/30">{job.salary_display}</Badge>
            <Badge className="bg-white/20 text-white border-white/30">{job.experience_display}</Badge>
            <Badge className="bg-emerald-500/25 text-white border-emerald-300/40">No Upfront Payment Required</Badge>
          </div>
        </div>

        {/* Steps Overview */}
        <div className="p-6 space-y-5">
          <div>
            <h4 className="font-heading font-semibold text-foreground">6-Step Hiring &amp; Assessment Flow</h4>
            <p className="text-xs text-muted-foreground mt-1">
              Complete your registration and assessments first. Evaluation fee is only in Step 6.
            </p>
          </div>

          <div className="space-y-3">
            {steps.map((s) => (
              <div key={s.step} className={`flex items-start gap-3 ${'skipped' in s && s.skipped ? 'opacity-55' : ''}`}>
                <div
                  className={`h-7 w-7 rounded-full flex items-center justify-center text-xs font-bold flex-shrink-0 ${
                    'done' in s && s.done
                      ? 'bg-emerald-600 text-white'
                      : 'bg-primary/10 text-primary'
                  }`}
                >
                  {s.step}
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <s.icon className="h-3.5 w-3.5 text-muted-foreground" />
                    <span className="text-sm font-medium text-foreground">{s.title}</span>
                  </div>
                  <p className="text-xs text-muted-foreground">{s.description}</p>
                </div>
              </div>
            ))}
          </div>

          <div className="flex gap-3 pt-2">
            <Button variant="outline" onClick={onClose} className="flex-1">
              Cancel
            </Button>
            <Button onClick={handleStartApplication} className="flex-1 gap-2">
              {user ? "Proceed to Registration" : "Sign In & Apply"}
              <ArrowRight className="h-4 w-4" />
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default ApplyDialog;
