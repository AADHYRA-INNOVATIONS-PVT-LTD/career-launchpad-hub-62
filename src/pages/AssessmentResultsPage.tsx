import { Link } from "react-router-dom";
import Navbar from "@/components/layout/Navbar";
import Footer from "@/components/layout/Footer";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { useCareerApplications } from "@/hooks/useCareerApplications";
import { CAREER_STATUS_LABELS } from "@/types/career";
import {
  CheckCircle2,
  Clock,
  ArrowRight,
  Award,
  Briefcase,
  GraduationCap,
  IndianRupee,
  TrendingUp,
  Users,
  Zap,
  Star,
  Mail,
  Phone,
  Sparkles,
  Building2,
  Target,
  FileText,
  PlayCircle,
  Loader2,
  ShieldAlert,
} from "lucide-react";

type AssessmentStatus = "shortlisted" | "waiting" | "not_selected";

const internshipBenefits = [
  { icon: PlayCircle, title: "Live Projects", description: "Work on real-world projects with industry mentors" },
  { icon: Award, title: "Internship Certificate", description: "Get an officially verified internship certificate" },
  { icon: IndianRupee, title: "Performance-based Stipend", description: "Earn ₹5,000 – ₹15,000/month based on performance" },
  { icon: Briefcase, title: "Full-time Opportunity", description: "Top performers receive full-time job offers" },
  { icon: TrendingUp, title: "Career Growth", description: "Structured learning path with mentorship and reviews" },
  { icon: Building2, title: "Industry Experience", description: "Gain experience across IT, HR, Marketing & Design verticals" },
];

const AssessmentResultsPage = () => {
  const { applications, loading } = useCareerApplications();
  const latestApp = applications[0] || null;

  const status: AssessmentStatus = latestApp
    ? latestApp.overall_status === "shortlisted" || latestApp.overall_status === "paid"
      ? "shortlisted"
      : latestApp.overall_status === "rejected" ||
          latestApp.overall_status === "disqualified" ||
          latestApp.overall_status.includes("failed")
        ? "not_selected"
        : "waiting"
    : "waiting";

  const stepDone = (stepNum: number) => {
    if (!latestApp) return false;
    if (latestApp.payment_status === "paid") return true;
    return latestApp.current_step > stepNum;
  };

  return (
    <div className="min-h-screen bg-background">
      <Navbar />
      <main>
        <section className="gradient-hero text-primary-foreground py-12 lg:py-16">
          <div className="container">
            <div className="max-w-3xl mx-auto text-center">
              <Badge className="mb-4 bg-white/20 text-white border-white/30">
                Assessment Results
              </Badge>
              <h1 className="font-heading text-3xl md:text-4xl lg:text-5xl font-bold mb-4">
                Your Career Assessment Status
              </h1>
              <p className="text-lg text-primary-foreground/80">
                {latestApp
                  ? `${latestApp.career_roles?.title || "Career Role"} (${latestApp.application_code}) — ${CAREER_STATUS_LABELS[latestApp.overall_status] || latestApp.overall_status}`
                  : "Track your interview progress and discover next steps"}
              </p>
            </div>
          </div>
        </section>

        <section className="py-10 border-b bg-card">
          <div className="container">
            {loading ? (
              <div className="flex justify-center py-6">
                <Loader2 className="h-6 w-6 animate-spin text-primary" />
              </div>
            ) : (
              <div className="max-w-4xl mx-auto">
                <h2 className="font-heading text-xl font-bold text-foreground mb-6 text-center">
                  6-Step Assessment Pipeline
                </h2>
                <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3">
                  {[
                    { label: "1. Select Role", done: true },
                    { label: "2. Registration", done: Boolean(latestApp) },
                    { label: "3. MCQ Round", done: stepDone(3) },
                    {
                      label: latestApp?.career_roles?.requires_coding === false ? "4. Coding (Skipped)" : "4. Coding Round",
                      done: stepDone(4) || latestApp?.career_roles?.requires_coding === false,
                    },
                    { label: "5. HR Interview", done: stepDone(5) },
                    { label: "6. Evaluation Fee", done: latestApp?.payment_status === "paid" },
                  ].map((step, idx) => (
                    <div key={step.label} className="text-center">
                      <div
                        className={`h-10 w-10 rounded-full mx-auto mb-2 flex items-center justify-center text-sm font-bold ${
                          step.done
                            ? "bg-green-500 text-white"
                            : latestApp && latestApp.current_step === idx + 1
                              ? "bg-primary text-primary-foreground animate-pulse"
                              : "bg-muted text-muted-foreground"
                        }`}
                      >
                        {step.done ? <CheckCircle2 className="h-5 w-5" /> : idx + 1}
                      </div>
                      <p className="text-xs text-muted-foreground font-medium">{step.label}</p>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </section>

        <section className="py-12 lg:py-16">
          <div className="container">
            <div className="max-w-4xl mx-auto">
              {status === "shortlisted" && (
                <div className="space-y-8">
                  <div className="bg-green-50 dark:bg-green-950/30 border-2 border-green-200 dark:border-green-800 rounded-2xl p-8 text-center">
                    <div className="h-20 w-20 rounded-full bg-green-100 flex items-center justify-center mx-auto mb-4">
                      <CheckCircle2 className="h-10 w-10 text-green-600" />
                    </div>
                    <h2 className="font-heading text-3xl font-bold text-green-800 dark:text-green-200 mb-3">
                      Application &amp; Evaluation Complete!
                    </h2>
                    <p className="text-green-700 dark:text-green-300 text-lg mb-6 max-w-xl mx-auto">
                      Your assessments and evaluation fee are verified. Our HR team will confirm your final schedule shortly.
                    </p>
                    <Badge className="bg-green-100 text-green-800 border-green-300 text-sm px-4 py-1.5">
                      <Mail className="h-4 w-4 mr-2" />
                      Application {latestApp?.application_code} is synced with your dashboard
                    </Badge>
                  </div>

                  <div className="flex flex-wrap gap-4 justify-center">
                    <Link to="/dashboard">
                      <Button variant="hero" size="lg" className="gap-2">
                        Go to Dashboard <ArrowRight className="h-5 w-5" />
                      </Button>
                    </Link>
                    <Link to="/contact">
                      <Button variant="outline" size="lg" className="gap-2">
                        <Phone className="h-4 w-4" /> Contact HR Team
                      </Button>
                    </Link>
                  </div>
                </div>
              )}

              {(status === "waiting" || status === "not_selected") && (
                <div className="space-y-8">
                  {status === "not_selected" && (
                    <div className="bg-amber-50 dark:bg-amber-950/30 border-2 border-amber-200 dark:border-amber-800 rounded-2xl p-8 text-center">
                      <div className="h-16 w-16 rounded-full bg-amber-100 flex items-center justify-center mx-auto mb-4">
                        <ShieldAlert className="h-8 w-8 text-amber-600" />
                      </div>
                      <h2 className="font-heading text-2xl font-bold text-amber-800 dark:text-amber-200 mb-3">
                        {latestApp?.overall_status === "disqualified"
                          ? "Assessment Terminated"
                          : "Assessment Not Cleared"}
                      </h2>
                      <p className="text-amber-700 dark:text-amber-300 max-w-xl mx-auto">
                        {latestApp?.disqualification_reason
                          ? `Terminated due to: ${latestApp.disqualification_reason.replace(/_/g, " ")}.`
                          : "Explore our internship and training programs to strengthen your skills."}
                      </p>
                    </div>
                  )}

                  {status === "waiting" && (
                    <div className="bg-blue-50 dark:bg-blue-950/30 border-2 border-blue-200 dark:border-blue-800 rounded-2xl p-8 text-center">
                      <div className="h-16 w-16 rounded-full bg-blue-100 flex items-center justify-center mx-auto mb-4">
                        <Clock className="h-8 w-8 text-blue-600 animate-pulse" />
                      </div>
                      <h2 className="font-heading text-2xl font-bold text-blue-800 dark:text-blue-200 mb-3">
                        {latestApp ? "Continue Your Assessment Pipeline" : "No Active Career Application"}
                      </h2>
                      <p className="text-blue-700 dark:text-blue-300 max-w-xl mx-auto mb-4">
                        {latestApp
                          ? `You are currently on Step ${latestApp.current_step} of 6.`
                          : "Visit the Careers page to choose a role and start your 6-step evaluation."}
                      </p>
                      <Link to={latestApp?.career_roles?.slug ? `/career/apply/${latestApp.career_roles.slug}` : "/career"}>
                        <Button className="gap-2">
                          {latestApp ? `Continue Step ${latestApp.current_step}` : "Browse Careers"}
                          <ArrowRight className="h-4 w-4" />
                        </Button>
                      </Link>
                    </div>
                  )}

                  <div>
                    <div className="text-center mb-8">
                      <Badge variant="outline" className="mb-3 text-primary border-primary/30 bg-primary/5">
                        <Star className="h-3 w-3 mr-1" />
                        Recommended for You
                      </Badge>
                      <h2 className="font-heading text-3xl font-bold text-foreground mb-3">
                        Explore Industry Internships
                      </h2>
                    </div>

                    <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6 mb-8">
                      {internshipBenefits.map((benefit) => {
                        const Icon = benefit.icon;
                        return (
                          <div
                            key={benefit.title}
                            className="bg-card rounded-xl border shadow-card p-5 hover:shadow-card-hover transition-all group"
                          >
                            <div className="h-10 w-10 rounded-lg bg-primary/10 text-primary flex items-center justify-center mb-3 group-hover:scale-110 transition-transform">
                              <Icon className="h-5 w-5" />
                            </div>
                            <h4 className="font-semibold text-foreground mb-1">{benefit.title}</h4>
                            <p className="text-sm text-muted-foreground">{benefit.description}</p>
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  <div className="bg-card rounded-2xl border shadow-card p-8">
                    <h3 className="font-heading text-xl font-bold text-foreground mb-6 text-center">
                      Take the Next Step
                    </h3>
                    <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
                      <Link to="/internships/enroll" className="block">
                        <Button variant="hero" size="lg" className="w-full gap-2 h-auto py-4 flex-col">
                          <GraduationCap className="h-6 w-6" />
                          <span>Join Internship</span>
                        </Button>
                      </Link>
                      <Link to="/career" className="block">
                        <Button variant="default" size="lg" className="w-full gap-2 h-auto py-4 flex-col">
                          <Zap className="h-6 w-6" />
                          <span>Browse Jobs</span>
                        </Button>
                      </Link>
                      <Link to="/contact" className="block">
                        <Button variant="outline" size="lg" className="w-full gap-2 h-auto py-4 flex-col">
                          <Users className="h-6 w-6" />
                          <span>Talk to Our Team</span>
                        </Button>
                      </Link>
                      <Button
                        variant="outline"
                        size="lg"
                        className="w-full gap-2 h-auto py-4 flex-col"
                        onClick={() => {
                          const chatBtn = document.querySelector('[aria-label="Open AI Assistant"]') as HTMLButtonElement;
                          if (chatBtn) chatBtn.click();
                        }}
                      >
                        <Sparkles className="h-6 w-6" />
                        <span>AI Assistant</span>
                      </Button>
                    </div>
                  </div>

                  <div className="flex flex-wrap gap-4 justify-center">
                    <Link to="/courses">
                      <Button variant="outline" size="lg" className="gap-2">
                        <FileText className="h-4 w-4" /> Browse Courses
                      </Button>
                    </Link>
                    <Link to="/student-ambassador">
                      <Button variant="outline" size="lg" className="gap-2">
                        <Target className="h-4 w-4" /> Become an Ambassador
                      </Button>
                    </Link>
                  </div>
                </div>
              )}
            </div>
          </div>
        </section>
      </main>
      <Footer />
    </div>
  );
};

export default AssessmentResultsPage;
