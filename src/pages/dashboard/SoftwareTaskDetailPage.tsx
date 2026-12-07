import { useCallback, useEffect, useState } from "react";
import { Link, Navigate, useParams } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import {
  AlertTriangle,
  ArrowLeft,
  Award,
  BookOpen,
  Calendar,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  Code2,
  ExternalLink,
  FileText,
  Layers,
  Loader2,
  Lock,
  Target,
} from "lucide-react";
import { fetchUserInternshipByProgram, fetchUserInternships } from "@/lib/internshipDb";
import { SOFTWARE_WORKSPACE_UPDATED_EVENT } from "@/lib/softwareChatbotGuide";
import {
  DEV_PREVIEW_SOFTWARE_TASKS,
  fetchCandidateSoftwareTasksWorkspace,
  resolveSoftwareTaskStates,
  SOFTWARE_EVALUATION_RUBRIC,
} from "@/lib/softwareTasksDb";
import { SoftwareTaskSubmissionForm } from "@/components/internship/SoftwareTaskSubmissionForm";
import { SoftwareAssessmentStageViewer } from "@/components/internship/SoftwareAssessmentStageViewer";
import type {
  InternshipRecord,
  SoftwareTask,
  SoftwareTaskAssignment,
  SoftwareTaskEvaluation,
  SoftwareTaskSubmission,
} from "@/types/internship";

const SoftwareTaskDetailPage = () => {
  const { taskNumber } = useParams<{ taskNumber: string }>();
  const { user, isAdmin } = useAuth();
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [internship, setInternship] = useState<InternshipRecord | null>(null);
  const [hrOnlyRedirect, setHrOnlyRedirect] = useState(false);
  const [tasks, setTasks] = useState<SoftwareTask[]>([]);
  const [assignments, setAssignments] = useState<SoftwareTaskAssignment[]>([]);
  const [submissions, setSubmissions] = useState<SoftwareTaskSubmission[]>([]);
  const [evaluations, setEvaluations] = useState<SoftwareTaskEvaluation[]>([]);

  const numericTaskNum = Number(taskNumber);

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
      setLoadError(err instanceof Error ? err.message : "Could not load task details.");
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
      <Card className="max-w-xl mx-auto shadow-card">
        <CardContent className="py-12 text-center space-y-4">
          <Lock className="h-12 w-12 mx-auto text-muted-foreground" />
          <h2 className="font-heading text-xl font-bold">Software Internship Required</h2>
          <p className="text-sm text-muted-foreground">
            Enroll and activate your Software Engineering Internship to view task specifications and submit projects.
          </p>
          <Button asChild>
            <Link to="/internships/enroll?program=software">Enroll Software Internship</Link>
          </Button>
        </CardContent>
      </Card>
    );
  }

  if (loadError && !import.meta.env.DEV) {
    return (
      <div className="space-y-4">
        <Button asChild variant="outline" size="sm" className="gap-1.5">
          <Link to="/dashboard/software-tasks">
            <ArrowLeft className="h-4 w-4" /> Back to Software Live Tasks
          </Link>
        </Button>
        <Alert variant="destructive">
          <AlertTriangle className="h-4 w-4" />
          <AlertTitle>Error loading task details</AlertTitle>
          <AlertDescription className="text-xs">{loadError}</AlertDescription>
        </Alert>
      </div>
    );
  }

  const activeTasks = tasks.length > 0 ? tasks : isDevPreviewMode ? DEV_PREVIEW_SOFTWARE_TASKS : [];
  const { items } = resolveSoftwareTaskStates(activeTasks, assignments, submissions, evaluations, {
    unlockAllForTesting: false,
  });
  const current = items.find((i) => i.task.task_number === numericTaskNum) ?? null;

  if (!current) {
    return (
      <div className="space-y-4 max-w-xl mx-auto">
        <Card className="shadow-card">
          <CardContent className="py-12 text-center space-y-4">
            <h2 className="font-heading text-xl font-bold">Task Not Found</h2>
            <p className="text-sm text-muted-foreground">
              The requested software task could not be found.
            </p>
            <Button asChild>
              <Link to="/dashboard/software-tasks">Return to Software Live Tasks</Link>
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  const { task, assignment, submission, evaluation, isUnlocked, isCompleted, effectiveStatus } = current;

  if (!isUnlocked) {
    return (
      <div className="max-w-xl mx-auto space-y-4">
        <Button asChild variant="outline" size="sm" className="gap-1.5">
          <Link to="/dashboard/software-tasks">
            <ArrowLeft className="h-4 w-4" /> Back to Software Live Tasks
          </Link>
        </Button>
        <Card className="shadow-card border-dashed bg-muted/20">
          <CardContent className="py-12 text-center space-y-4">
            <Lock className="h-12 w-12 mx-auto text-muted-foreground" />
            <h2 className="font-heading text-xl font-bold">
              TASK 0{task.task_number} is Currently Locked
            </h2>
            <p className="text-sm text-muted-foreground">
              Complete and receive Admin approval on TASK 0{task.task_number - 1} to unlock the full problem statement, requirements, and submission form for this milestone.
            </p>
            <Button asChild>
              <Link to="/dashboard/software-tasks">View Open Tasks</Link>
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Button asChild variant="outline" size="sm" className="gap-1.5">
          <Link to="/dashboard/software-tasks">
            <ArrowLeft className="h-4 w-4" /> Back to Software Live Tasks
          </Link>
        </Button>
        <div className="flex items-center gap-2">
          <Badge variant="outline" className="font-mono">
            Intern ID: {internship?.intern_code || "TEST-PREVIEW"}
          </Badge>
          <Badge className={isCompleted ? "bg-healthcare text-white capitalize" : "capitalize"} variant={isCompleted ? "default" : "secondary"}>
            {effectiveStatus.replace("_", " ")}
          </Badge>
        </div>
      </div>

      {/* Hero Header */}
      <div className="rounded-2xl gradient-hero text-primary-foreground p-6 md:p-8 shadow-card space-y-3">
        <div className="flex flex-wrap items-center gap-2">
          <Badge className="bg-white/20 text-white border-white/30 font-mono">
            TASK 0{task.task_number}
          </Badge>
          <Badge className="bg-white/20 text-white border-white/30">
            Difficulty: {task.difficulty}
          </Badge>
          {task.assessment_payload?.stage_label && (
            <Badge className="bg-white/20 text-white border-white/30">
              {task.assessment_payload.stage_label}
            </Badge>
          )}
          <Badge className="bg-white/20 text-white border-white/30 gap-1">
            <Calendar className="h-3 w-3" />
            Deadline: {assignment?.deadline ? new Date(assignment.deadline).toLocaleDateString("en-IN") : `${task.default_duration_days} Days`}
          </Badge>
          <Badge className="bg-white/20 text-white border-white/30 gap-1">
            <Clock className="h-3 w-3" />{" "}
            {task.task_number === 5 ? "3–5 Days Scope" : task.task_number === 6 ? "7–10 Days Scope" : `${task.default_duration_days} Days Recommended`}
          </Badge>
        </div>
        <h1 className="font-heading text-2xl md:text-3xl font-bold">{task.title}</h1>
        {task.introduction && (
          <p className="text-xs sm:text-sm text-white/95 bg-white/10 rounded-xl p-3 border border-white/15 max-w-4xl leading-relaxed">
            {task.introduction}
          </p>
        )}
        <p className="text-sm text-primary-foreground/85 max-w-3xl">{task.description}</p>
        {task.deadline_note && (
          <p className="text-xs text-white/80 font-medium">
            Schedule &amp; Deadline Policy: {task.deadline_note}
          </p>
        )}
        <p className="text-xs text-primary-foreground/90">
          Deliver high quality &amp; pass evaluation to unlock the next milestone toward your{" "}
          <span className="inline-flex items-center rounded-full bg-gradient-to-r from-accent via-amber-500 to-accent animate-shimmer-badge px-2.5 py-0.5 font-heading font-bold text-white uppercase mx-1">
            Stipend
          </span>{" "}
          reward!
        </p>
        <div className="flex flex-wrap gap-1.5 pt-1">
          {task.technologies.map((tech) => (
            <Badge key={tech} className="bg-white/15 text-white border-white/20 text-xs">
              {tech}
            </Badge>
          ))}
        </div>
      </div>

      {/* Published Evaluation Panel (strictly displayed ONLY when published by Admin) */}
      {evaluation?.is_published && (
        <Card className="shadow-card border-2 border-healthcare/40 bg-healthcare/5">
          <CardHeader>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <CardTitle className="flex items-center gap-2 text-lg text-healthcare">
                <Award className="h-5 w-5" /> Published Evaluation Results
              </CardTitle>
              <div className="flex items-center gap-2">
                <Badge className="bg-healthcare text-white text-sm px-3 py-1">
                  Total Marks: {evaluation.total_marks} / 100
                </Badge>
                <Badge variant={evaluation.decision === "approved" ? "default" : "destructive"} className="capitalize">
                  {evaluation.decision.replace("_", " ")}
                </Badge>
              </div>
            </div>
            <CardDescription className="text-xs">
              Evaluated on {new Date(evaluation.evaluated_at).toLocaleString("en-IN")}
              {evaluation.published_at ? ` · Published ${new Date(evaluation.published_at).toLocaleString("en-IN")}` : ""}
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
              {SOFTWARE_EVALUATION_RUBRIC.map((criterion) => (
                <div key={criterion.key} className="rounded-xl border bg-card p-3 text-center">
                  <p className="text-[11px] text-muted-foreground">{criterion.label}</p>
                  <p className="text-lg font-bold text-primary mt-1">
                    {evaluation[criterion.key]} <span className="text-xs font-normal text-muted-foreground">/ {criterion.maxMarks}</span>
                  </p>
                </div>
              ))}
            </div>
            {evaluation.technical_feedback && (
              <div className="rounded-xl border bg-card p-4 text-sm">
                <p className="font-semibold text-xs uppercase tracking-wider text-muted-foreground mb-1">
                  Admin Technical Feedback
                </p>
                <p className="whitespace-pre-line">{evaluation.technical_feedback}</p>
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {/* Problem Statement & Objectives */}
      <div className="grid lg:grid-cols-2 gap-6">
        <Card className="shadow-card">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <FileText className="h-4 w-4 text-primary" /> Problem Statement
            </CardTitle>
          </CardHeader>
          <CardContent className="text-sm text-muted-foreground leading-relaxed">
            {task.problem_statement}
          </CardContent>
        </Card>

        <Card className="shadow-card">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <Target className="h-4 w-4 text-primary" /> Task Objectives
            </CardTitle>
          </CardHeader>
          <CardContent>
            <ul className="space-y-2 text-sm">
              {task.objectives.map((obj, idx) => (
                <li key={idx} className="flex items-start gap-2">
                  <CheckCircle2 className="h-4 w-4 text-healthcare shrink-0 mt-0.5" />
                  <span>{obj}</span>
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>
      </div>

      {/* Functional & Technical Requirements */}
      <div className="grid lg:grid-cols-2 gap-6">
        <Card className="shadow-card">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <Layers className="h-4 w-4 text-primary" /> Functional Requirements
            </CardTitle>
          </CardHeader>
          <CardContent>
            <ul className="space-y-2 text-sm list-disc list-inside text-muted-foreground">
              {task.functional_requirements.map((req, idx) => (
                <li key={idx}>{req}</li>
              ))}
            </ul>
          </CardContent>
        </Card>

        <Card className="shadow-card">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <Code2 className="h-4 w-4 text-primary" /> Technical Requirements
            </CardTitle>
          </CardHeader>
          <CardContent>
            <ul className="space-y-2 text-sm list-disc list-inside text-muted-foreground">
              {task.technical_requirements.map((req, idx) => (
                <li key={idx}>{req}</li>
              ))}
            </ul>
          </CardContent>
        </Card>
      </div>

      {/* Instructions, Expected Output & Deliverables */}
      <div className="grid lg:grid-cols-2 gap-6">
        <Card className="shadow-card">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <BookOpen className="h-4 w-4 text-primary" /> Step-by-Step Instructions
            </CardTitle>
          </CardHeader>
          <CardContent>
            <ol className="space-y-2.5 text-sm">
              {task.instructions.map((step, idx) => (
                <li key={idx} className="flex items-start gap-2.5">
                  <span className="h-5 w-5 rounded-full bg-primary/10 text-primary text-xs font-bold flex items-center justify-center shrink-0 mt-0.5">
                    {idx + 1}
                  </span>
                  <span>{step}</span>
                </li>
              ))}
            </ol>
          </CardContent>
        </Card>

        <Card className="shadow-card">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <ClipboardCheck className="h-4 w-4 text-primary" /> Expected Output &amp; Submission Guidelines
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4 text-sm">
            <div className="rounded-lg border bg-muted/30 p-3">
              <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-1">
                Expected Output
              </p>
              <p>{task.expected_output}</p>
            </div>
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-1.5">
                Expected Deliverables
              </p>
              <ul className="space-y-1.5 text-muted-foreground list-disc list-inside mb-3">
                {task.expected_deliverables.map((d, idx) => (
                  <li key={idx}>{d}</li>
                ))}
              </ul>
              <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-1.5">
                Submission Guidelines
              </p>
              <ul className="space-y-1.5 text-muted-foreground list-disc list-inside">
                {task.submission_guidelines.map((g, idx) => (
                  <li key={idx}>{g}</li>
                ))}
              </ul>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Stage-Specific Interactive Technical Challenges, Broken Code, SQL/API, Code Review & Guidelines */}
      <SoftwareAssessmentStageViewer task={task} />

      {/* Evaluation Criteria Rubric (100 Marks) */}
      <Card className="shadow-card">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <Award className="h-4 w-4 text-primary" /> Evaluation Criteria (Total: 100 Marks)
          </CardTitle>
          <CardDescription className="text-xs">
            Marks and technical feedback are published to your dashboard after Admin review.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Criterion</TableHead>
                <TableHead>Focus Area</TableHead>
                <TableHead className="text-right">Max Marks</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {(task.rubric_breakdown && task.rubric_breakdown.length > 0
                ? task.rubric_breakdown
                : SOFTWARE_EVALUATION_RUBRIC.map((r) => ({
                    criterion: r.label,
                    focus: r.description,
                    max_marks: r.maxMarks,
                  }))
              ).map((row) => (
                <TableRow key={row.criterion}>
                  <TableCell className="font-medium text-sm">{row.criterion}</TableCell>
                  <TableCell className="text-xs text-muted-foreground">{row.focus}</TableCell>
                  <TableCell className="text-right font-semibold">{row.max_marks}</TableCell>
                </TableRow>
              ))}
              <TableRow className="bg-muted/30 font-semibold">
                <TableCell colSpan={2}>Total Possible Score</TableCell>
                <TableCell className="text-right">100 Marks</TableCell>
              </TableRow>
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      {/* Submission Section */}
      <Card className="shadow-card border-2 border-primary/25">
        <CardHeader>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <CardTitle className="text-lg">Project Submission</CardTitle>
              <CardDescription className="text-xs">
                Submit your GitHub repository, live deployment, technical documentation, and optional supporting files.
              </CardDescription>
            </div>
            {submission && (
              <div className="flex flex-wrap gap-2">
                <Button asChild variant="outline" size="sm" className="gap-1.5">
                  <a href={submission.github_repo_url} target="_blank" rel="noopener noreferrer">
                    GitHub <ExternalLink className="h-3 w-3" />
                  </a>
                </Button>
                {submission.live_deployment_url && (
                  <Button asChild variant="outline" size="sm" className="gap-1.5">
                    <a href={submission.live_deployment_url} target="_blank" rel="noopener noreferrer">
                      Live Demo <ExternalLink className="h-3 w-3" />
                    </a>
                  </Button>
                )}
              </div>
            )}
          </div>
        </CardHeader>
        <CardContent>
          {internship && assignment && user ? (
            <SoftwareTaskSubmissionForm
              userId={user.id}
              internshipId={internship.id}
              task={task}
              assignment={assignment}
              existingSubmission={submission}
              onSubmitted={loadWorkspace}
            />
          ) : (
            <p className="text-sm text-muted-foreground">
              {isDevPreviewMode
                ? "Local Test Preview Mode: Apply the Software Tasks SQL migration and enroll/activate a Software Internship to submit live records to Supabase."
                : "Assignment record is initializing — please refresh to submit."}
            </p>
          )}
        </CardContent>
      </Card>
    </div>
  );
};

export default SoftwareTaskDetailPage;
