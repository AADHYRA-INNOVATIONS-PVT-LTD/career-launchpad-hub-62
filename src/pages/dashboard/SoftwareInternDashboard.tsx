import { useCallback, useEffect, useState } from "react";
import { Link, Navigate, useSearchParams } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Progress } from "@/components/ui/progress";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import {
  BookOpen,
  Briefcase,
  Calendar,
  CheckCircle2,
  ClipboardCheck,
  Code2,
  Copy,
  ExternalLink,
  FolderGit2,
  GraduationCap,
  Loader2,
  Send,
  ShieldAlert,
  Sparkles,
  User,
  UserCheck,
  Video,
} from "lucide-react";
import { toast } from "sonner";
import {
  fetchSoftwareWorkspaceData,
  fetchUserInternshipByProgram,
  fetchUserInternships,
  untypedSupabase,
} from "@/lib/internshipDb";
import {
  fetchInternAssignedProjectsEnriched,
  HR_ASSIGNED_PROJECTS_SYNC_EVENT,
  subscribeToHrAssignedProjectsRealtime,
} from "@/lib/hrSoftwareProjectsDb";
import type {
  AssignmentRecord,
  AssignmentSubmission,
  HrStudentProject,
  InternDocument,
  InternshipProject,
  InternshipRecord,
  InvoiceRecord,
  SessionAttendance,
  TrainingSession,
} from "@/types/internship";
import { InternDocumentsPanel } from "@/components/internship/InternDocumentsPanel";
import { HrAssignedProjectsPanel } from "@/components/internship/HrAssignedProjectsPanel";
import { fetchAllStudentProjects, STUDENT_PROJECTS_UPDATED_EVENT, updateStudentProjectWorkStatus } from "@/lib/studentProjectsStore";

const normalizedRef = (value: string | null | undefined) => (value || "").trim().toLowerCase();
const onlyDigits = (value: string | null | undefined) => (value || "").replace(/\D/g, "");

const projectAssignedToIntern = (project: HrStudentProject, identifiers: string[]) => {
  const assigned = normalizedRef(project.assigned_software_intern_ref);
  if (!assigned) return false;
  if (identifiers.some((identifier) => normalizedRef(identifier) === assigned)) return true;

  const assignedDigits = onlyDigits(assigned);
  return (
    assignedDigits.length >= 10 &&
    identifiers.some((identifier) => {
      const identifierDigits = onlyDigits(identifier);
      return (
        identifierDigits.length >= 10 &&
        (identifierDigits.endsWith(assignedDigits.slice(-10)) || assignedDigits.endsWith(identifierDigits.slice(-10)))
      );
    })
  );
};

interface CertLite {
  id: string;
  certificate_id: string;
  certificate_type: string;
  issue_date: string;
  verified: boolean | null;
}

const badgeForStatus = (status: string) => {
  switch (status) {
    case "present":
    case "graded":
    case "verified":
    case "completed":
    case "active":
      return <Badge className="bg-healthcare text-white capitalize">{status}</Badge>;
    case "late":
    case "needs_revision":
    case "under_review":
      return <Badge className="bg-amber-100 text-amber-800 capitalize">{status.replace("_", " ")}</Badge>;
    case "absent":
    case "rejected":
      return <Badge variant="destructive" className="capitalize">{status}</Badge>;
    default:
      return <Badge variant="outline" className="capitalize">{status}</Badge>;
  }
};

const SoftwareInternDashboard = ({ defaultTab = "overview" }: { defaultTab?: string }) => {
  const [searchParams, setSearchParams] = useSearchParams();
  const requestedTab = searchParams.get("tab") || defaultTab;
  const [activeTab, setActiveTab] = useState(requestedTab);

  useEffect(() => {
    const paramTab = searchParams.get("tab");
    if (paramTab) setActiveTab(paramTab);
  }, [searchParams]);

  const { user, profile, isAdmin } = useAuth();
  const [loading, setLoading] = useState(true);
  const [internship, setInternship] = useState<InternshipRecord | null>(null);
  const [hrOnlyRedirect, setHrOnlyRedirect] = useState(false);
  const [sessions, setSessions] = useState<TrainingSession[]>([]);
  const [attendance, setAttendance] = useState<SessionAttendance[]>([]);
  const [assignments, setAssignments] = useState<AssignmentRecord[]>([]);
  const [submissions, setSubmissions] = useState<AssignmentSubmission[]>([]);
  const [projects, setProjects] = useState<InternshipProject[]>([]);
  const [documents, setDocuments] = useState<InternDocument[]>([]);
  const [invoices, setInvoices] = useState<InvoiceRecord[]>([]);
  const [certificates, setCertificates] = useState<CertLite[]>([]);
  const [hrAssignedProjects, setHrAssignedProjects] = useState<HrStudentProject[]>([]);
  const [individualHrProjectsCount, setIndividualHrProjectsCount] = useState<number>(0);
  const [submitting, setSubmitting] = useState(false);
  const [savingProjectStatus, setSavingProjectStatus] = useState<string | null>(null);

  const [assignmentInputs, setAssignmentInputs] = useState<Record<string, { repo_url: string; notes: string }>>({});
  const [projectForm, setProjectForm] = useState({
    title: "",
    description: "",
    tech_stack: "",
    repo_url: "",
    live_url: "",
    doc_url: "",
  });

  const loadWorkspace = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    try {
      const intern = await fetchUserInternshipByProgram(user.id, "software");
      setInternship(intern);
      if (!intern && !isAdmin) {
        const allInterns = await fetchUserInternships(user.id);
        const hasHr = allInterns.some((i) => i.program_type === "hr" && (i.status === "active" || i.status === "completed"));
        if (hasHr) {
          setHrOnlyRedirect(true);
          return;
        }
      }
      const identifiers = [user.id, user.email, profile?.mobile, intern?.intern_code].filter((value): value is string => Boolean(value));
      const [studentProjects, directHrProjects] = await Promise.all([
        fetchAllStudentProjects(),
        fetchInternAssignedProjectsEnriched(user.id, intern?.intern_code ?? null).catch(() => []),
      ]);
      setHrAssignedProjects(studentProjects.filter((project) => projectAssignedToIntern(project, identifiers)));
      setIndividualHrProjectsCount(directHrProjects.length);
      if (intern) {
        const data = await fetchSoftwareWorkspaceData(user.id, intern.id);
        setSessions(data.sessions);
        setAttendance(data.attendance);
        setAssignments(data.assignments);
        setSubmissions(data.assignmentSubmissions);
        setProjects(data.projects);
        setDocuments(data.documents);
        setInvoices(data.invoices);
        setCertificates(data.certificates as CertLite[]);
      }
      window.dispatchEvent(new CustomEvent("aadhyra:software-workspace-updated"));
    } finally {
      setLoading(false);
    }
  }, [user, isAdmin, profile?.mobile]);

  useEffect(() => {
    void loadWorkspace();
    const onProjectsUpdated = () => void loadWorkspace();
    window.addEventListener(STUDENT_PROJECTS_UPDATED_EVENT, onProjectsUpdated);
    window.addEventListener(HR_ASSIGNED_PROJECTS_SYNC_EVENT, onProjectsUpdated);
    window.addEventListener("storage", onProjectsUpdated);
    const unsubRealtime = subscribeToHrAssignedProjectsRealtime(() => void loadWorkspace());
    return () => {
      window.removeEventListener(STUDENT_PROJECTS_UPDATED_EVENT, onProjectsUpdated);
      window.removeEventListener(HR_ASSIGNED_PROJECTS_SYNC_EVENT, onProjectsUpdated);
      window.removeEventListener("storage", onProjectsUpdated);
      unsubRealtime();
    };
  }, [loadWorkspace]);

  const copyInternCode = async () => {
    const code = internship?.intern_code;
    if (!code) return;
    try {
      await navigator.clipboard.writeText(code);
      toast.success(`Copied Software Intern ID: ${code}`);
    } catch {
      toast.info(`Software Intern ID: ${code}`);
    }
  };

  const handleSubmitAssignment = async (assignmentId: string) => {
    if (!user || !internship) return;
    const input = assignmentInputs[assignmentId] || { repo_url: "", notes: "" };
    if (!input.repo_url.trim() && !input.notes.trim()) {
      toast.error("Please provide a repository/submission URL or solution notes.");
      return;
    }
    setSubmitting(true);
    try {
      const { error } = await untypedSupabase.from("assignment_submissions").upsert(
        {
          assignment_id: assignmentId,
          user_id: user.id,
          internship_id: internship.id,
          repo_url: input.repo_url.trim() || null,
          submission_url: input.repo_url.trim() || null,
          notes: input.notes.trim() || null,
          status: "submitted",
        },
        { onConflict: "assignment_id,user_id" },
      );
      if (error) throw error;
      toast.success("Assignment submitted for trainer evaluation!");
      await loadWorkspace();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Assignment submission failed");
    } finally {
      setSubmitting(false);
    }
  };

  const handleSubmitProject = async () => {
    if (!user || !internship) return;
    if (!projectForm.title.trim() || !projectForm.description.trim()) {
      toast.error("Project title and description are required.");
      return;
    }
    setSubmitting(true);
    try {
      const { error } = await untypedSupabase.from("internship_projects").insert({
        internship_id: internship.id,
        user_id: user.id,
        program_type: "software",
        title: projectForm.title.trim(),
        description: projectForm.description.trim(),
        tech_stack: projectForm.tech_stack.split(",").map((s) => s.trim()).filter(Boolean),
        repo_url: projectForm.repo_url.trim() || null,
        live_url: projectForm.live_url.trim() || null,
        doc_url: projectForm.doc_url.trim() || null,
      });
      if (error) throw error;
      toast.success("Software project submitted for verification!");
      setProjectForm({ title: "", description: "", tech_stack: "", repo_url: "", live_url: "", doc_url: "" });
      await loadWorkspace();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to submit project");
    } finally {
      setSubmitting(false);
    }
  };

  const handleProjectWorkStatus = async (project: HrStudentProject, workStatus: NonNullable<HrStudentProject["work_status"]>) => {
    setSavingProjectStatus(project.project_code);
    try {
      const updated = await updateStudentProjectWorkStatus({ projectCode: project.project_code, workStatus });
      setHrAssignedProjects((current) => current.map((item) => (item.project_code === updated.project_code ? updated : item)));
      toast.success(`Project ${project.project_code} marked ${workStatus.replace(/_/g, " ")}.`);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not update project status.");
    } finally {
      setSavingProjectStatus(null);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  if (hrOnlyRedirect) {
    return <Navigate to="/dashboard/hr" replace />;
  }

  if (!internship && !import.meta.env.DEV) {
    return (
      <div className="max-w-2xl mx-auto">
        <Card className="shadow-card">
          <CardContent className="py-12 text-center space-y-4">
            <Code2 className="h-14 w-14 mx-auto text-primary/60" />
            <h2 className="font-heading text-2xl font-bold">Software Intern Dashboard Locked</h2>
            <p className="text-muted-foreground text-sm max-w-md mx-auto">
              You do not have an active 6-Month Software Internship enrollment (₹4,999). Enroll and verify payment to unlock live trainer sessions, meeting links, assignments, projects, Offer Letter, and ID Card.
            </p>
            <Button asChild size="lg">
              <Link to="/internships/enroll?program=software">Enroll in Software Internship (₹4,999)</Link>
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  const internCode = internship?.intern_code || null;
  const presentCount = attendance.filter((a) => a.status === "present" || a.status === "late").length;
  const attendancePct = sessions.length > 0 ? Math.round((presentCount / sessions.length) * 100) : 0;
  const submittedCount = submissions.length;
  const verifiedProjects = projects.filter((p) => p.verification_status === "verified").length;
  const allAssignmentsSubmitted =
    assignments.length > 0 && assignments.every((a) => submissions.some((s) => s.assignment_id === a.id));
  const allSoftwareTasksCompleted =
    internship?.status === "completed" ||
    (allAssignmentsSubmitted && verifiedProjects > 0);
  const overallProgress = Math.min(
    100,
    Math.round(
      (submittedCount / Math.max(1, assignments.length)) * 50 +
        (presentCount / Math.max(1, sessions.length)) * 25 +
        (verifiedProjects > 0 ? 25 : projects.length > 0 ? 10 : 0),
    ),
  );

  return (
    <div className="space-y-6">
      {/* Top Header matching HR Intern Hub Layout */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-heading font-bold">Software Internship — Engineering Hub</h2>
          <p className="text-muted-foreground text-sm">
            Track live sessions, attendance, practical assignments, HR assigned projects, and official internship credentials.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {internCode ? (
            <>
              <Badge className="bg-primary/10 text-primary border-primary/20 px-3 py-1.5 font-mono">
                Software Intern ID: {internCode}
              </Badge>
              <Button size="sm" variant="outline" onClick={copyInternCode} className="gap-1.5 h-8 text-xs">
                <Copy className="h-3.5 w-3.5" /> Copy ID
              </Button>
            </>
          ) : (
            <Button asChild variant="accent">
              <Link to="/internships/enroll?program=software">Activate Software Internship (₹4,999)</Link>
            </Button>
          )}
        </div>
      </div>

      {!internship && (
        <Alert className="border-primary/30 bg-primary/5">
          <UserCheck className="h-4 w-4 text-primary" />
          <AlertTitle>Enroll in the 6-Month Software Engineering Internship (₹4,999) to Activate Full Features</AlertTitle>
          <AlertDescription className="flex flex-wrap items-center justify-between gap-3 text-xs text-muted-foreground mt-1">
            <span>
              Complete enrollment to receive your Unique Software Intern ID, live training sessions, HR assigned projects, Offer Letter, and Certificate.
            </span>
            <Button asChild size="sm" variant="accent">
              <Link to="/internships/enroll?program=software">Enroll for ₹4,999</Link>
            </Button>
          </AlertDescription>
        </Alert>
      )}

      {/* Overall Progress Card matching HR Hub */}
      <Card className="shadow-card">
        <CardContent className="pt-6 space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-sm font-medium">Overall Internship &amp; Training Progress</span>
            <span className="text-sm text-muted-foreground">{overallProgress}% completed</span>
          </div>
          <Progress value={overallProgress} className="h-2.5" />
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-1 text-xs">
            <div className={`p-2 rounded-lg border flex items-center gap-2 ${attendancePct >= 75 ? "bg-healthcare/10 border-healthcare/30 text-healthcare" : "bg-primary/5 border-primary/30 text-primary"}`}>
              <Video className="h-4 w-4 shrink-0" />
              <span className="font-medium truncate">Attendance ({attendancePct}%)</span>
            </div>
            <div className={`p-2 rounded-lg border flex items-center gap-2 ${allAssignmentsSubmitted ? "bg-healthcare/10 border-healthcare/30 text-healthcare" : "bg-primary/5 border-primary/30 text-primary"}`}>
              <ClipboardCheck className="h-4 w-4 shrink-0" />
              <span className="font-medium truncate">Assignments ({submittedCount}/{assignments.length})</span>
            </div>
            <div className={`p-2 rounded-lg border flex items-center gap-2 ${verifiedProjects > 0 ? "bg-healthcare/10 border-healthcare/30 text-healthcare" : "bg-primary/5 border-primary/30 text-primary"}`}>
              <FolderGit2 className="h-4 w-4 shrink-0" />
              <span className="font-medium truncate">Capstone Projects ({verifiedProjects}/{projects.length})</span>
            </div>
            <div className="p-2 rounded-lg border flex items-center gap-2 bg-primary/5 border-primary/30 text-primary">
              <Briefcase className="h-4 w-4 shrink-0" />
              <span className="font-medium truncate">HR Assigned ({individualHrProjectsCount})</span>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Performance Stipend Banner matching HR Hub */}
      <div className="overflow-hidden rounded-2xl border border-amber-300/80 bg-gradient-to-r from-amber-50 via-yellow-50 to-orange-100 px-4 py-3 shadow-sm dark:from-amber-950 dark:via-yellow-950/80 dark:to-orange-950">
        <div className="relative flex items-center gap-3 sm:gap-4">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-amber-400 to-orange-500 text-white shadow-md">
            <Sparkles className="h-5 w-5" aria-hidden="true" />
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-sm font-extrabold text-amber-950 dark:text-amber-100">
              Performance-based stipend opportunity: Up to ₹20,000 + FTE Conversion
            </p>
            <p className="mt-0.5 text-xs text-amber-900/80 dark:text-amber-200/80">
              Eligibility is strictly performance-based on live session attendance, graded assignments, HR-assigned delivery, and Admin evaluation.
            </p>
          </div>
          <Badge className="hidden shrink-0 border-amber-500/30 bg-white/70 text-amber-900 shadow-sm sm:inline-flex dark:bg-amber-900 dark:text-amber-100">
            Performance reward
          </Badge>
        </div>
      </div>

      <Tabs
        value={activeTab}
        onValueChange={(next) => {
          setActiveTab(next);
          if (searchParams.get("tab")) {
            setSearchParams({ tab: next }, { replace: true });
          }
        }}
        className="space-y-6"
      >
        <TabsList className="flex flex-wrap h-auto gap-1 bg-muted/60 p-1">
          <TabsTrigger value="overview">Overview &amp; Trainer</TabsTrigger>
          <TabsTrigger value="sessions">Live Sessions ({sessions.length})</TabsTrigger>
          <TabsTrigger value="attendance">Attendance ({attendancePct}%)</TabsTrigger>
          <TabsTrigger value="assignments">Assignments ({submittedCount}/{assignments.length})</TabsTrigger>
          <TabsTrigger value="hr-projects">HR Projects ({hrAssignedProjects.length})</TabsTrigger>
          <TabsTrigger value="projects">Projects ({projects.length})</TabsTrigger>
          <TabsTrigger value="hr-assigned-projects">
            HR Assigned Projects ({individualHrProjectsCount})
          </TabsTrigger>
          <TabsTrigger value="documents">Documents &amp; Certificate</TabsTrigger>
        </TabsList>

        {/* Overview & Trainer — 3-Card Layout matching HR Hub */}
        <TabsContent value="overview" className="space-y-6">
          <div className="grid md:grid-cols-3 gap-4">
            {/* Card 1 – Software Intern Profile */}
            <Card className="shadow-card">
              <CardHeader className="pb-2">
                <CardTitle className="text-base flex items-center gap-2">
                  <User className="h-4 w-4 text-primary" /> Software Intern Profile
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-2 text-sm">
                <p className="font-semibold text-base">{profile?.full_name || "Software Intern"}</p>
                <p className="text-muted-foreground text-xs break-all">{user?.email || "—"}</p>
                <p className="text-muted-foreground text-xs">
                  Education: <span className="text-foreground font-medium">{profile?.qualification || "Not specified"}</span>
                </p>
                <div className="pt-1 flex flex-wrap items-center gap-2">
                  <span className="font-mono text-xs bg-muted px-2 py-1 rounded border">
                    ID: <strong>{internCode || "PENDING"}</strong>
                  </span>
                  {internship?.status && badgeForStatus(internship.status)}
                </div>
              </CardContent>
            </Card>

            {/* Card 2 – Internship Details */}
            <Card className="shadow-card">
              <CardHeader className="pb-2">
                <CardTitle className="text-base flex items-center gap-2">
                  <GraduationCap className="h-4 w-4 text-primary" /> Internship Details
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-1.5 text-xs">
                <p className="font-semibold text-sm text-foreground">
                  Software Internship Program · ₹4,999
                </p>
                <p className="text-muted-foreground">
                  Duration: <strong className="text-foreground">{internship?.duration_months || 6} Months</strong>
                  {internship?.start_date ? ` (${internship.start_date} to ${internship.end_date || "Ongoing"})` : ""}
                </p>
                <p className="text-muted-foreground">
                  Cohort / Track: <strong className="text-foreground">{internship?.batch_name || "Assigned upon activation"}</strong>
                </p>
                <p className="text-muted-foreground">
                  Attendance Rate: <strong className="text-foreground">{attendancePct}%</strong> ({presentCount}/{sessions.length} sessions)
                </p>
                <div className="pt-1">
                  {badgeForStatus(internship?.status || "preview")}
                </div>
              </CardContent>
            </Card>

            {/* Card 3 – Assigned Trainer */}
            <Card className="shadow-card">
              <CardHeader className="pb-2">
                <CardTitle className="text-base flex items-center gap-2">
                  <UserCheck className="h-4 w-4 text-primary" /> Assigned Trainer
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-1.5 text-xs">
                <p className="font-semibold text-sm text-foreground">
                  {internship?.trainer?.full_name || internship?.mentor_name || "Pending Trainer Assignment"}
                </p>
                <p className="text-primary font-medium">
                  {internship?.trainer?.specialization || "Full-Stack Software Engineering Mentor"}
                </p>
                <p className="text-muted-foreground break-all">
                  {internship?.trainer?.email || "Trainer contact available once cohort starts"}
                </p>
                {internship?.trainer?.experience_years && (
                  <p className="text-muted-foreground">
                    Experience: <strong className="text-foreground">{internship.trainer.experience_years}+ years</strong>
                  </p>
                )}
                {internship?.trainer?.bio && (
                  <p className="text-muted-foreground leading-relaxed pt-1 line-clamp-3">
                    {internship.trainer.bio}
                  </p>
                )}
              </CardContent>
            </Card>
          </div>

          {/* Quick Jump to Separate Software Live Tasks (6 Stages) */}
          <Card className="shadow-card border-primary/25 bg-primary/5">
            <CardContent className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="space-y-1">
                <p className="font-heading font-semibold text-base flex items-center gap-2">
                  <ClipboardCheck className="h-5 w-5 text-primary" /> Software Live Tasks (6 Sequential Stages)
                </p>
                <p className="text-xs text-muted-foreground">
                  Separate from HR Assigned Projects: solve interactive 6-stage challenges, debugging labs, SQL/API exercises, and capstone milestones evaluated out of 100 marks.
                </p>
              </div>
              <Button asChild className="shrink-0 gap-1.5">
                <Link to="/dashboard/software-tasks">Open Software Live Tasks</Link>
              </Button>
            </CardContent>
          </Card>

          {/* HR Assigned Projects Summary Quick Jump */}
          <Card className="shadow-card">
            <CardContent className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="space-y-1">
                <p className="font-heading font-semibold text-base flex items-center gap-2">
                  <Briefcase className="h-5 w-5 text-primary" /> HR Coordinator Assigned Projects ({individualHrProjectsCount})
                </p>
                <p className="text-xs text-muted-foreground">
                  Projects assigned directly by your HR Coordinator using your Unique Software Intern ID appear in your <strong>HR Assigned Projects</strong> tab automatically.
                </p>
              </div>
              <Button type="button" variant="outline" onClick={() => setActiveTab("hr-assigned-projects")} className="shrink-0 gap-1.5">
                View HR Assigned Projects
              </Button>
            </CardContent>
          </Card>
        </TabsContent>

        {/* Live Training Sessions */}
        <TabsContent value="sessions" className="space-y-4">
          {sessions.length === 0 ? (
            <Card><CardContent className="py-10 text-center text-muted-foreground">No training sessions scheduled yet.</CardContent></Card>
          ) : (
            sessions.map((session) => (
              <Card key={session.id} className="shadow-card">
                <CardContent className="p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
                  <div className="space-y-1.5">
                    <div className="flex items-center gap-2 flex-wrap">
                      {badgeForStatus(session.status)}
                      {session.module_name && <Badge variant="secondary">{session.module_name}</Badge>}
                      <span className="text-xs text-muted-foreground flex items-center gap-1">
                        <Calendar className="h-3.5 w-3.5" /> {new Date(session.session_date).toLocaleString("en-IN")} · {session.duration_minutes} mins
                      </span>
                    </div>
                    <h3 className="font-heading font-semibold text-lg">{session.title}</h3>
                    {session.description && <p className="text-sm text-muted-foreground">{session.description}</p>}
                    <p className="text-xs text-muted-foreground">
                      Trainer: {session.trainer?.full_name || internship?.trainer?.full_name || "Cohort Trainer"}
                    </p>
                  </div>

                  <div className="flex flex-wrap gap-2 shrink-0">
                    <Button asChild size="sm" className="gap-1.5">
                      <a href={session.meeting_link} target="_blank" rel="noopener noreferrer">
                        <Video className="h-4 w-4" /> Join Live Session <ExternalLink className="h-3 w-3" />
                      </a>
                    </Button>
                    {session.materials_url && (
                      <Button asChild size="sm" variant="outline" className="gap-1.5">
                        <a href={session.materials_url} target="_blank" rel="noopener noreferrer">
                          <BookOpen className="h-4 w-4" /> Materials
                        </a>
                      </Button>
                    )}
                    {session.recording_url && (
                      <Button asChild size="sm" variant="outline" className="gap-1.5">
                        <a href={session.recording_url} target="_blank" rel="noopener noreferrer">
                          Recording
                        </a>
                      </Button>
                    )}
                  </div>
                </CardContent>
              </Card>
            ))
          )}
        </TabsContent>

        {/* Attendance */}
        <TabsContent value="attendance" className="space-y-4">
          <Card className="shadow-card">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <ClipboardCheck className="h-5 w-5 text-primary" /> Session Attendance ({attendancePct}%)
              </CardTitle>
              <CardDescription>Marked by your trainer/admin after live online sessions</CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              {sessions.length === 0 ? (
                <p className="text-sm text-muted-foreground text-center py-6">No attendance records yet.</p>
              ) : (
                sessions.map((s) => {
                  const record = attendance.find((a) => a.session_id === s.id);
                  return (
                    <div key={s.id} className="flex flex-wrap items-center justify-between gap-2 p-3 rounded-lg border text-sm">
                      <div>
                        <p className="font-medium">{s.title}</p>
                        <p className="text-xs text-muted-foreground">{new Date(s.session_date).toLocaleDateString("en-IN")}</p>
                      </div>
                      {record ? badgeForStatus(record.status) : <Badge variant="outline">Not Marked Yet</Badge>}
                    </div>
                  );
                })
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* Practical Assignments */}
        <TabsContent value="assignments" className="space-y-4">
          {assignments.length === 0 ? (
            <Card><CardContent className="py-10 text-center text-muted-foreground">No assignments published yet.</CardContent></Card>
          ) : (
            assignments.map((a) => {
              const sub = submissions.find((s) => s.assignment_id === a.id);
              const draft = assignmentInputs[a.id] || { repo_url: sub?.repo_url || "", notes: sub?.notes || "" };
              return (
                <Card key={a.id} className="shadow-card">
                  <CardHeader>
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <Badge variant="outline" className="mb-1">Week {a.week_number} · Max {a.max_score} pts</Badge>
                        <CardTitle className="text-lg">{a.title}</CardTitle>
                      </div>
                      {sub ? badgeForStatus(sub.status) : <Badge variant="secondary">Pending Submission</Badge>}
                    </div>
                    <CardDescription>{a.description}</CardDescription>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    {sub?.status === "graded" ? (
                      <div className="p-4 rounded-xl bg-healthcare/10 border border-healthcare/20 text-sm space-y-1">
                        <p className="font-semibold flex items-center gap-2 text-healthcare">
                          <CheckCircle2 className="h-4 w-4" /> Score: {sub.score ?? "-"} / {a.max_score}
                        </p>
                        {sub.feedback && <p className="text-muted-foreground">Trainer Feedback: {sub.feedback}</p>}
                      </div>
                    ) : (
                      <div className="space-y-3">
                        <div className="grid md:grid-cols-2 gap-3">
                          <div>
                            <Label>GitHub / Solution URL *</Label>
                            <Input
                              value={draft.repo_url}
                              onChange={(e) =>
                                setAssignmentInputs((prev) => ({
                                  ...prev,
                                  [a.id]: { ...draft, repo_url: e.target.value },
                                }))
                              }
                              placeholder="https://github.com/..."
                              className="mt-1"
                            />
                          </div>
                          <div>
                            <Label>Notes / Approach</Label>
                            <Input
                              value={draft.notes}
                              onChange={(e) =>
                                setAssignmentInputs((prev) => ({
                                  ...prev,
                                  [a.id]: { ...draft, notes: e.target.value },
                                }))
                              }
                              placeholder="Key implementation highlights"
                              className="mt-1"
                            />
                          </div>
                        </div>
                        <Button onClick={() => handleSubmitAssignment(a.id)} disabled={submitting} size="sm" className="gap-2">
                          <Send className="h-4 w-4" /> {sub ? "Update Submission" : "Submit Assignment"}
                        </Button>
                      </div>
                    )}
                  </CardContent>
                </Card>
              );
            })
          )}
        </TabsContent>

        {/* HR Task 4 Client/Student Projects */}
        <TabsContent value="hr-projects" className="space-y-4">
          {hrAssignedProjects.length === 0 ? (
            <Card><CardContent className="py-10 text-center text-muted-foreground">No Task 4 projects have been assigned to your Software Intern ID, email, or mobile number.</CardContent></Card>
          ) : (
            hrAssignedProjects.map((project) => (
              <Card key={project.id} className="shadow-card">
                <CardHeader>
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <Badge variant="secondary" className="mb-2 font-mono">{project.project_code}</Badge>
                      <CardTitle className="text-base">{project.project_title}</CardTitle>
                      <CardDescription>{project.project_description}</CardDescription>
                    </div>
                    <Badge className="bg-healthcare text-white">
                      {project.payment_status === "fully_paid" ? "Payment verified" : "Advance verified"} · {project.work_status?.replace(/_/g, " ") || "not started"}
                    </Badge>
                  </div>
                </CardHeader>
                <CardContent className="grid gap-3 border-t pt-4 text-sm sm:grid-cols-2">
                  <p><span className="text-xs text-muted-foreground">{project.project_category === "company" ? "Company" : project.project_category === "individual_client" ? "Client" : "Student"}</span><br /><strong>{project.contact_name || project.student_name}</strong></p>
                  {project.project_category === "college_student" && <p><span className="text-xs text-muted-foreground">College</span><br /><strong>{project.college}</strong></p>}
                  {project.mobile && <p><span className="text-xs text-muted-foreground">Contact mobile</span><br /><strong>{project.mobile}</strong></p>}
                  {project.contact_email && <p><span className="text-xs text-muted-foreground">Contact email</span><br /><strong>{project.contact_email}</strong></p>}
                  <p><span className="text-xs text-muted-foreground">Project fee</span><br /><strong>₹{project.amount_inr.toLocaleString("en-IN")}</strong></p>
                  <p><span className="text-xs text-muted-foreground">Deadline</span><br /><strong>{project.duration_days || 3} days</strong></p>
                  {project.address && <p className="sm:col-span-2"><span className="text-xs text-muted-foreground">Address</span><br /><strong>{project.address}</strong></p>}
                  {project.requirements && <p className="sm:col-span-2"><span className="text-xs text-muted-foreground">Requirements</span><br />{project.requirements}</p>}
                  <div className="sm:col-span-2 flex flex-wrap items-center gap-2 border-t pt-3">
                    <span className="text-xs text-muted-foreground">Project progress:</span>
                    <select
                      value={project.work_status || "not_started"}
                      disabled={savingProjectStatus === project.project_code}
                      onChange={(event) => void handleProjectWorkStatus(project, event.target.value as NonNullable<HrStudentProject["work_status"]>)}
                      className="h-9 rounded-md border border-input bg-background px-3 text-sm"
                    >
                      <option value="not_started">Not started</option>
                      <option value="in_progress">In progress</option>
                      <option value="under_review">Under review</option>
                      <option value="completed">Completed</option>
                    </select>
                    {savingProjectStatus === project.project_code && <Loader2 className="h-4 w-4 animate-spin text-primary" />}
                    {project.work_status_updated_at && <span className="text-xs text-muted-foreground">Updated {new Date(project.work_status_updated_at).toLocaleString("en-IN")}</span>}
                    {project.work_status_note && <span className="w-full text-xs text-muted-foreground">{project.work_status_note}</span>}
                  </div>
                </CardContent>
              </Card>
            ))
          )}
        </TabsContent>

        {/* Capstone Projects */}
        <TabsContent value="projects" className="space-y-6">
          <Card className="shadow-card">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <FolderGit2 className="h-5 w-5 text-primary" /> Submit Software Engineering Project
              </CardTitle>
              <CardDescription>Submit your practical capstone or module project for trainer/admin verification</CardDescription>
            </CardHeader>
            <CardContent className="grid md:grid-cols-2 gap-4">
              <div>
                <Label>Project Title *</Label>
                <Input value={projectForm.title} onChange={(e) => setProjectForm({ ...projectForm, title: e.target.value })} className="mt-1" />
              </div>
              <div>
                <Label>Tech Stack (comma-separated)</Label>
                <Input
                  value={projectForm.tech_stack}
                  onChange={(e) => setProjectForm({ ...projectForm, tech_stack: e.target.value })}
                  placeholder="React, TypeScript, Tailwind, Supabase"
                  className="mt-1"
                />
              </div>
              <div>
                <Label>GitHub Repository URL</Label>
                <Input value={projectForm.repo_url} onChange={(e) => setProjectForm({ ...projectForm, repo_url: e.target.value })} className="mt-1" />
              </div>
              <div>
                <Label>Live Deployment URL</Label>
                <Input value={projectForm.live_url} onChange={(e) => setProjectForm({ ...projectForm, live_url: e.target.value })} className="mt-1" />
              </div>
              <div className="md:col-span-2">
                <Label>Architecture &amp; Feature Description *</Label>
                <Textarea value={projectForm.description} onChange={(e) => setProjectForm({ ...projectForm, description: e.target.value })} rows={3} className="mt-1" />
              </div>
              <div className="md:col-span-2 flex justify-end">
                <Button onClick={handleSubmitProject} disabled={submitting} className="gap-2">
                  <Send className="h-4 w-4" /> Submit Project
                </Button>
              </div>
            </CardContent>
          </Card>

          <div className="space-y-3">
            {projects.map((p) => (
              <Card key={p.id} className="shadow-card">
                <CardContent className="p-4 flex flex-wrap items-start justify-between gap-3">
                  <div className="space-y-1">
                    <h4 className="font-semibold">{p.title}</h4>
                    <p className="text-xs text-muted-foreground">{p.description}</p>
                    <div className="flex flex-wrap gap-1.5 pt-1">
                      {p.tech_stack?.map((t) => (
                        <Badge key={t} variant="secondary" className="text-[11px]">{t}</Badge>
                      ))}
                    </div>
                    {p.admin_feedback && <p className="text-xs text-primary pt-1">Reviewer Feedback: {p.admin_feedback}</p>}
                  </div>
                  <div className="text-right space-y-1">
                    {badgeForStatus(p.verification_status)}
                    {p.score !== null && <p className="text-xs font-semibold">Score: {p.score}/100</p>}
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        </TabsContent>

        {/* HR Assigned Projects (Automatic Realtime Sync + Full Detail & Submission Workflow) */}
        <TabsContent value="hr-assigned-projects">
          <HrAssignedProjectsPanel
            userId={user?.id || ""}
            userName={profile?.full_name || user?.email || "Software Intern"}
            internCode={internCode}
          />
        </TabsContent>

        {/* Documents & Certificate */}
        <TabsContent value="documents">
          {internship ? (
            <InternDocumentsPanel
              internName={profile?.full_name || "Software Intern"}
              internEmail={user?.email || ""}
              internMobile={profile?.mobile}
              internship={internship}
              programType="software"
              documents={documents}
              invoices={invoices}
              certificates={certificates}
              allTasksCompleted={allSoftwareTasksCompleted}
              completionCategory="internship"
              pendingTasksSummary={`Submit all assignments (${submittedCount}/${assignments.length}) and get at least 1 project verified (${verifiedProjects} verified) to unlock.`}
            />
          ) : (
            <Card>
              <CardContent className="py-10 text-center text-sm text-muted-foreground">
                Enroll in the Software Internship (₹4,999) to unlock your Offer Letter, ID Card, Invoice, and Certificate.
              </CardContent>
            </Card>
          )}
        </TabsContent>
      </Tabs>
    </div>
  );
};

export default SoftwareInternDashboard;
