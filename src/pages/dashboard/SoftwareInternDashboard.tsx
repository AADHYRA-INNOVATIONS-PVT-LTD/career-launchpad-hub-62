import { useCallback, useEffect, useState } from "react";
import { Link, Navigate } from "react-router-dom";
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
  Calendar,
  CheckCircle2,
  ClipboardCheck,
  Code2,
  ExternalLink,
  FolderGit2,
  Loader2,
  Send,
  ShieldAlert,
  User,
  Video,
} from "lucide-react";
import { toast } from "sonner";
import {
  fetchSoftwareWorkspaceData,
  fetchUserInternshipByProgram,
  fetchUserInternships,
  untypedSupabase,
} from "@/lib/internshipDb";
import type {
  AssignmentRecord,
  AssignmentSubmission,
  InternDocument,
  InternshipProject,
  InternshipRecord,
  InvoiceRecord,
  SessionAttendance,
  TrainingSession,
  HrStudentProject,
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
  return assignedDigits.length >= 10 && identifiers.some((identifier) => {
    const identifierDigits = onlyDigits(identifier);
    return identifierDigits.length >= 10 &&
      (identifierDigits.endsWith(assignedDigits.slice(-10)) || assignedDigits.endsWith(identifierDigits.slice(-10)));
  });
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
      const studentProjects = await fetchAllStudentProjects();
      setHrAssignedProjects(studentProjects.filter((project) => projectAssignedToIntern(project, identifiers)));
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
    window.addEventListener("storage", onProjectsUpdated);
    return () => {
      window.removeEventListener(STUDENT_PROJECTS_UPDATED_EVENT, onProjectsUpdated);
      window.removeEventListener("storage", onProjectsUpdated);
    };
  }, [loadWorkspace]);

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

  const isDevUnlockedPreview = import.meta.env.DEV && !internship;

  const handleProjectWorkStatus = async (project: HrStudentProject, workStatus: NonNullable<HrStudentProject["work_status"]>) => {
    setSavingProjectStatus(project.project_code);
    try {
      const updated = await updateStudentProjectWorkStatus({ projectCode: project.project_code, workStatus });
      setHrAssignedProjects((current) => current.map((item) => item.project_code === updated.project_code ? updated : item));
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

  const presentCount = attendance.filter((a) => a.status === "present" || a.status === "late").length;
  const attendancePct = sessions.length > 0 ? Math.round((presentCount / sessions.length) * 100) : 0;
  const submittedCount = submissions.length;
  const verifiedProjects = projects.filter((p) => p.verification_status === "verified").length;
  const allAssignmentsSubmitted =
    assignments.length > 0 && assignments.every((a) => submissions.some((s) => s.assignment_id === a.id));
  const allSoftwareTasksCompleted =
    internship.status === "completed" ||
    (allAssignmentsSubmitted && verifiedProjects > 0);
  const overallProgress = Math.min(
    100,
    Math.round(
      ((submittedCount / Math.max(1, assignments.length)) * 50) +
        ((presentCount / Math.max(1, sessions.length)) * 25) +
        (verifiedProjects > 0 ? 25 : projects.length > 0 ? 10 : 0),
    ),
  );

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="rounded-2xl gradient-hero text-primary-foreground p-6 md:p-8 shadow-card">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <Badge className="bg-white/20 text-white border-white/30 mb-2">
              6-Month Software Engineering Internship · Live Online Track
            </Badge>
            <h1 className="font-heading text-2xl md:text-3xl font-bold">
              Welcome, {profile?.full_name || "Software Intern"}
            </h1>
            <p className="text-primary-foreground/80 text-sm mt-1">
              Software Intern ID: <strong className="text-white">{internship?.intern_code || "TEST-PREVIEW"}</strong> · Cohort:{" "}
              {internship?.batch_name || "Batch-2026-A"} · {internship?.start_date || "-"} to {internship?.end_date || "-"}
            </p>
          </div>
          <div className="bg-white/10 backdrop-blur rounded-xl p-4 border border-white/20 min-w-[210px]">
            <p className="text-xs uppercase tracking-wider text-white/75">Course & Project Progress</p>
            <p className="text-2xl font-bold mt-1">{overallProgress}% Complete</p>
            <Progress value={overallProgress} className="h-2 mt-2 bg-white/20" />
          </div>
        </div>
      </div>

      {isDevUnlockedPreview && (
        <Alert className="border-primary/30 bg-primary/5">
          <ShieldAlert className="h-4 w-4 text-primary" />
          <AlertTitle>Local Testing Preview Mode (Unlocked)</AlertTitle>
          <AlertDescription className="text-xs text-muted-foreground">
            Your logged-in account is viewing Software Intern Hub unlocked in local dev mode. Complete the ₹4,999 enrollment checkout to test live Razorpay verification and DB-backed submissions.
          </AlertDescription>
        </Alert>
      )}

      {/* Performance & merit evaluation notice */}
      <Alert className="border-amber-300/60 bg-amber-50/50 dark:bg-amber-950/20">
        <ShieldAlert className="h-4 w-4 text-amber-600" />
        <AlertTitle>Performance-Based Stipend &amp; FTE Opportunity</AlertTitle>
        <AlertDescription className="text-xs text-muted-foreground">
          Stipend opportunities (up to ₹20,000) and FTE conversion opportunities are strictly performance-based and evaluated on live session attendance, graded assignments, verified project delivery, and admin approval.
        </AlertDescription>
      </Alert>

      <Tabs defaultValue={defaultTab} className="space-y-6">
        <TabsList className="flex flex-wrap h-auto gap-1 bg-muted/60 p-1">
          <TabsTrigger value="overview">Overview & Trainer</TabsTrigger>
          <TabsTrigger value="sessions">Live Sessions ({sessions.length})</TabsTrigger>
          <TabsTrigger value="attendance">Attendance ({attendancePct}%)</TabsTrigger>
          <TabsTrigger value="assignments">Assignments ({submittedCount}/{assignments.length})</TabsTrigger>
          <TabsTrigger value="hr-projects">HR Projects ({hrAssignedProjects.length})</TabsTrigger>
          <TabsTrigger value="projects">Projects ({projects.length})</TabsTrigger>
          <TabsTrigger value="hr-assigned-projects">HR Assigned Projects</TabsTrigger>
          <TabsTrigger value="documents">Documents & Certificate</TabsTrigger>
        </TabsList>

        {/* Overview & Trainer */}
        <TabsContent value="overview" className="space-y-6">
          <div className="grid md:grid-cols-3 gap-4">
            <Card className="shadow-card">
              <CardHeader className="pb-2">
                <CardTitle className="text-sm text-muted-foreground">Software Intern Profile</CardTitle>
              </CardHeader>
              <CardContent className="space-y-1 text-sm">
                <p className="font-semibold text-base">{profile?.full_name}</p>
                <p className="text-muted-foreground">{user?.email}</p>
                <p className="text-muted-foreground">{profile?.qualification || "Engineering / CS Track"}</p>
                <Badge variant="outline" className="mt-2 font-mono">{internship?.intern_code || "TEST-PREVIEW"}</Badge>
              </CardContent>
            </Card>

            <Card className="shadow-card">
              <CardHeader className="pb-2">
                <CardTitle className="text-sm text-muted-foreground">6-Month Course Details</CardTitle>
              </CardHeader>
              <CardContent className="space-y-1 text-sm">
                <p className="font-semibold text-base">Software Internship (₹4,999 · 6 Months)</p>
                <p className="text-muted-foreground">Live Online Trainer-Led · Practical Assignments · Capstone</p>
                <p className="text-muted-foreground">Attendance: <strong>{attendancePct}%</strong></p>
              </CardContent>
            </Card>

            <Card className="shadow-card">
              <CardHeader className="pb-2">
                <CardTitle className="text-sm text-muted-foreground">Assigned Trainer</CardTitle>
              </CardHeader>
              <CardContent className="space-y-1 text-sm">
                <div className="flex items-center gap-2">
                  <User className="h-4 w-4 text-primary" />
                  <p className="font-semibold text-base">{internship?.trainer?.full_name || internship?.mentor_name || "Arjun Nair"}</p>
                </div>
                <p className="text-xs text-primary font-medium">{internship?.trainer?.specialization || "Full-Stack Engineering"}</p>
                <p className="text-xs text-muted-foreground">{internship?.trainer?.email || "Trainer assigned to cohort"}</p>
                {internship?.trainer?.bio && <p className="text-xs text-muted-foreground pt-1">{internship.trainer.bio}</p>}
              </CardContent>
            </Card>
          </div>

          <Card className="shadow-card border-primary/25 bg-primary/5">
            <CardContent className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="space-y-1">
                <p className="font-heading font-semibold text-base flex items-center gap-2">
                  <ClipboardCheck className="h-5 w-5 text-primary" /> Software Live Tasks (6 Sequential Stages)
                </p>
                <p className="text-xs text-muted-foreground">
                  View complete problem statements, technical specs, submit GitHub &amp; live deployments, and track your 100-mark evaluations. Completing each task unlocks the next milestone automatically.
                </p>
              </div>
              <Button asChild className="shrink-0 gap-1.5">
                <Link to="/dashboard/software-tasks">Open Software Live Tasks</Link>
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
              {sessions.map((s) => {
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
              })}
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

        {/* Project-Based Learning */}
        <TabsContent value="hr-projects" className="space-y-4">
          {hrAssignedProjects.length === 0 ? (
            <Card><CardContent className="py-10 text-center text-muted-foreground">No Task 4 projects have been assigned to your Software Intern ID, email, or mobile number.</CardContent></Card>
          ) : hrAssignedProjects.map((project) => (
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
          ))}
        </TabsContent>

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
                <Label>Architecture & Feature Description *</Label>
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

        {/* HR Assigned Projects */}
        <TabsContent value="hr-assigned-projects">
          <HrAssignedProjectsPanel
            userId={user?.id || ""}
            internCode={internship?.intern_code ?? null}
          />
        </TabsContent>

        {/* Documents */}
        <TabsContent value="documents">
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
        </TabsContent>
      </Tabs>
    </div>
  );
};

export default SoftwareInternDashboard;
