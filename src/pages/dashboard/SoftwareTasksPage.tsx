import { useCallback, useEffect, useState } from "react";
import { Link, Navigate } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  AlertTriangle,
  Award,
  Briefcase,
  Calendar,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  Code2,
  Eye,
  Flame,
  Loader2,
  Lock,
  Send,
  Sparkles,
  Unlock,
} from "lucide-react";
import { fetchUserInternshipByProgram, fetchUserInternships } from "@/lib/internshipDb";
import { SOFTWARE_WORKSPACE_UPDATED_EVENT } from "@/lib/softwareChatbotGuide";
import {
  DEV_PREVIEW_SOFTWARE_TASKS,
  fetchCandidateSoftwareTasksWorkspace,
  resolveSoftwareTaskStates,
} from "@/lib/softwareTasksDb";
import { SoftwareTaskSubmissionForm } from "@/components/internship/SoftwareTaskSubmissionForm";
import { HrAssignedProjectsPanel } from "@/components/internship/HrAssignedProjectsPanel";
import type {
  InternshipRecord,
  SoftwareTask,
  SoftwareTaskAssignment,
  SoftwareTaskEvaluation,
  SoftwareTaskSubmission,
} from "@/types/internship";

const difficultyBadgeClass = (difficulty: SoftwareTask["difficulty"]) => {
  switch (difficulty) {
    case "Beginner":
      return "bg-emerald-500/10 text-emerald-700 border-emerald-500/30";
    case "Intermediate":
      return "bg-blue-500/10 text-blue-700 border-blue-500/30";
    case "Advanced":
      return "bg-amber-500/10 text-amber-700 border-amber-500/30";
    case "Expert":
      return "bg-rose-500/10 text-rose-700 border-rose-500/30";
  }
};

const statusBadge = (status: SoftwareTaskAssignment["status"]) => {
  switch (status) {
    case "completed":
      return <Badge className="bg-healthcare text-white">Completed</Badge>;
    case "submitted":
      return <Badge className="bg-primary/15 text-primary border-primary/25">Submitted</Badge>;
    case "revision_requested":
      return <Badge className="bg-amber-100 text-amber-800 border-amber-300">Revision Requested</Badge>;
    case "in_progress":
    case "assigned":
      return <Badge variant="outline" className="border-primary/40 text-primary">Open · Active</Badge>;
    default:
      return (
        <Badge variant="secondary" className="gap-1">
          <Lock className="h-3 w-3" /> Locked
        </Badge>
      );
  }
};

const SoftwareTasksPage = () => {
  const { user, profile, isAdmin } = useAuth();
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [internship, setInternship] = useState<InternshipRecord | null>(null);
  const [hrOnlyRedirect, setHrOnlyRedirect] = useState(false);
  const [tasks, setTasks] = useState<SoftwareTask[]>([]);
  const [assignments, setAssignments] = useState<SoftwareTaskAssignment[]>([]);
  const [submissions, setSubmissions] = useState<SoftwareTaskSubmission[]>([]);
  const [evaluations, setEvaluations] = useState<SoftwareTaskEvaluation[]>([]);
  const [submitModalTaskNum, setSubmitModalTaskNum] = useState<number | null>(null);

  const loadWorkspace = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    setLoadError(null);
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
      if (intern) {
        const ws = await fetchCandidateSoftwareTasksWorkspace(user.id, intern.id);
        setTasks(ws.tasks);
        setAssignments(ws.assignments);
        setSubmissions(ws.submissions);
        setEvaluations(ws.evaluations);
      }
      window.dispatchEvent(new CustomEvent(SOFTWARE_WORKSPACE_UPDATED_EVENT));
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : "Could not load software tasks workspace.");
    } finally {
      setLoading(false);
    }
  }, [user, isAdmin]);

  useEffect(() => {
    void loadWorkspace();
  }, [loadWorkspace]);

  const isDevPreviewMode = import.meta.env.DEV && (!internship || tasks.length === 0);

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  if (hrOnlyRedirect) {
    return <Navigate to="/dashboard/hr-tasks" replace />;
  }

  if (!internship && !import.meta.env.DEV) {
    return (
      <div className="max-w-2xl mx-auto">
        <Card className="shadow-card">
          <CardContent className="py-12 text-center space-y-4">
            <Code2 className="h-14 w-14 mx-auto text-primary/60" />
            <h2 className="font-heading text-2xl font-bold">Software Live Tasks Locked</h2>
            <p className="text-muted-foreground text-sm max-w-md mx-auto">
              Register and activate your 6-Month Software Engineering Internship to unlock sequential tasks, code reviews, and rubric evaluations.
            </p>
            <Button asChild size="lg">
              <Link to="/internships/enroll?program=software">Enroll in Software Internship</Link>
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  const activeTasks = tasks.length > 0 ? tasks : isDevPreviewMode ? DEV_PREVIEW_SOFTWARE_TASKS : [];
  const { items, summary } = resolveSoftwareTaskStates(activeTasks, assignments, submissions, evaluations, {
    unlockAllForTesting: false,
  });
  const modalItem = items.find((i) => i.task.task_number === submitModalTaskNum) ?? null;

  return (
    <div className="space-y-6">
      {/* Top Header (Matches HR Live Tasks layout) */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-heading font-bold">
            Aadhyra Innovations – Six-Stage Technical Assessment
          </h2>
          <p className="text-muted-foreground text-sm mt-1">
            Stages 01–04 test core logic, debugging, API/SQL investigation &amp; code review; Stages 05–06 evaluate practical full-stack software development.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Badge className="bg-primary/10 text-primary border-primary/20 px-3 py-1.5 font-mono">
            Intern ID: {internship?.intern_code || "PREVIEW-MODE"}
          </Badge>
        </div>
      </div>

      {/* Motivational Hero Banner with Pop-Animated Stipend Highlight */}
      <div className="rounded-2xl gradient-hero text-primary-foreground p-6 md:p-7 shadow-card animate-milestone-reveal">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-5">
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <Badge className="bg-white/20 text-white border-white/30">
                {profile?.full_name || "Software Intern"} · 6-Month Track (180 Days)
              </Badge>
              {internship?.intern_code && (
                <Badge className="bg-white/15 text-white border-white/25 font-mono text-xs">
                  Intern ID: {internship.intern_code}
                </Badge>
              )}
              <span className="text-xs text-white/85">
                Start: <strong className="text-white">{internship?.start_date || new Date().toISOString().slice(0, 10)}</strong>
              </span>
            </div>

            <div className="text-sm md:text-base font-medium leading-relaxed">
              Finish all 6 assessment stages &amp; maintain top evaluation scores to unleash your{" "}
              <span className="inline-flex items-center rounded-full bg-gradient-to-r from-accent via-amber-500 to-accent animate-shimmer-badge px-3 py-0.5 font-heading font-extrabold text-white uppercase tracking-wide mx-1 shadow-sm">
                Stipend
              </span>{" "}
              opportunity (up to <strong>₹20,000</strong>) &amp; FTE conversion!
            </div>
          </div>

          <div className="bg-white/10 backdrop-blur rounded-xl p-4 border border-white/20 min-w-[225px]">
            <p className="text-xs uppercase tracking-wider text-white/75">Overall Progress</p>
            <p className="text-2xl font-bold mt-1">{summary.progressPercentage}% Complete</p>
            <Progress value={summary.progressPercentage} className="h-2 mt-2 bg-white/20" />
            <p className="text-[11px] text-white/80 mt-1.5">
              {summary.completedCount} / {summary.totalCount} milestones unleashed
            </p>
          </div>
        </div>
      </div>

      {/* Motivational Right-to-Left Moving Ribbon */}
      <div className="relative overflow-hidden rounded-xl border border-primary/25 bg-gradient-to-r from-primary/10 via-tech/10 to-accent/15 py-2.5 shadow-sm marquee-wrapper">
        <div className="pointer-events-none absolute inset-y-0 left-0 w-10 bg-gradient-to-r from-background to-transparent z-10" />
        <div className="pointer-events-none absolute inset-y-0 right-0 w-10 bg-gradient-to-l from-background to-transparent z-10" />
        <div className="animate-marquee-rtl items-center">
          {[0, 1].map((dupIdx) => (
            <div key={dupIdx} className="flex items-center gap-8 px-4 text-xs sm:text-sm font-medium whitespace-nowrap">
              <span className="inline-flex items-center gap-2 text-foreground">
                <Sparkles className="h-4 w-4 text-accent shrink-0" />
                Complete your tasks to unleash the{" "}
                <span className="inline-flex items-center rounded-full bg-gradient-to-r from-accent via-amber-500 to-accent animate-shimmer-badge px-2.5 py-0.5 text-[11px] font-heading font-extrabold uppercase tracking-wider text-white shadow-sm">
                  Stipend
                </span>
              </span>
              <span className="text-primary/40">✦</span>
              <span className="inline-flex items-center gap-1.5 text-primary font-semibold">
                <Flame className="h-4 w-4 text-accent shrink-0" />
                Up to ₹20,000 Performance-Based Stipend + FTE Conversion
              </span>
              <span className="text-primary/40">✦</span>
              <span className="inline-flex items-center gap-1.5 text-foreground">
                <Award className="h-4 w-4 text-healthcare shrink-0" />
                Stage 01 → 02 → 03 → 04 (Core Challenges) → Stage 05 → 06 (Projects)
              </span>
              <span className="text-primary/40">✦</span>
            </div>
          ))}
        </div>
      </div>

      {/* Candidate KPI Row */}
      <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
        <Card className="shadow-card">
          <CardContent className="p-4">
            <p className="text-xs text-muted-foreground">Assigned Tasks</p>
            <p className="text-2xl font-bold mt-1">{summary.totalCount}</p>
          </CardContent>
        </Card>
        <Card className="shadow-card">
          <CardContent className="p-4">
            <p className="text-xs text-muted-foreground">Completed</p>
            <p className="text-2xl font-bold text-healthcare mt-1">{summary.completedCount}</p>
          </CardContent>
        </Card>
        <Card className="shadow-card">
          <CardContent className="p-4">
            <p className="text-xs text-muted-foreground">Submitted</p>
            <p className="text-2xl font-bold text-primary mt-1">{summary.submittedCount}</p>
          </CardContent>
        </Card>
        <Card className="shadow-card">
          <CardContent className="p-4">
            <p className="text-xs text-muted-foreground">Pending</p>
            <p className="text-2xl font-bold text-amber-600 mt-1">{summary.pendingCount}</p>
          </CardContent>
        </Card>
        <Card className="shadow-card col-span-2 md:col-span-1">
          <CardContent className="p-4">
            <p className="text-xs text-muted-foreground">Evaluations</p>
            <p className="text-2xl font-bold mt-1">
              {summary.evaluatedPublishedCount} / {summary.totalCount} Published
            </p>
          </CardContent>
        </Card>
      </div>

      <Tabs defaultValue="live-tasks" className="space-y-6">
        <TabsList className="flex flex-wrap h-auto gap-1 bg-muted/60 p-1">
          <TabsTrigger value="live-tasks" className="gap-1.5">
            <Code2 className="h-4 w-4" />
            Software Live Tasks ({items.length})
          </TabsTrigger>
          <TabsTrigger value="hr-projects" className="gap-1.5">
            <Briefcase className="h-4 w-4" />
            HR Assigned Projects
          </TabsTrigger>
        </TabsList>

        <TabsContent value="live-tasks" className="space-y-6">
          {/* Sequential Milestone Strip (Strictly Non-Disclosing for Locked Tasks — matches HR Live Tasks) */}
          <Card className="shadow-card">
        <CardContent className="pt-6 space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-sm font-medium flex items-center gap-1.5">
              <ClipboardCheck className="h-4 w-4 text-primary" /> Milestone Progression
            </span>
            <span className="text-sm text-muted-foreground">{summary.completedCount} / {summary.totalCount} tasks completed</span>
          </div>
          <Progress value={summary.progressPercentage} className="h-2.5" />
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2 pt-1 text-xs">
            {items.map(({ task, isUnlocked, isCompleted, effectiveStatus }) => (
              <div
                key={task.id}
                className={`p-2.5 rounded-lg border flex items-center gap-2 transition-all ${
                  !isUnlocked
                    ? "bg-muted text-muted-foreground"
                    : isCompleted
                    ? "bg-healthcare/10 border-healthcare/30 text-healthcare"
                    : "bg-primary/5 border-primary/30 text-primary"
                }`}
              >
                {!isUnlocked ? (
                  <Lock className="h-4 w-4 shrink-0" />
                ) : isCompleted ? (
                  <CheckCircle2 className="h-4 w-4 shrink-0" />
                ) : (
                  <Unlock className="h-4 w-4 shrink-0" />
                )}
                <span className="font-medium truncate">
                  {!isUnlocked
                    ? `Task 0${task.task_number}: Locked`
                    : `Task 0${task.task_number}: ${effectiveStatus.replace("_", " ")}`}
                </span>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      {loadError && !import.meta.env.DEV && (
        <Alert variant="destructive">
          <AlertTriangle className="h-4 w-4" />
          <AlertTitle>Unable to load tasks from database</AlertTitle>
          <AlertDescription className="text-xs">{loadError}</AlertDescription>
        </Alert>
      )}

      {/* Four Sequential Stacked Cards — Locked Tasks Stay Confidential Until Unleashed */}
      {items.length === 0 ? (
        <Card className="shadow-card">
          <CardContent className="py-12 text-center text-muted-foreground text-sm">
            No Software tasks configured yet. Apply the Software Tasks migration in Supabase SQL Editor.
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-6">
          {items.map(({ task, assignment, submission, evaluation, isUnlocked, isCompleted, effectiveStatus }) =>
            !isUnlocked ? (
              /* Strictly Confidential Locked Card (Matches HR Task 2 / Task 3 Mystery Milestone Cards) */
              <Card
                key={task.id}
                className="shadow-card bg-muted/20 border-dashed opacity-90 transition-all hover:opacity-100"
              >
                <CardHeader>
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <div className="h-10 w-10 rounded-full bg-muted text-muted-foreground flex items-center justify-center font-bold shrink-0">
                        <Lock className="h-5 w-5" />
                      </div>
                      <div>
                        <CardTitle className="text-lg">
                          TASK 0{task.task_number} — Mystery Milestone (Locked)
                        </CardTitle>
                        <CardDescription>
                          This engineering task is confidential and hidden until TASK 0{task.task_number - 1} is approved.
                        </CardDescription>
                      </div>
                    </div>
                    <Badge variant="secondary" className="gap-1">
                      <Lock className="h-3 w-3" /> Locked
                    </Badge>
                  </div>
                </CardHeader>
                <CardContent>
                  <div className="text-center py-8 px-4 rounded-xl border border-dashed bg-card/70 space-y-2.5">
                    <Sparkles className="h-8 w-8 text-primary mx-auto opacity-85 animate-pulse" />
                    <h4 className="font-semibold text-base">
                      Complete &amp; Unleash TASK 0{task.task_number - 1} to Reveal TASK 0{task.task_number}
                    </h4>
                    <p className="text-sm text-muted-foreground max-w-lg mx-auto">
                      Submit your solution for TASK 0{task.task_number - 1}. Once Admin evaluates and approves it, this mystery milestone unlocks automatically and moves you closer to your{" "}
                      <span className="inline-flex items-center rounded-full bg-gradient-to-r from-accent via-amber-500 to-accent animate-shimmer-badge text-white font-bold px-2.5 py-0.5 text-xs shadow-sm">
                        Stipend
                      </span>{" "}
                      reward!
                    </p>
                  </div>
                </CardContent>
              </Card>
            ) : (
              /* Unlocked / Completed Active Task Card */
              <Card
                key={task.id}
                className={`shadow-card animate-milestone-reveal ${
                  !isCompleted ? "border-2 border-primary" : "border-healthcare/40"
                }`}
              >
                <CardHeader>
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="flex items-start gap-3">
                      <div
                        className={`h-10 w-10 rounded-full flex items-center justify-center font-bold shrink-0 ${
                          isCompleted ? "bg-healthcare text-white" : "bg-primary text-primary-foreground"
                        }`}
                      >
                        {isCompleted ? <CheckCircle2 className="h-5 w-5" /> : task.task_number}
                      </div>
                      <div>
                        <CardTitle className="text-lg">{task.title}</CardTitle>
                        <div className="flex flex-wrap gap-2 mt-1.5">
                          <Badge variant="outline" className={`text-xs ${difficultyBadgeClass(task.difficulty)}`}>
                            Difficulty: {task.difficulty}
                          </Badge>
                          {task.assessment_payload?.stage_label && (
                            <Badge variant="outline" className="text-xs border-primary/25 text-primary bg-primary/5">
                              {task.assessment_payload.stage_label}
                            </Badge>
                          )}
                          <Badge variant="outline" className="text-xs gap-1">
                            <Clock className="h-3 w-3" /> {task.task_number === 5 ? "3–5 Days" : task.task_number === 6 ? "7–10 Days" : `${task.default_duration_days} Days`}
                          </Badge>
                          <Badge variant="secondary" className="text-xs gap-1">
                            <Calendar className="h-3 w-3" />
                            Deadline:{" "}
                            {assignment?.deadline
                              ? new Date(assignment.deadline).toLocaleDateString("en-IN")
                              : `${task.default_duration_days} Days`}
                          </Badge>
                        </div>
                      </div>
                    </div>
                    {statusBadge(effectiveStatus)}
                  </div>
                </CardHeader>

                <CardContent className="space-y-5">
                  <div className="bg-muted/40 rounded-lg p-4 border text-sm space-y-3">
                    <p className="text-muted-foreground leading-relaxed">{task.description}</p>

                    <div>
                      <p className="text-xs font-semibold mb-1.5">Technologies Required:</p>
                      <div className="flex flex-wrap gap-1.5">
                        {task.technologies.map((tech) => (
                          <Badge key={tech} variant="secondary" className="text-[11px]">
                            {tech}
                          </Badge>
                        ))}
                      </div>
                    </div>

                    <div className="grid md:grid-cols-2 gap-4 pt-1 text-xs">
                      <div>
                        <p className="font-semibold mb-1.5">Execution Steps:</p>
                        <ol className="space-y-1.5">
                          {task.instructions.map((step, idx) => (
                            <li key={idx} className="flex items-start gap-2">
                              <span className="h-4 w-4 rounded-full bg-primary/10 text-primary flex items-center justify-center text-[10px] font-bold shrink-0 mt-0.5">
                                {idx + 1}
                              </span>
                              <span>{step}</span>
                            </li>
                          ))}
                        </ol>
                      </div>

                      <div>
                        <p className="font-semibold mb-1.5">Expected Deliverables:</p>
                        <ul className="space-y-1.5 text-muted-foreground list-disc list-inside">
                          {task.expected_deliverables.map((del, idx) => (
                            <li key={idx}>{del}</li>
                          ))}
                        </ul>
                      </div>
                    </div>
                  </div>

                  {/* Submission Status & Published Marks Bar */}
                  <div className="rounded-xl border p-4 bg-card flex flex-wrap items-center justify-between gap-3 text-xs">
                    <div className="space-y-1">
                      <p>
                        Submission Status:{" "}
                        <strong className="text-foreground capitalize">
                          {submission ? submission.status.replace("_", " ") : "Ready for Submission"}
                        </strong>
                        {submission?.submitted_at && (
                          <span className="text-muted-foreground ml-2">
                            ({new Date(submission.submitted_at).toLocaleString("en-IN")})
                          </span>
                        )}
                      </p>
                      {evaluation?.is_published ? (
                        <p className="text-healthcare font-semibold flex items-center gap-1.5">
                          <Award className="h-4 w-4" />
                          Published Evaluation Score: {evaluation.total_marks} / 100
                        </p>
                      ) : (
                        <p className="text-muted-foreground">
                          Evaluated out of 100 marks (Functionality 25 · Code Quality 20 · UI/UX 15 · Problem Solving 15 · DB/API 15 · Docs 10)
                        </p>
                      )}
                    </div>

                    <div className="flex flex-wrap gap-2">
                      <Button asChild variant="outline" size="sm" className="gap-1.5">
                        <Link to={`/dashboard/software-tasks/${task.task_number}`}>
                          <Eye className="h-4 w-4" /> View Task Details
                        </Link>
                      </Button>
                      {!isCompleted && assignment && (
                        <Button
                          size="sm"
                          className="gap-1.5"
                          onClick={() => setSubmitModalTaskNum(task.task_number)}
                        >
                          <Send className="h-4 w-4" /> {submission ? "Update Submission" : "Submit Task"}
                        </Button>
                      )}
                    </div>
                  </div>
                </CardContent>
              </Card>
            ),
          )}
        </div>
      )}
        </TabsContent>

        <TabsContent value="hr-projects" className="space-y-6">
          <HrAssignedProjectsPanel
            userId={user?.id || ""}
            internCode={internship?.intern_code ?? null}
          />
        </TabsContent>
      </Tabs>

      {/* Quick Submit Modal */}
      <Dialog
        open={Boolean(modalItem)}
        onOpenChange={(open) => {
          if (!open) setSubmitModalTaskNum(null);
        }}
      >
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          {internship && modalItem && modalItem.assignment && user && (
            <>
              <DialogHeader>
                <DialogTitle>{modalItem.task.title}</DialogTitle>
                <DialogDescription>
                  Submit your GitHub repository, live deployment, documentation URL, and supporting files for evaluation.
                </DialogDescription>
              </DialogHeader>
              <SoftwareTaskSubmissionForm
                userId={user.id}
                internshipId={internship.id}
                task={modalItem.task}
                assignment={modalItem.assignment}
                existingSubmission={modalItem.submission}
                onSubmitted={async () => {
                  setSubmitModalTaskNum(null);
                  await loadWorkspace();
                }}
              />
            </>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default SoftwareTasksPage;
