import { useCallback, useEffect, useState } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Progress } from "@/components/ui/progress";
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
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
  BookOpen,
  Calendar,
  CheckCircle2,
  ClipboardCheck,
  Code2,
  ExternalLink,
  Eye,
  FileText,
  Globe,
  HelpCircle,
  Loader2,
  Lock,
  Paperclip,
  Search,
  ShieldAlert,
  Terminal,
  Users,
} from "lucide-react";
import { toast } from "sonner";
import {
  adminAssignAndSaveDeadline,
  adminSaveSoftwareTaskEvaluation,
  computeTotalRubricMarks,
  createSupportingFileSignedUrl,
  fetchAdminSoftwareTaskMaterials,
  fetchAdminSoftwareTasksWorkspace,
  resolveSoftwareTaskStates,
  SOFTWARE_EVALUATION_RUBRIC,
  type AdminSoftwareWorkspaceRow,
  type RubricScoresInput,
} from "@/lib/softwareTasksDb";
import { ADMIN_ONLY_SOFTWARE_TASK_MATERIALS } from "@/lib/softwareTasksAdminMaterials";
import type {
  SoftwareTask,
  SoftwareTaskAdminMaterial,
  SoftwareTaskAssignment,
  SoftwareTaskEvaluation,
  SoftwareTaskEvaluationDecision,
  SoftwareTaskNumber,
  SoftwareTaskSubmission,
} from "@/types/internship";

const EMPTY_SCORES: RubricScoresInput = {
  functionality_score: 0,
  code_quality_score: 0,
  ui_ux_score: 0,
  problem_solving_score: 0,
  db_api_score: 0,
  documentation_score: 0,
};

const AdminSoftwareTasksPage = () => {
  const { user } = useAuth();
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [tasks, setTasks] = useState<SoftwareTask[]>([]);
  const [internRows, setInternRows] = useState<AdminSoftwareWorkspaceRow[]>([]);
  const [submissions, setSubmissions] = useState<SoftwareTaskSubmission[]>([]);
  const [evaluations, setEvaluations] = useState<SoftwareTaskEvaluation[]>([]);
  const [adminMaterials, setAdminMaterials] = useState<SoftwareTaskAdminMaterial[]>(ADMIN_ONLY_SOFTWARE_TASK_MATERIALS);
  const [selectedGuideStage, setSelectedGuideStage] = useState<SoftwareTaskNumber>(1);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [selectedInternId, setSelectedInternId] = useState<string>("");
  const [deadlineDrafts, setDeadlineDrafts] = useState<Record<string, { deadline: string; status: SoftwareTaskAssignment["status"] }>>({});
  const [savingDeadlineKey, setSavingDeadlineKey] = useState<string | null>(null);

  // Evaluation dialog state
  const [reviewSubmission, setReviewSubmission] = useState<SoftwareTaskSubmission | null>(null);
  const [scores, setScores] = useState<RubricScoresInput>(EMPTY_SCORES);
  const [decision, setDecision] = useState<SoftwareTaskEvaluationDecision>("approved");
  const [feedback, setFeedback] = useState("");
  const [isPublished, setIsPublished] = useState(true);
  const [savingEval, setSavingEval] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const [ws, dbMaterials] = await Promise.all([
        fetchAdminSoftwareTasksWorkspace(),
        fetchAdminSoftwareTaskMaterials().catch(() => [] as SoftwareTaskAdminMaterial[]),
      ]);
      setTasks(ws.tasks);
      setInternRows(ws.interns);
      setSubmissions(ws.submissions);
      setEvaluations(ws.evaluations);
      if (dbMaterials.length > 0) {
        const merged = ADMIN_ONLY_SOFTWARE_TASK_MATERIALS.map((localMat) => {
          const remote = dbMaterials.find((d) => d.task_number === localMat.task_number);
          if (!remote) return localMat;
          return {
            ...localMat,
            ...remote,
            model_answers: remote.model_answers?.length ? remote.model_answers : localMat.model_answers,
            reference_implementations: remote.reference_implementations?.length
              ? remote.reference_implementations
              : localMat.reference_implementations,
            hidden_test_cases: remote.hidden_test_cases?.length ? remote.hidden_test_cases : localMat.hidden_test_cases,
            scoring_guidelines: remote.scoring_guidelines?.length ? remote.scoring_guidelines : localMat.scoring_guidelines,
            interview_followup_questions: remote.interview_followup_questions?.length
              ? remote.interview_followup_questions
              : localMat.interview_followup_questions,
            plagiarism_red_flags: remote.plagiarism_red_flags?.length ? remote.plagiarism_red_flags : localMat.plagiarism_red_flags,
          };
        });
        setAdminMaterials(merged);
      }
      if (ws.interns[0] && !selectedInternId) {
        setSelectedInternId(ws.interns[0].internship.id);
      }
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : "Failed to load Software task workspace.");
    } finally {
      setLoading(false);
    }
  }, [selectedInternId]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const openEvaluationDialog = (sub: SoftwareTaskSubmission) => {
    const existing = evaluations.find((e) => e.submission_id === sub.id);
    setReviewSubmission(sub);
    if (existing) {
      setScores({
        functionality_score: existing.functionality_score,
        code_quality_score: existing.code_quality_score,
        ui_ux_score: existing.ui_ux_score,
        problem_solving_score: existing.problem_solving_score,
        db_api_score: existing.db_api_score,
        documentation_score: existing.documentation_score,
      });
      setDecision(existing.decision);
      setFeedback(existing.technical_feedback || "");
      setIsPublished(existing.is_published);
    } else {
      setScores(EMPTY_SCORES);
      setDecision("approved");
      setFeedback("");
      setIsPublished(true);
    }
  };

  const handleSaveEvaluation = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !reviewSubmission) return;
    setSavingEval(true);
    try {
      await adminSaveSoftwareTaskEvaluation({
        adminUserId: user.id,
        submission: reviewSubmission,
        scores,
        decision,
        technicalFeedback: feedback,
        isPublished,
      });
      toast.success(
        decision === "approved"
          ? `Task 0${reviewSubmission.task_number} evaluated & approved${isPublished ? " (published)" : ""}!`
          : `Revision requested for Task 0${reviewSubmission.task_number}.`,
      );
      setReviewSubmission(null);
      await loadData();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to save evaluation");
    } finally {
      setSavingEval(false);
    }
  };

  const handleSaveDeadline = async (internshipId: string, taskNumber: number, fallbackDate: string) => {
    const key = `${internshipId}:${taskNumber}`;
    const draft = deadlineDrafts[key];
    const deadlineVal = draft?.deadline || fallbackDate;
    if (!deadlineVal) {
      toast.error("Please select a valid deadline date.");
      return;
    }
    setSavingDeadlineKey(key);
    try {
      await adminAssignAndSaveDeadline({
        internshipId,
        taskNumber,
        deadline: deadlineVal,
        status: draft?.status,
        adminUserId: user?.id,
      });
      toast.success(`Task 0${taskNumber} assignment & deadline updated.`);
      await loadData();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not update task assignment");
    } finally {
      setSavingDeadlineKey(null);
    }
  };

  const handleDownloadSupportingFile = async (path: string) => {
    try {
      const url = await createSupportingFileSignedUrl(path);
      window.open(url, "_blank", "noopener,noreferrer");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not open supporting file");
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  const filteredInterns = internRows.filter(
    (row) =>
      row.internship.profile_name.toLowerCase().includes(search.toLowerCase()) ||
      (row.internship.intern_code || "").toLowerCase().includes(search.toLowerCase()),
  );

  const filteredSubmissions = submissions.filter((sub) => {
    if (statusFilter !== "all" && sub.status !== statusFilter) return false;
    if (!search.trim()) return true;
    const owner = internRows.find((r) => r.internship.id === sub.internship_id);
    const haystack = `${owner?.internship.profile_name || ""} ${owner?.internship.intern_code || ""} task ${sub.task_number}`.toLowerCase();
    return haystack.includes(search.toLowerCase());
  });

  const selectedInternRow = internRows.find((r) => r.internship.id === selectedInternId) ?? null;
  const totalRubricMarks = computeTotalRubricMarks(scores);
  const reviewOwner = reviewSubmission
    ? internRows.find((r) => r.internship.id === reviewSubmission.internship_id)?.internship
    : null;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-heading text-2xl font-bold flex items-center gap-2">
            <Code2 className="h-6 w-6 text-primary" /> Software Live Tasks &amp; 100-Mark Evaluation
          </h1>
          <p className="text-sm text-muted-foreground">
            Manage Software Intern task assignments, deadlines, GitHub submission reviews, 6-criterion scoring, and result publication
          </p>
        </div>
        <div className="relative w-full sm:w-72">
          <Search className="h-4 w-4 absolute left-3 top-3 text-muted-foreground" />
          <Input
            placeholder="Search intern name or ADH-SW ID..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-9"
          />
        </div>
      </div>

      {loadError && (
        <Alert variant="destructive">
          <AlertTriangle className="h-4 w-4" />
          <AlertTitle>Database query error</AlertTitle>
          <AlertDescription className="text-xs">{loadError}</AlertDescription>
        </Alert>
      )}

      {/* Top Summary Metrics */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <Card className="shadow-card">
          <CardContent className="p-4">
            <p className="text-xs text-muted-foreground">Registered Software Interns</p>
            <p className="text-2xl font-bold mt-1">{internRows.length}</p>
          </CardContent>
        </Card>
        <Card className="shadow-card">
          <CardContent className="p-4">
            <p className="text-xs text-muted-foreground">Total Submissions</p>
            <p className="text-2xl font-bold text-primary mt-1">{submissions.length}</p>
          </CardContent>
        </Card>
        <Card className="shadow-card">
          <CardContent className="p-4">
            <p className="text-xs text-muted-foreground">Awaiting Review</p>
            <p className="text-2xl font-bold text-amber-600 mt-1">
              {submissions.filter((s) => s.status === "submitted" || s.status === "under_review").length}
            </p>
          </CardContent>
        </Card>
        <Card className="shadow-card">
          <CardContent className="p-4">
            <p className="text-xs text-muted-foreground">Published Evaluations</p>
            <p className="text-2xl font-bold text-healthcare mt-1">
              {evaluations.filter((e) => e.is_published).length}
            </p>
          </CardContent>
        </Card>
      </div>

      <Tabs defaultValue="reviews" className="space-y-4">
        <TabsList className="flex flex-wrap h-auto gap-1">
          <TabsTrigger value="reviews">Submission Reviews ({submissions.length})</TabsTrigger>
          <TabsTrigger value="interns">Software Interns &amp; Progress ({internRows.length})</TabsTrigger>
          <TabsTrigger value="assign">Assign Tasks &amp; Deadlines</TabsTrigger>
          <TabsTrigger value="evaluator-guides" className="gap-1.5">
            <Lock className="h-3.5 w-3.5 text-amber-600" /> Evaluator Answer Key (Admin Only)
          </TabsTrigger>
        </TabsList>

        {/* Tab 1: Submission Reviews & Rubric Scoring */}
        <TabsContent value="reviews">
          <Card className="shadow-card">
            <CardHeader className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <CardTitle className="text-lg flex items-center gap-2">
                  <ClipboardCheck className="h-5 w-5 text-primary" /> Candidate Task Submissions
                </CardTitle>
                <CardDescription>
                  Open GitHub repositories, inspect supporting files, score out of 100 marks, and publish results
                </CardDescription>
              </div>
              <Select value={statusFilter} onValueChange={setStatusFilter}>
                <SelectTrigger className="w-48">
                  <SelectValue placeholder="Filter by status" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Statuses</SelectItem>
                  <SelectItem value="submitted">Submitted</SelectItem>
                  <SelectItem value="revision_requested">Revision Requested</SelectItem>
                  <SelectItem value="approved">Approved</SelectItem>
                </SelectContent>
              </Select>
            </CardHeader>
            <CardContent>
              {filteredSubmissions.length === 0 ? (
                <p className="text-center py-10 text-muted-foreground text-sm">
                  No task submissions match your current filter.
                </p>
              ) : (
                <div className="overflow-x-auto">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Intern</TableHead>
                        <TableHead>Task</TableHead>
                        <TableHead>Links</TableHead>
                        <TableHead>Submitted</TableHead>
                        <TableHead>Score / Publish</TableHead>
                        <TableHead>Status</TableHead>
                        <TableHead className="text-right">Action</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {filteredSubmissions.map((sub) => {
                        const row = internRows.find((r) => r.internship.id === sub.internship_id);
                        const ev = evaluations.find((e) => e.submission_id === sub.id);
                        return (
                          <TableRow key={sub.id}>
                            <TableCell>
                              <p className="font-medium text-sm">{row?.internship.profile_name || "Software Intern"}</p>
                              <p className="text-xs text-muted-foreground font-mono">{row?.internship.intern_code || "-"}</p>
                            </TableCell>
                            <TableCell>
                              <Badge variant="outline" className="font-mono text-xs">
                                TASK 0{sub.task_number}
                              </Badge>
                            </TableCell>
                            <TableCell className="space-x-2 whitespace-nowrap">
                              <Button asChild size="sm" variant="outline" className="h-7 px-2 text-xs gap-1">
                                <a href={sub.github_repo_url} target="_blank" rel="noopener noreferrer">
                                  GitHub <ExternalLink className="h-3 w-3" />
                                </a>
                              </Button>
                              {sub.live_deployment_url && (
                                <Button asChild size="sm" variant="outline" className="h-7 px-2 text-xs gap-1">
                                  <a href={sub.live_deployment_url} target="_blank" rel="noopener noreferrer">
                                    Live <Globe className="h-3 w-3" />
                                  </a>
                                </Button>
                              )}
                            </TableCell>
                            <TableCell className="text-xs text-muted-foreground whitespace-nowrap">
                              {new Date(sub.submitted_at).toLocaleString("en-IN")}
                            </TableCell>
                            <TableCell className="text-xs">
                              {ev ? (
                                <div className="space-y-0.5">
                                  <span className="font-semibold">{ev.total_marks} / 100</span>
                                  <div>
                                    <Badge variant={ev.is_published ? "default" : "secondary"} className="text-[10px]">
                                      {ev.is_published ? "Published" : "Draft (Hidden)"}
                                    </Badge>
                                  </div>
                                </div>
                              ) : (
                                <span className="text-muted-foreground">Not Graded</span>
                              )}
                            </TableCell>
                            <TableCell>
                              <Badge
                                className={
                                  sub.status === "approved"
                                    ? "bg-healthcare text-white capitalize"
                                    : sub.status === "revision_requested"
                                    ? "bg-amber-100 text-amber-800 capitalize"
                                    : "capitalize"
                                }
                                variant={sub.status === "submitted" ? "outline" : "secondary"}
                              >
                                {sub.status.replace("_", " ")}
                              </Badge>
                            </TableCell>
                            <TableCell className="text-right">
                              <Button size="sm" onClick={() => openEvaluationDialog(sub)} className="gap-1.5">
                                <Eye className="h-3.5 w-3.5" /> Review &amp; Grade
                              </Button>
                            </TableCell>
                          </TableRow>
                        );
                      })}
                    </TableBody>
                  </Table>
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* Tab 2: Registered Software Interns & Progress */}
        <TabsContent value="interns">
          <Card className="shadow-card">
            <CardHeader>
              <CardTitle className="text-lg flex items-center gap-2">
                <Users className="h-5 w-5 text-primary" /> Registered Software Interns
              </CardTitle>
              <CardDescription>Track individual progress across all 6 technical assessment stages</CardDescription>
            </CardHeader>
            <CardContent>
              {filteredInterns.length === 0 ? (
                <p className="text-center py-10 text-muted-foreground text-sm">No Software Interns found.</p>
              ) : (
                <div className="overflow-x-auto">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Intern Code</TableHead>
                        <TableHead>Candidate</TableHead>
                        <TableHead>Start Date</TableHead>
                        <TableHead>Completed</TableHead>
                        <TableHead>Submitted</TableHead>
                        <TableHead>Progress</TableHead>
                        <TableHead className="text-right">Manage</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {filteredInterns.map((row) => {
                        const resolved = resolveSoftwareTaskStates(
                          tasks,
                          row.assignments,
                          row.submissions,
                          row.evaluations,
                        );
                        return (
                          <TableRow key={row.internship.id}>
                            <TableCell className="font-mono text-xs">{row.internship.intern_code || "-"}</TableCell>
                            <TableCell>
                              <p className="font-medium text-sm">{row.internship.profile_name}</p>
                              <p className="text-xs text-muted-foreground">{row.internship.batch_name || "Batch-2026-A"}</p>
                            </TableCell>
                            <TableCell className="text-xs">{row.internship.start_date || "-"}</TableCell>
                            <TableCell className="text-sm font-medium">
                              {resolved.summary.completedCount} / {resolved.summary.totalCount}
                            </TableCell>
                            <TableCell className="text-sm">
                              {resolved.summary.submittedCount}
                            </TableCell>
                            <TableCell className="w-44">
                              <div className="space-y-1">
                                <Progress value={resolved.summary.progressPercentage} className="h-2" />
                                <p className="text-[11px] text-muted-foreground">{resolved.summary.progressPercentage}%</p>
                              </div>
                            </TableCell>
                            <TableCell className="text-right">
                              <Button
                                size="sm"
                                variant="outline"
                                onClick={() => setSelectedInternId(row.internship.id)}
                              >
                                Select for Deadlines
                              </Button>
                            </TableCell>
                          </TableRow>
                        );
                      })}
                    </TableBody>
                  </Table>
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* Tab 3: Assign Tasks & Deadlines */}
        <TabsContent value="assign">
          <Card className="shadow-card">
            <CardHeader>
              <CardTitle className="text-lg flex items-center gap-2">
                <Calendar className="h-5 w-5 text-primary" /> Assign Tasks &amp; Configure Deadlines
              </CardTitle>
              <CardDescription>
                Select an intern to view, assign/unlock, or update task submission deadlines
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-5">
              <div className="max-w-sm">
                <Label>Select Software Intern</Label>
                <Select value={selectedInternId} onValueChange={setSelectedInternId}>
                  <SelectTrigger className="mt-1">
                    <SelectValue placeholder="Choose a Software Intern" />
                  </SelectTrigger>
                  <SelectContent>
                    {internRows.map((row) => (
                      <SelectItem key={row.internship.id} value={row.internship.id}>
                        {row.internship.profile_name} ({row.internship.intern_code || "Pending"})
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              {!selectedInternRow ? (
                <p className="text-sm text-muted-foreground py-6 text-center">
                  Select a registered Software Intern to manage their tasks and deadlines.
                </p>
              ) : (
                <div className="space-y-3">
                  {tasks.map((task) => {
                    const assign = selectedInternRow.assignments.find((a) => a.task_number === task.task_number);
                    const key = `${selectedInternRow.internship.id}:${task.task_number}`;
                    const defaultDate = assign?.deadline ? assign.deadline.slice(0, 10) : new Date().toISOString().slice(0, 10);
                    const draft = deadlineDrafts[key] || {
                      deadline: defaultDate,
                      status: assign?.status || (task.task_number === 1 ? "assigned" : "locked"),
                    };

                    return (
                      <div key={task.id} className="rounded-xl border p-4 grid md:grid-cols-12 gap-3 items-end">
                        <div className="md:col-span-5">
                          <div className="flex items-center gap-2 mb-1">
                            <Badge variant="outline" className="font-mono text-xs">
                              TASK 0{task.task_number}
                            </Badge>
                            <Badge variant="secondary" className="text-xs">
                              {task.difficulty}
                            </Badge>
                          </div>
                          <p className="font-semibold text-sm">{task.title}</p>
                        </div>

                        <div className="md:col-span-3">
                          <Label className="text-xs">Deadline</Label>
                          <Input
                            type="date"
                            value={draft.deadline}
                            onChange={(e) =>
                              setDeadlineDrafts((prev) => ({
                                ...prev,
                                [key]: { ...draft, deadline: e.target.value },
                              }))
                            }
                            className="mt-1 h-9 text-xs"
                          />
                        </div>

                        <div className="md:col-span-2">
                          <Label className="text-xs">Task Status</Label>
                          <Select
                            value={draft.status}
                            onValueChange={(v) =>
                              setDeadlineDrafts((prev) => ({
                                ...prev,
                                [key]: { ...draft, status: v as SoftwareTaskAssignment["status"] },
                              }))
                            }
                          >
                            <SelectTrigger className="mt-1 h-9 text-xs">
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                              <SelectItem value="locked">Locked</SelectItem>
                              <SelectItem value="assigned">Assigned (Open)</SelectItem>
                              <SelectItem value="in_progress">In Progress</SelectItem>
                              <SelectItem value="submitted">Submitted</SelectItem>
                              <SelectItem value="revision_requested">Revision Requested</SelectItem>
                              <SelectItem value="completed">Completed</SelectItem>
                            </SelectContent>
                          </Select>
                        </div>

                        <div className="md:col-span-2">
                          <Button
                            size="sm"
                            className="w-full"
                            disabled={savingDeadlineKey === key}
                            onClick={() => handleSaveDeadline(selectedInternRow.internship.id, task.task_number, defaultDate)}
                          >
                            {savingDeadlineKey === key ? "Saving..." : assign ? "Update" : "Assign"}
                          </Button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* Tab 4: Strictly Admin-Only Model Answers, Hidden Test Cases & Red Flags */}
        <TabsContent value="evaluator-guides" className="space-y-4">
          <Alert className="border-amber-400/60 bg-amber-50/70 dark:bg-amber-950/20">
            <ShieldAlert className="h-4 w-4 text-amber-700" />
            <AlertTitle>Admin-Only Evaluator Material (Never Visible to Candidates)</AlertTitle>
            <AlertDescription className="text-xs">
              Contains model answers, reference code, hidden test cases, scoring notes, interview viva questions, and plagiarism red flags. Protected by RLS (`public.is_admin()`) and lazy-loaded only inside the Admin portal.
            </AlertDescription>
          </Alert>

          <div className="flex flex-wrap gap-2">
            {adminMaterials.map((mat) => (
              <Button
                key={mat.task_number}
                size="sm"
                variant={selectedGuideStage === mat.task_number ? "default" : "outline"}
                onClick={() => setSelectedGuideStage(mat.task_number)}
                className="font-mono text-xs"
              >
                TASK 0{mat.task_number}
              </Button>
            ))}
          </div>

          {(() => {
            const activeGuide =
              adminMaterials.find((m) => m.task_number === selectedGuideStage) ?? adminMaterials[0];
            if (!activeGuide) return null;
            return (
              <div className="space-y-4">
                <Card className="shadow-card">
                  <CardHeader>
                    <CardTitle className="text-lg">{activeGuide.stage_title}</CardTitle>
                    <CardDescription className="text-xs">
                      Confidential evaluator guide, reference solutions, and hidden verification vectors
                    </CardDescription>
                  </CardHeader>
                  <CardContent className="space-y-5 text-sm">
                    {activeGuide.model_answers.map((ans, idx) => (
                      <div key={idx} className="rounded-xl border bg-muted/20 p-4 space-y-2">
                        <p className="font-semibold text-primary">{ans.title}</p>
                        <p className="text-xs text-muted-foreground">{ans.summary}</p>
                        <ul className="list-disc list-inside text-xs space-y-1">
                          {ans.details.map((d, dIdx) => (
                            <li key={dIdx}>{d}</li>
                          ))}
                        </ul>
                      </div>
                    ))}

                    {activeGuide.reference_implementations.length > 0 && (
                      <div className="space-y-2">
                        <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground flex items-center gap-1.5">
                          <Terminal className="h-3.5 w-3.5" /> Reference Implementations
                        </p>
                        {activeGuide.reference_implementations.map((ref, idx) => (
                          <div key={idx} className="space-y-1">
                            <p className="text-xs font-medium">{ref.title} ({ref.language})</p>
                            <pre className="rounded-xl bg-slate-950 text-slate-100 p-3.5 text-xs font-mono overflow-x-auto leading-relaxed">
                              <code>{ref.code}</code>
                            </pre>
                          </div>
                        ))}
                      </div>
                    )}

                    {activeGuide.hidden_test_cases.length > 0 && (
                      <div className="space-y-2">
                        <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                          Hidden Test Cases &amp; Verification Traps
                        </p>
                        <Table>
                          <TableHeader>
                            <TableRow>
                              <TableHead>Target</TableHead>
                              <TableHead>Hidden Input / Probe</TableHead>
                              <TableHead>Expected Output</TableHead>
                              <TableHead>Why Tested</TableHead>
                            </TableRow>
                          </TableHeader>
                          <TableBody>
                            {activeGuide.hidden_test_cases.map((tc, idx) => (
                              <TableRow key={idx}>
                                <TableCell className="font-mono text-xs font-semibold">{tc.target}</TableCell>
                                <TableCell className="font-mono text-xs whitespace-pre-wrap">{tc.input}</TableCell>
                                <TableCell className="font-mono text-xs text-healthcare whitespace-pre-wrap">{tc.expected_output}</TableCell>
                                <TableCell className="text-xs text-muted-foreground">{tc.edge_case_reason}</TableCell>
                              </TableRow>
                            ))}
                          </TableBody>
                        </Table>
                      </div>
                    )}

                    <div className="grid md:grid-cols-3 gap-4 pt-2">
                      <div className="rounded-xl border p-3.5 space-y-2 bg-card">
                        <p className="text-xs font-semibold flex items-center gap-1.5 text-primary">
                          <Award className="h-3.5 w-3.5" /> Scoring Guidelines
                        </p>
                        <ul className="list-disc list-inside text-xs text-muted-foreground space-y-1">
                          {activeGuide.scoring_guidelines.map((g, i) => (
                            <li key={i}>{g}</li>
                          ))}
                        </ul>
                      </div>

                      <div className="rounded-xl border p-3.5 space-y-2 bg-card">
                        <p className="text-xs font-semibold flex items-center gap-1.5 text-blue-700 dark:text-blue-300">
                          <HelpCircle className="h-3.5 w-3.5" /> Interview Follow-Up Questions
                        </p>
                        <ul className="list-disc list-inside text-xs text-muted-foreground space-y-1">
                          {activeGuide.interview_followup_questions.map((q, i) => (
                            <li key={i}>{q}</li>
                          ))}
                        </ul>
                      </div>

                      <div className="rounded-xl border border-destructive/30 p-3.5 space-y-2 bg-destructive/5">
                        <p className="text-xs font-semibold flex items-center gap-1.5 text-destructive">
                          <ShieldAlert className="h-3.5 w-3.5" /> Copied / AI Red Flags
                        </p>
                        <ul className="list-disc list-inside text-xs text-muted-foreground space-y-1">
                          {activeGuide.plagiarism_red_flags.map((rf, i) => (
                            <li key={i}>{rf}</li>
                          ))}
                        </ul>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              </div>
            );
          })()}
        </TabsContent>
      </Tabs>

      {/* Evaluation & Feedback Modal */}
      <Dialog
        open={Boolean(reviewSubmission)}
        onOpenChange={(open) => {
          if (!open) setReviewSubmission(null);
        }}
      >
        <DialogContent className="max-w-3xl max-h-[92vh] overflow-y-auto">
          {reviewSubmission && (
            <>
              <DialogHeader>
                <DialogTitle className="flex items-center gap-2">
                  <Award className="h-5 w-5 text-primary" /> Evaluate TASK 0{reviewSubmission.task_number} Submission
                </DialogTitle>
                <DialogDescription>
                  Candidate: <strong>{reviewOwner?.profile_name || "Software Intern"}</strong> ({reviewOwner?.intern_code || "-"}) · Submitted{" "}
                  {new Date(reviewSubmission.submitted_at).toLocaleString("en-IN")}
                </DialogDescription>
              </DialogHeader>

              {/* Submission Inspection */}
              <div className="rounded-xl border bg-muted/20 p-4 space-y-3 text-sm">
                <div className="flex flex-wrap gap-2">
                  <Button asChild size="sm" variant="outline" className="gap-1.5">
                    <a href={reviewSubmission.github_repo_url} target="_blank" rel="noopener noreferrer">
                      <Code2 className="h-4 w-4" /> Open GitHub Repo <ExternalLink className="h-3 w-3" />
                    </a>
                  </Button>
                  {reviewSubmission.live_deployment_url && (
                    <Button asChild size="sm" variant="outline" className="gap-1.5">
                      <a href={reviewSubmission.live_deployment_url} target="_blank" rel="noopener noreferrer">
                        <Globe className="h-4 w-4" /> Open Live Deployment <ExternalLink className="h-3 w-3" />
                      </a>
                    </Button>
                  )}
                  {reviewSubmission.technical_doc_url && (
                    <Button asChild size="sm" variant="outline" className="gap-1.5">
                      <a href={reviewSubmission.technical_doc_url} target="_blank" rel="noopener noreferrer">
                        <BookOpen className="h-4 w-4" /> Technical Docs <ExternalLink className="h-3 w-3" />
                      </a>
                    </Button>
                  )}
                </div>

                <div>
                  <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-1 flex items-center gap-1">
                    <FileText className="h-3.5 w-3.5" /> Candidate Project Description
                  </p>
                  <p className="text-xs whitespace-pre-line">{reviewSubmission.project_description}</p>
                </div>

                {reviewSubmission.additional_comments && (
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-1">
                      Candidate Comments
                    </p>
                    <p className="text-xs whitespace-pre-line text-muted-foreground">{reviewSubmission.additional_comments}</p>
                  </div>
                )}

                {reviewSubmission.supporting_files && reviewSubmission.supporting_files.length > 0 && (
                  <div className="space-y-1">
                    <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                      Supporting Files ({reviewSubmission.supporting_files.length})
                    </p>
                    <div className="flex flex-wrap gap-2">
                      {reviewSubmission.supporting_files.map((f) => (
                        <Button
                          key={f.path}
                          type="button"
                          size="sm"
                          variant="secondary"
                          className="h-7 text-xs gap-1"
                          onClick={() => handleDownloadSupportingFile(f.path)}
                        >
                          <Paperclip className="h-3 w-3" /> {f.name}
                        </Button>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              {/* Admin-Only Quick Reference Inside Grading Modal */}
              {(() => {
                const mat = adminMaterials.find((m) => m.task_number === reviewSubmission.task_number);
                if (!mat) return null;
                return (
                  <div className="rounded-xl border border-amber-300/60 bg-amber-50/40 dark:bg-amber-950/15 p-3.5 space-y-2 text-xs">
                    <p className="font-semibold flex items-center gap-1.5 text-amber-800 dark:text-amber-300">
                      <ShieldAlert className="h-3.5 w-3.5" /> Quick Evaluator Checks &amp; Red Flags (TASK 0{mat.task_number})
                    </p>
                    <ul className="list-disc list-inside text-muted-foreground space-y-0.5">
                      {mat.scoring_guidelines.slice(0, 2).map((s, idx) => (
                        <li key={idx}>{s}</li>
                      ))}
                      {mat.plagiarism_red_flags.slice(0, 1).map((rf, idx) => (
                        <li key={`rf-${idx}`} className="text-destructive">Red Flag: {rf}</li>
                      ))}
                    </ul>
                  </div>
                );
              })()}

              {/* 100-Mark Evaluation Rubric Form */}
              <form onSubmit={handleSaveEvaluation} className="space-y-4">
                <div className="rounded-xl border p-4 space-y-3">
                  <div className="flex items-center justify-between">
                    <h4 className="font-semibold text-sm">6-Criterion Evaluation Rubric</h4>
                    <Badge className="text-sm px-3 py-1 bg-primary text-primary-foreground">
                      Total: {totalRubricMarks} / 100 Marks
                    </Badge>
                  </div>
                  <Progress value={totalRubricMarks} className="h-2" />

                  <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3 pt-2">
                    {SOFTWARE_EVALUATION_RUBRIC.map((criterion) => (
                      <div key={criterion.key}>
                        <Label className="text-xs">
                          {criterion.label} (0–{criterion.maxMarks})
                        </Label>
                        <Input
                          type="number"
                          min={0}
                          max={criterion.maxMarks}
                          value={scores[criterion.key]}
                          onChange={(e) => {
                            const raw = parseInt(e.target.value || "0", 10);
                            const clamped = Number.isNaN(raw) ? 0 : Math.min(criterion.maxMarks, Math.max(0, raw));
                            setScores((prev) => ({ ...prev, [criterion.key]: clamped }));
                          }}
                          className="mt-1"
                        />
                      </div>
                    ))}
                  </div>
                </div>

                <div className="grid sm:grid-cols-2 gap-4 items-center">
                  <div>
                    <Label>Review Decision *</Label>
                    <Select value={decision} onValueChange={(v) => setDecision(v as SoftwareTaskEvaluationDecision)}>
                      <SelectTrigger className="mt-1">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="approved">Approve Task &amp; Unlock Next Milestone</SelectItem>
                        <SelectItem value="revision_requested">Request Revisions from Candidate</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="flex items-center justify-between rounded-xl border p-3 bg-muted/20">
                    <div>
                      <p className="text-sm font-medium">Publish Evaluation to Candidate</p>
                      <p className="text-[11px] text-muted-foreground">
                        Marks &amp; feedback stay hidden until published
                      </p>
                    </div>
                    <Switch checked={isPublished} onCheckedChange={setIsPublished} />
                  </div>
                </div>

                <div>
                  <Label>Technical Feedback *</Label>
                  <Textarea
                    value={feedback}
                    onChange={(e) => setFeedback(e.target.value)}
                    rows={3}
                    placeholder="Provide actionable architectural, code quality, UI/UX, DB/API, and documentation feedback..."
                    className="mt-1"
                  />
                </div>

                <div className="flex justify-end gap-2">
                  <Button type="button" variant="outline" onClick={() => setReviewSubmission(null)}>
                    Cancel
                  </Button>
                  <Button type="submit" disabled={savingEval} className="gap-1.5">
                    {savingEval ? <Loader2 className="h-4 w-4 animate-spin" /> : <CheckCircle2 className="h-4 w-4" />}
                    Save Evaluation ({totalRubricMarks}/100)
                  </Button>
                </div>
              </form>
            </>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default AdminSoftwareTasksPage;
