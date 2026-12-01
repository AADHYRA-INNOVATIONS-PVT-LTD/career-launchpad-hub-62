import { useState, useEffect, useMemo } from "react";
import { useNavigate, useSearchParams, Link } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import Navbar from "@/components/layout/Navbar";
import Footer from "@/components/layout/Footer";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/hooks/use-toast";
import {
  Briefcase,
  CheckCircle,
  FileText,
  GraduationCap,
  Loader2,
  BookOpen,
  Calendar,
  AlertCircle,
  Clock,
  ArrowRight,
  ArrowLeft,
  Building,
  ShieldCheck,
  Send
} from "lucide-react";

interface InternshipProgram {
  id: string;
  slug: string;
  title: string;
  vertical: string;
  mode: string;
  description: string | null;
  sort_order: number;
}

interface DurationOption {
  months: number;
  price_inr: number;
}

const FALLBACK_PROGRAMS: InternshipProgram[] = [
  {
    id: "java-fs",
    slug: "java-fullstack",
    title: "Java Full Stack Developer",
    vertical: "IT",
    mode: "online",
    description: "Master Core & Advanced Java, Spring Boot, Microservices, React.js, and relational databases with hands-on projects.",
    sort_order: 1,
  },
  {
    id: "ai-ml",
    slug: "ai-ml",
    title: "AI & Machine Learning Engineer",
    vertical: "IT",
    mode: "online",
    description: "Deep dive into Python, Scikit-learn, TensorFlow, Neural Networks, Computer Vision, and generative AI systems.",
    sort_order: 2,
  },
  {
    id: "data-analytics",
    slug: "data-analytics",
    title: "Data Analytics & BI Specialist",
    vertical: "IT",
    mode: "online",
    description: "Advanced data storytelling, SQL queries, Power BI / Tableau dashboards, ETL pipelines, and statistical analysis.",
    sort_order: 3,
  },
  {
    id: "aws-cloud",
    slug: "aws-cloud",
    title: "Cloud Computing & DevOps (AWS)",
    vertical: "IT",
    mode: "online",
    description: "AWS cloud architecture, EC2, S3, Lambda, Docker, Kubernetes, CI/CD pipelines, and infrastructure as code.",
    sort_order: 4,
  },
];

const FALLBACK_DURATIONS: DurationOption[] = [
  { months: 1, price_inr: 4999 },
  { months: 2, price_inr: 9999 },
  { months: 3, price_inr: 14999 },
  { months: 6, price_inr: 24999 },
];

const STEPS = [
  { id: 1, label: "Program Track", icon: BookOpen },
  { id: 2, label: "Academic Details", icon: GraduationCap },
  { id: 3, label: "Review & Submit", icon: FileText },
  { id: 4, label: "Confirmation", icon: CheckCircle },
];

const InternshipEnrollPage = () => {
  const { user, profile, studentProfile } = useAuth();
  const navigate = useNavigate();
  const { toast } = useToast();
  const [params] = useSearchParams();

  const [step, setStep] = useState(1);
  const [loadingPrograms, setLoadingPrograms] = useState(true);
  const [programs, setPrograms] = useState<InternshipProgram[]>(FALLBACK_PROGRAMS);
  const [durations, setDurations] = useState<DurationOption[]>(FALLBACK_DURATIONS);

  // Form selections
  const [selectedSlug, setSelectedSlug] = useState<string>("");
  const [selectedMonths, setSelectedMonths] = useState<number>(3);
  const [startDate, setStartDate] = useState<string>("");
  const [statement, setStatement] = useState<string>("");

  // Submission state
  const [submitting, setSubmitting] = useState(false);
  const [submittedApplication, setSubmittedApplication] = useState<any>(null);

  // Date range limits: today to today + 90 days
  const todayStr = useMemo(() => new Date().toISOString().slice(0, 10), []);
  const maxDateStr = useMemo(() => {
    const d = new Date();
    d.setDate(d.getDate() + 90);
    return d.toISOString().slice(0, 10);
  }, []);

  // Set default start date to next Monday if empty
  useEffect(() => {
    if (!startDate) {
      const nextMon = new Date();
      const day = nextMon.getDay();
      const diff = nextMon.getDate() + (day === 0 ? 1 : 8 - day);
      nextMon.setDate(diff);
      setStartDate(nextMon.toISOString().slice(0, 10));
    }
  }, [startDate]);

  // Auth guard & data fetch
  useEffect(() => {
    if (!user) {
      navigate("/auth?redirect=/internships/enroll");
      return;
    }

    const fetchData = async () => {
      setLoadingPrograms(true);
      try {
        // Fetch active programs from internship_programs table
        const { data: progData, error: progErr } = await supabase
          .from("internship_programs")
          .select("id, slug, title, vertical, mode, description, sort_order")
          .eq("is_active", true)
          .order("sort_order", { ascending: true });

        if (!progErr && progData && progData.length > 0) {
          setPrograms(progData);
        }

        // Fetch durations
        const { data: durData, error: durErr } = await supabase
          .from("internship_durations")
          .select("months, price_inr")
          .eq("is_active", true)
          .eq("vertical", "IT")
          .order("months", { ascending: true });

        if (!durErr && durData && durData.length > 0) {
          setDurations(durData);
        }
      } catch (err) {
        console.warn("Could not load dynamic internship metadata, using defaults:", err);
      } finally {
        setLoadingPrograms(false);
      }
    };

    fetchData();
  }, [user, navigate]);

  // Pre-select program from query parameters
  useEffect(() => {
    const querySlug = params.get("program") || params.get("course") || params.get("slug");
    if (querySlug && programs.length > 0) {
      const match = programs.find(
        (p) => p.slug.toLowerCase() === querySlug.toLowerCase() || p.id === querySlug
      );
      if (match) {
        setSelectedSlug(match.slug);
      } else if (!selectedSlug) {
        setSelectedSlug(programs[0].slug);
      }
    } else if (!selectedSlug && programs.length > 0) {
      setSelectedSlug(programs[0].slug);
    }
  }, [params, programs, selectedSlug]);

  const selectedProgram = useMemo(
    () => programs.find((p) => p.slug === selectedSlug) || programs[0],
    [programs, selectedSlug]
  );

  const selectedDurationPrice = useMemo(() => {
    const dur = durations.find((d) => d.months === selectedMonths);
    return dur ? dur.price_inr : 14999;
  }, [durations, selectedMonths]);

  const isEducationComplete = Boolean(studentProfile?.education_completed);

  const handleNextToStep2 = () => {
    if (!selectedSlug) {
      toast({
        title: "Program Required",
        description: "Please select an internship track to continue.",
        variant: "destructive",
      });
      return;
    }
    setStep(2);
  };

  const handleNextToStep3 = () => {
    if (!isEducationComplete) {
      toast({
        title: "Academic Profile Incomplete",
        description: "Please complete your college, degree, and academic year in your profile before continuing.",
        variant: "destructive",
      });
      return;
    }

    if (!startDate) {
      toast({
        title: "Start Date Required",
        description: "Please select your preferred internship start date.",
        variant: "destructive",
      });
      return;
    }

    if (statement && statement.length > 1500) {
      toast({
        title: "Statement Too Long",
        description: "Statement of purpose must be within 1500 characters.",
        variant: "destructive",
      });
      return;
    }

    setStep(3);
  };

  const handleSubmitApplication = async () => {
    if (!user || !selectedProgram) return;

    setSubmitting(true);
    try {
      const { data, error } = await supabase.rpc("submit_internship_application", {
        p_program_slug: selectedProgram.slug,
        p_months: selectedMonths,
        p_start_preference: startDate || null,
        p_statement: statement?.trim() || null,
      });

      if (error) {
        const errorMsg = error.message || "";

        if (errorMsg.includes("profile_incomplete")) {
          toast({
            title: "Academic Profile Incomplete",
            description: "College, degree, and academic year are mandatory. Please update your profile.",
            variant: "destructive",
          });
          navigate("/dashboard/profile?onboarding=1");
          return;
        }

        if (errorMsg.includes("duplicate_application") || error.code === "23505") {
          toast({
            title: "Application Already Submitted",
            description: "You already have an active application under review for this track.",
            variant: "destructive",
          });
          return;
        }

        if (errorMsg.includes("email_not_verified")) {
          toast({
            title: "Email Verification Required",
            description: "Please verify your email address to submit applications.",
            variant: "destructive",
          });
          return;
        }

        if (errorMsg.includes("rate_limited")) {
          toast({
            title: "Daily Limit Reached",
            description: "Maximum 10 applications allowed in 24 hours.",
            variant: "destructive",
          });
          return;
        }

        if (errorMsg.includes("invalid_start_date")) {
          toast({
            title: "Invalid Start Date",
            description: "Preferred start date must be between today and 90 days from now.",
            variant: "destructive",
          });
          return;
        }

        if (errorMsg.includes("statement_too_long")) {
          toast({
            title: "Statement Too Long",
            description: "Statement of purpose must not exceed 1500 characters.",
            variant: "destructive",
          });
          return;
        }

        throw error;
      }

      setSubmittedApplication(data);
      setStep(4);
      toast({
        title: "Application Submitted Successfully",
        description: `Your application code is ${data.application_code}.`,
      });
    } catch (err: any) {
      console.error("Submission error:", err);
      toast({
        title: "Submission Failed",
        description: err.message || "Failed to submit application. Please try again.",
        variant: "destructive",
      });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-background flex flex-col">
      <Navbar />

      <main className="container py-8 max-w-3xl flex-1">
        {/* Header */}
        <div className="text-center mb-8">
          <Badge variant="outline" className="mb-3">
            <Briefcase className="h-3 w-3 mr-1" /> Student Internship Portal
          </Badge>
          <h1 className="font-heading text-3xl md:text-4xl font-bold mb-2">
            Apply for Industry Internship
          </h1>
          <p className="text-muted-foreground text-sm max-w-xl mx-auto">
            Hands-on enterprise projects, mentor code reviews, and industry-recognized verification.
          </p>
        </div>

        {/* Stepper Progress */}
        <div className="flex items-center justify-between mb-8 px-2">
          {STEPS.map((s, i) => (
            <div key={s.id} className="flex items-center flex-1">
              <div className="flex flex-col items-center">
                <div
                  className={`h-10 w-10 rounded-full flex items-center justify-center transition-colors ${
                    step >= s.id
                      ? "bg-primary text-primary-foreground shadow-sm"
                      : "bg-muted text-muted-foreground"
                  }`}
                >
                  <s.icon className="h-5 w-5" />
                </div>
                <span
                  className={`text-[11px] mt-1.5 text-center font-medium ${
                    step >= s.id ? "text-foreground" : "text-muted-foreground"
                  }`}
                >
                  {s.label}
                </span>
              </div>
              {i < STEPS.length - 1 && (
                <div
                  className={`h-0.5 flex-1 mx-2 transition-colors ${
                    step > s.id ? "bg-primary" : "bg-muted"
                  }`}
                />
              )}
            </div>
          ))}
        </div>

        {/* STEP 1: Program & Duration Selection */}
        {step === 1 && (
          <Card className="shadow-card">
            <CardHeader>
              <CardTitle>Choose Your Internship Track</CardTitle>
              <CardDescription>
                Select your specialized technical program and preferred duration
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              {loadingPrograms ? (
                <div className="py-12 flex justify-center">
                  <Loader2 className="h-8 w-8 animate-spin text-primary" />
                </div>
              ) : (
                <>
                  {/* Program Cards */}
                  <div className="space-y-3">
                    <Label className="text-sm font-semibold">Select Track</Label>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      {programs.map((prog) => {
                        const isSelected = selectedSlug === prog.slug;
                        return (
                          <div
                            key={prog.id}
                            onClick={() => setSelectedSlug(prog.slug)}
                            className={`p-4 rounded-lg border cursor-pointer transition-all ${
                              isSelected
                                ? "border-primary bg-primary/5 shadow-sm ring-1 ring-primary"
                                : "border-border hover:border-primary/50 bg-card"
                            }`}
                          >
                            <div className="flex items-start justify-between">
                              <h4 className="font-semibold text-sm">{prog.title}</h4>
                              <Badge variant="outline" className="text-[10px] uppercase font-mono">
                                {prog.vertical}
                              </Badge>
                            </div>
                            <p className="text-xs text-muted-foreground mt-1 line-clamp-2">
                              {prog.description || "Industry-aligned practical curriculum"}
                            </p>
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  {/* Duration Selector */}
                  <div className="space-y-3 pt-2">
                    <Label className="text-sm font-semibold">Select Duration</Label>
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                      {durations.map((dur) => {
                        const isSelected = selectedMonths === dur.months;
                        return (
                          <div
                            key={dur.months}
                            onClick={() => setSelectedMonths(dur.months)}
                            className={`p-3 rounded-lg border text-center cursor-pointer transition-all ${
                              isSelected
                                ? "border-primary bg-primary/5 ring-1 ring-primary font-semibold text-primary"
                                : "border-border hover:border-primary/50"
                            }`}
                          >
                            <div className="text-sm font-bold">{dur.months} Month{dur.months > 1 ? "s" : ""}</div>
                            <div className="text-xs text-muted-foreground mt-0.5">
                              ₹{dur.price_inr.toLocaleString()}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  {/* Selected Track Summary Card */}
                  {selectedProgram && (
                    <Card className="bg-muted/40 border-dashed">
                      <CardContent className="pt-4 space-y-2 text-sm">
                        <div className="flex justify-between items-center">
                          <span className="font-semibold">{selectedProgram.title}</span>
                          <Badge className="bg-primary/10 text-primary border-primary/20">
                            {selectedMonths} Months Track
                          </Badge>
                        </div>
                        <p className="text-xs text-muted-foreground">{selectedProgram.description}</p>
                        <div className="flex justify-between items-center pt-2 border-t text-sm font-medium">
                          <span className="text-muted-foreground">Standard Tuition:</span>
                          <span className="text-primary font-bold text-base">
                            ₹{selectedDurationPrice.toLocaleString()}
                          </span>
                        </div>
                      </CardContent>
                    </Card>
                  )}

                  <Button onClick={handleNextToStep2} className="w-full gap-2">
                    Continue to Academic Details <ArrowRight className="h-4 w-4" />
                  </Button>
                </>
              )}
            </CardContent>
          </Card>
        )}

        {/* STEP 2: Academic Verification & Preferences */}
        {step === 2 && (
          <Card className="shadow-card">
            <CardHeader>
              <CardTitle>Academic Verification & Preferences</CardTitle>
              <CardDescription>
                Confirm your verified student profile and state your preferred timeline
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-5">
              {/* Profile Completion Status Banner */}
              {!isEducationComplete ? (
                <div className="p-4 rounded-lg border border-amber-500/40 bg-amber-500/10 space-y-3">
                  <div className="flex items-start gap-2.5">
                    <AlertCircle className="h-5 w-5 text-amber-600 shrink-0 mt-0.5" />
                    <div className="text-sm text-amber-900 dark:text-amber-200">
                      <p className="font-semibold">Academic Profile Incomplete</p>
                      <p className="text-xs text-amber-800 dark:text-amber-300 mt-0.5">
                        Your College, Degree, and Academic Year must be completed before an application
                        can be submitted.
                      </p>
                    </div>
                  </div>
                  <Button
                    size="sm"
                    variant="outline"
                    className="border-amber-600/40 text-amber-800 dark:text-amber-200"
                    asChild
                  >
                    <Link to="/dashboard/profile?onboarding=1">
                      Complete Academic Profile Now →
                    </Link>
                  </Button>
                </div>
              ) : (
                <div className="p-3.5 rounded-lg border border-emerald-500/30 bg-emerald-500/5 flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <ShieldCheck className="h-5 w-5 text-emerald-600" />
                    <div>
                      <p className="text-xs font-semibold text-emerald-900 dark:text-emerald-200">
                        Academic Profile Verified
                      </p>
                      <p className="text-xs text-muted-foreground">
                        {studentProfile?.college} · {studentProfile?.degree} ({studentProfile?.academic_year} Year)
                      </p>
                    </div>
                  </div>
                  <Badge variant="outline" className="text-emerald-700 dark:text-emerald-400 border-emerald-500/30 font-mono text-[11px]">
                    {studentProfile?.student_code}
                  </Badge>
                </div>
              )}

              {/* Applicant Summary */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-3 bg-muted/40 rounded-lg text-sm">
                <div>
                  <span className="text-xs text-muted-foreground">Applicant Name</span>
                  <p className="font-medium">{profile?.full_name || user?.email}</p>
                </div>
                <div>
                  <span className="text-xs text-muted-foreground">Registered Email</span>
                  <p className="font-medium truncate">{user?.email}</p>
                </div>
                <div>
                  <span className="text-xs text-muted-foreground">College / University</span>
                  <p className="font-medium">{studentProfile?.college || "Not set"}</p>
                </div>
                <div>
                  <span className="text-xs text-muted-foreground">Degree & Branch</span>
                  <p className="font-medium">
                    {studentProfile?.degree || "Not set"} {studentProfile?.branch ? `(${studentProfile.branch})` : ""}
                  </p>
                </div>
              </div>

              {/* Preferred Start Date */}
              <div className="space-y-2">
                <Label htmlFor="start_date" className="flex items-center gap-1.5 text-sm">
                  <Calendar className="h-4 w-4 text-muted-foreground" />
                  Preferred Start Date *
                </Label>
                <Input
                  id="start_date"
                  type="date"
                  min={todayStr}
                  max={maxDateStr}
                  value={startDate}
                  onChange={(e) => setStartDate(e.target.value)}
                  className="w-full"
                />
                <p className="text-xs text-muted-foreground">
                  Select a start date within the next 90 days. Batches commence every Monday.
                </p>
              </div>

              {/* Statement of Purpose */}
              <div className="space-y-2">
                <div className="flex justify-between items-center">
                  <Label htmlFor="statement" className="text-sm">
                    Statement of Purpose / Career Goals (Optional)
                  </Label>
                  <span className={`text-xs ${statement.length > 1500 ? "text-destructive font-bold" : "text-muted-foreground"}`}>
                    {statement.length} / 1500
                  </span>
                </div>
                <Textarea
                  id="statement"
                  rows={4}
                  maxLength={1500}
                  value={statement}
                  onChange={(e) => setStatement(e.target.value)}
                  placeholder="Share what projects you have built, why you are choosing this track, and your career objectives..."
                />
              </div>

              <div className="flex gap-3 pt-2">
                <Button variant="outline" onClick={() => setStep(1)} className="flex-1 gap-1">
                  <ArrowLeft className="h-4 w-4" /> Back
                </Button>
                <Button
                  onClick={handleNextToStep3}
                  className="flex-1 gap-1"
                  disabled={!isEducationComplete}
                >
                  Review Application <ArrowRight className="h-4 w-4" />
                </Button>
              </div>
            </CardContent>
          </Card>
        )}

        {/* STEP 3: Review & Submit */}
        {step === 3 && selectedProgram && (
          <Card className="shadow-card">
            <CardHeader>
              <CardTitle>Review Your Application</CardTitle>
              <CardDescription>
                Confirm all application details before final submission
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              {/* Application Details Summary */}
              <div className="space-y-3 border rounded-lg p-4 bg-muted/20">
                <div className="flex justify-between items-center border-b pb-3">
                  <div>
                    <h3 className="font-bold text-base">{selectedProgram.title}</h3>
                    <p className="text-xs text-muted-foreground">Mode: Online · IT Vertical</p>
                  </div>
                  <div className="text-right">
                    <div className="text-lg font-bold text-primary">₹{selectedDurationPrice.toLocaleString()}</div>
                    <Badge variant="outline" className="text-xs">
                      {selectedMonths} Months
                    </Badge>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3 text-xs pt-1">
                  <div>
                    <span className="text-muted-foreground">Applicant:</span>
                    <p className="font-semibold text-sm">{profile?.full_name || "Student"}</p>
                  </div>
                  <div>
                    <span className="text-muted-foreground">Student ID:</span>
                    <p className="font-semibold text-sm font-mono">{studentProfile?.student_code || "Pending"}</p>
                  </div>
                  <div>
                    <span className="text-muted-foreground">Institution:</span>
                    <p className="font-medium text-sm">{studentProfile?.college}</p>
                  </div>
                  <div>
                    <span className="text-muted-foreground">Program:</span>
                    <p className="font-medium text-sm">{studentProfile?.degree} ({studentProfile?.academic_year} Year)</p>
                  </div>
                  <div>
                    <span className="text-muted-foreground">Start Preference:</span>
                    <p className="font-medium text-sm">{startDate || "Immediate"}</p>
                  </div>
                  <div>
                    <span className="text-muted-foreground">Verification Status:</span>
                    <p className="font-medium text-sm text-emerald-600">Profile Complete</p>
                  </div>
                </div>

                {statement && (
                  <div className="border-t pt-3">
                    <span className="text-xs text-muted-foreground">Statement of Purpose:</span>
                    <p className="text-xs mt-1 text-foreground/90 italic bg-background p-2.5 rounded border">
                      "{statement}"
                    </p>
                  </div>
                )}
              </div>

              {/* Policy & Terms Notice */}
              <div className="text-xs text-muted-foreground bg-accent/10 border border-accent/20 rounded-md p-3 space-y-1">
                <p className="font-medium text-foreground">Application Verification Policy</p>
                <p>
                  Your application will be evaluated by our technical mentorship board. Once approved,
                  you will receive your official internship offer letter and instructions to begin your coursework.
                </p>
              </div>

              <div className="flex gap-3">
                <Button variant="outline" onClick={() => setStep(2)} className="flex-1 gap-1" disabled={submitting}>
                  <ArrowLeft className="h-4 w-4" /> Edit Details
                </Button>
                <Button onClick={handleSubmitApplication} className="flex-1 gap-2" disabled={submitting}>
                  {submitting ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Send className="h-4 w-4" />
                  )}
                  Submit Application
                </Button>
              </div>
            </CardContent>
          </Card>
        )}

        {/* STEP 4: Application Confirmation */}
        {step === 4 && (
          <Card className="border-emerald-500/30 bg-gradient-to-br from-emerald-500/5 to-primary/5 shadow-card">
            <CardContent className="py-10 text-center space-y-5">
              <div className="inline-flex h-16 w-16 rounded-full bg-emerald-500/10 items-center justify-center">
                <CheckCircle className="h-8 w-8 text-emerald-600" />
              </div>

              <div className="space-y-1">
                <h2 className="text-2xl font-bold font-heading">Application Submitted! 🎉</h2>
                <p className="text-muted-foreground text-sm max-w-md mx-auto">
                  Your internship application has been successfully recorded in the portal.
                </p>
              </div>

              {submittedApplication && (
                <div className="max-w-md mx-auto bg-card border rounded-lg p-4 text-left space-y-2 text-sm shadow-sm">
                  <div className="flex justify-between items-center border-b pb-2">
                    <span className="text-xs text-muted-foreground">Application Code</span>
                    <span className="font-mono font-bold text-primary">
                      {submittedApplication.application_code}
                    </span>
                  </div>
                  <div className="flex justify-between items-center text-xs">
                    <span className="text-muted-foreground">Track</span>
                    <span className="font-medium">{selectedProgram?.title}</span>
                  </div>
                  <div className="flex justify-between items-center text-xs">
                    <span className="text-muted-foreground">Duration</span>
                    <span className="font-medium">{submittedApplication.duration_months} Months</span>
                  </div>
                  <div className="flex justify-between items-center text-xs">
                    <span className="text-muted-foreground">Status</span>
                    <Badge variant="outline" className="bg-amber-500/10 text-amber-700 dark:text-amber-300 border-amber-500/30 text-[11px]">
                      Submitted · Under Review
                    </Badge>
                  </div>
                  <div className="flex justify-between items-center text-xs pt-1 border-t">
                    <span className="text-muted-foreground">Fee Snapshot</span>
                    <span className="font-bold">₹{submittedApplication.price_inr_snapshot?.toLocaleString()}</span>
                  </div>
                </div>
              )}

              <div className="flex flex-col sm:flex-row gap-3 justify-center pt-2 max-w-md mx-auto">
                <Button onClick={() => navigate("/dashboard/internship")} className="flex-1 gap-2">
                  <Briefcase className="h-4 w-4" /> View My Applications
                </Button>
                <Button variant="outline" onClick={() => navigate("/dashboard")} className="flex-1">
                  Go to Dashboard
                </Button>
              </div>
            </CardContent>
          </Card>
        )}
      </main>

      <Footer />
    </div>
  );
};

export default InternshipEnrollPage;
