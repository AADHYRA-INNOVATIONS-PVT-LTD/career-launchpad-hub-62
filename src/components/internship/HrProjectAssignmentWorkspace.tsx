import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import {
  AlertCircle,
  CheckCircle2,
  ClipboardCheck,
  Edit3,
  Eye,
  FileUp,
  FolderPlus,
  Loader2,
  Paperclip,
  RefreshCw,
  Save,
  Search,
  Send,
  ShieldCheck,
  Trash2,
  UserCheck,
  X,
} from "lucide-react";
import { toast } from "sonner";
import {
  evaluateHrProjectDeadline,
  HR_PROJECT_CATEGORIES,
  parseCommaOrLineList,
  parseLineList,
  STANDARD_PROJECT_DELIVERABLES,
} from "@/lib/hrProjectLifecycle";
import {
  fetchHrCoordinatorAssignedProjects,
  formatReadableDbError,
  hrProjectAssignmentSchema,
  lookupSoftwareInternByUniqueId,
  saveOrAssignHrProject,
  subscribeToHrAssignedProjectsRealtime,
  type EnrichedHrAssignedProject,
} from "@/lib/hrSoftwareProjectsDb";
import { HrProjectReviewDialog } from "@/components/internship/HrProjectReviewDialog";
import type { InternshipRecord, SoftwareInternLookupResult } from "@/types/internship";

interface HrProjectAssignmentWorkspaceProps {
  userId: string;
  userName: string;
  isAdmin: boolean;
  hrInternship: InternshipRecord | null;
}

const defaultDeadlineInput = (days = 7) => {
  const dt = new Date(Date.now() + days * 24 * 60 * 60 * 1000);
  dt.setHours(23, 59, 0, 0);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${dt.getFullYear()}-${pad(dt.getMonth() + 1)}-${pad(dt.getDate())}T${pad(dt.getHours())}:${pad(dt.getMinutes())}`;
};

const todayInput = () => new Date().toISOString().slice(0, 10);

export const HrProjectAssignmentWorkspace = ({
  userId,
  userName,
  isAdmin,
  hrInternship,
}: HrProjectAssignmentWorkspaceProps) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // Lookup state
  const [internIdInput, setInternIdInput] = useState("");
  const [validatingIntern, setValidatingIntern] = useState(false);
  const [validatedCandidate, setValidatedCandidate] = useState<SoftwareInternLookupResult | null>(null);
  const [lookupError, setLookupError] = useState<string | null>(null);

  // Form state
  const [editingProjectId, setEditingProjectId] = useState<string | null>(null);
  const [projectTitle, setProjectTitle] = useState("");
  const [projectCategory, setProjectCategory] = useState<string>(HR_PROJECT_CATEGORIES[0]);
  const [difficulty, setDifficulty] = useState<"Beginner" | "Intermediate" | "Advanced">("Intermediate");
  const [expectedDuration, setExpectedDuration] = useState("7 Days");
  const [projectDescription, setProjectDescription] = useState("");
  const [objectivesText, setObjectivesText] = useState("");
  const [problemStatement, setProblemStatement] = useState("");

  // Tech Requirements
  const [languagesText, setLanguagesText] = useState("TypeScript, SQL");
  const [frameworksText, setFrameworksText] = useState("React 18, Tailwind CSS");
  const [databasesText, setDatabasesText] = useState("PostgreSQL (Supabase)");
  const [toolsText, setToolsText] = useState("Git, GitHub, Vite");
  const [apisText, setApisText] = useState("");
  const [techSpecs, setTechSpecs] = useState("");

  // Instructions
  const [functionalReqsText, setFunctionalReqsText] = useState("");
  const [requirementsText, setRequirementsText] = useState("");
  const [submissionInstructions, setSubmissionInstructions] = useState("");
  const [additionalInstructions, setAdditionalInstructions] = useState("");

  // Deliverables & Schedule
  const [selectedDeliverables, setSelectedDeliverables] = useState<string[]>([
    "GitHub repository",
    "Working application",
    "README documentation",
    "Screenshots",
  ]);
  const [customDeliverable, setCustomDeliverable] = useState("");
  const [assignedDate, setAssignedDate] = useState(todayInput);
  const [deadline, setDeadline] = useState(() => defaultDeadlineInput(7));
  const [expectedCompletionDate, setExpectedCompletionDate] = useState(() => defaultDeadlineInput(7).slice(0, 10));
  const [referenceLinksText, setReferenceLinksText] = useState("");
  const [pendingFiles, setPendingFiles] = useState<File[]>([]);

  // Modals & Action states
  const [previewOpen, setPreviewOpen] = useState(false);
  const [confirmAssignOpen, setConfirmAssignOpen] = useState(false);
  const [savingAction, setSavingAction] = useState(false);
  const [successBanner, setSuccessBanner] = useState<string | null>(null);

  // Management Table state
  const [loadingList, setLoadingList] = useState(true);
  const [loadListError, setLoadListError] = useState<string | null>(null);
  const [assignedItems, setAssignedItems] = useState<EnrichedHrAssignedProject[]>([]);
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [sortBy, setSortBy] = useState<"deadline" | "assigned">("assigned");
  const [reviewTarget, setReviewTarget] = useState<EnrichedHrAssignedProject | null>(null);
  const [activeTab, setActiveTab] = useState<string>("manage");

  const loadAssignedProjects = useCallback(async () => {
    if (!userId) return;
    setLoadingList(true);
    setLoadListError(null);
    try {
      const list = await fetchHrCoordinatorAssignedProjects(userId, isAdmin);
      setAssignedItems(list);
    } catch (err) {
      setLoadListError(formatReadableDbError(err, "Could not load HR assigned projects table."));
    } finally {
      setLoadingList(false);
    }
  }, [userId, isAdmin]);

  useEffect(() => {
    void loadAssignedProjects();
    return subscribeToHrAssignedProjectsRealtime(() => {
      void loadAssignedProjects();
    });
  }, [loadAssignedProjects]);

  const handleValidateInternId = async () => {
    const clean = internIdInput.trim().toUpperCase();
    setLookupError(null);
    setValidatedCandidate(null);
    setSuccessBanner(null);

    if (!clean) {
      setLookupError("No Software Intern found with this Unique ID.");
      return;
    }
    setValidatingIntern(true);
    try {
      const found = await lookupSoftwareInternByUniqueId(clean);
      if (!found) {
        setLookupError("No Software Intern found with this Unique ID.");
        return;
      }
      setValidatedCandidate(found);
      setInternIdInput(found.intern_code);
      toast.success(`Verified Software Intern: ${found.full_name} (${found.intern_code})`);
    } catch (err) {
      setLookupError(formatReadableDbError(err, "No Software Intern found with this Unique ID."));
    } finally {
      setValidatingIntern(false);
    }
  };

  const resetForm = () => {
    setEditingProjectId(null);
    setProjectTitle("");
    setProjectCategory(HR_PROJECT_CATEGORIES[0]);
    setDifficulty("Intermediate");
    setExpectedDuration("7 Days");
    setProjectDescription("");
    setObjectivesText("");
    setProblemStatement("");
    setLanguagesText("TypeScript, SQL");
    setFrameworksText("React 18, Tailwind CSS");
    setDatabasesText("PostgreSQL (Supabase)");
    setToolsText("Git, GitHub, Vite");
    setApisText("");
    setTechSpecs("");
    setFunctionalReqsText("");
    setRequirementsText("");
    setSubmissionInstructions("");
    setAdditionalInstructions("");
    setSelectedDeliverables(["GitHub repository", "Working application", "README documentation", "Screenshots"]);
    setAssignedDate(todayInput());
    setDeadline(defaultDeadlineInput(7));
    setExpectedCompletionDate(defaultDeadlineInput(7).slice(0, 10));
    setReferenceLinksText("");
    setPendingFiles([]);
  };

  const loadItemIntoEditor = (item: EnrichedHrAssignedProject) => {
    const p = item.project;
    setEditingProjectId(p.id);
    setInternIdInput(p.intern_code);
    setValidatedCandidate({
      internship_id: p.internship_id || "",
      user_id: p.software_intern_id || "",
      intern_code: p.intern_code,
      full_name: p.candidate_name_snapshot || "Software Intern",
      email: p.candidate_email_snapshot || null,
      qualification: null,
      batch_name: null,
      status: "active",
      start_date: null,
      end_date: null,
      duration_months: null,
    });
    setLookupError(null);
    setProjectTitle(p.project_title);
    setProjectCategory(p.project_category || HR_PROJECT_CATEGORIES[0]);
    setDifficulty((p.difficulty as "Beginner" | "Intermediate" | "Advanced") || "Intermediate");
    setExpectedDuration(p.expected_duration || "7 Days");
    setProjectDescription(p.project_description);
    setObjectivesText((p.project_objectives || []).join("\n"));
    setProblemStatement(p.problem_statement || "");
    const tr = p.technical_requirements || {};
    setLanguagesText((tr.languages || []).join(", "));
    setFrameworksText((tr.frameworks || []).join(", "));
    setDatabasesText((tr.databases || []).join(", "));
    setToolsText((tr.tools || []).join(", "));
    setApisText((tr.apis || []).join(", "));
    setTechSpecs(tr.specifications || "");
    setFunctionalReqsText((p.functional_requirements || []).join("\n"));
    setRequirementsText((p.requirements || []).join("\n"));
    setSubmissionInstructions(p.submission_instructions || "");
    setAdditionalInstructions(p.additional_instructions || "");
    setSelectedDeliverables(
      p.deliverables && p.deliverables.length > 0
        ? p.deliverables
        : ["GitHub repository", "Working application"],
    );
    setDeadline(p.deadline ? p.deadline.slice(0, 16) : defaultDeadlineInput(7));
    setExpectedCompletionDate(p.expected_completion_date ? p.expected_completion_date.slice(0, 10) : defaultDeadlineInput(7).slice(0, 10));
    setReferenceLinksText((p.reference_links || (p.resource_url ? [p.resource_url] : [])).join("\n"));
    setPendingFiles([]);
    setActiveTab("assign");
  };

  const executePersist = async (isDraft: boolean) => {
    if (!validatedCandidate) {
      toast.error("Validate a Software Intern Unique ID first.");
      return;
    }
    setSavingAction(true);
    try {
      const langs = parseCommaOrLineList(languagesText);
      const fws = parseCommaOrLineList(frameworksText);
      const dbs = parseCommaOrLineList(databasesText);
      const tls = parseCommaOrLineList(toolsText);
      const combinedTechs = Array.from(new Set([...langs, ...fws, ...dbs, ...tls]));

      await saveOrAssignHrProject({
        id: editingProjectId || undefined,
        candidate: validatedCandidate,
        assignedByHrId: userId,
        hrReferenceCode: hrInternship?.intern_code ?? null,
        assignedByName: userName,
        projectTitle,
        projectCategory,
        projectDescription,
        projectObjectives: parseLineList(objectivesText),
        problemStatement: problemStatement || projectDescription,
        requirements: parseLineList(requirementsText),
        functionalRequirements: parseLineList(functionalReqsText),
        technicalRequirements: {
          languages: langs,
          frameworks: fws,
          databases: dbs,
          tools: tls,
          apis: parseCommaOrLineList(apisText),
          specifications: techSpecs.trim(),
        },
        technologies: combinedTechs,
        deliverables: selectedDeliverables,
        submissionInstructions,
        additionalInstructions,
        difficulty,
        expectedDuration,
        assignedDateIso: assignedDate ? new Date(`${assignedDate}T09:00:00`).toISOString() : undefined,
        deadlineIso: new Date(deadline).toISOString(),
        expectedCompletionIso: expectedCompletionDate ? new Date(`${expectedCompletionDate}T23:59:00`).toISOString() : null,
        referenceLinks: parseLineList(referenceLinksText),
        isDraft,
        newReferenceFiles: pendingFiles,
      });

      setConfirmAssignOpen(false);
      if (isDraft) {
        toast.success("Assignment draft saved.");
      } else {
        setSuccessBanner("Project successfully assigned to the Software Intern.");
        toast.success("Project successfully assigned to the Software Intern.");
        resetForm();
        setActiveTab("manage");
      }
      await loadAssignedProjects();
    } catch (err) {
      toast.error(formatReadableDbError(err, "Could not save project assignment."));
    } finally {
      setSavingAction(false);
    }
  };

  const filteredItems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = assignedItems.filter((item) => {
      const timing = evaluateHrProjectDeadline(item.project);
      if (statusFilter !== "all" && timing.effectiveStatus !== statusFilter) return false;
      if (!q) return true;
      return (
        item.project.project_title.toLowerCase().includes(q) ||
        (item.project.project_code || "").toLowerCase().includes(q) ||
        item.project.intern_code.toLowerCase().includes(q) ||
        (item.project.candidate_name_snapshot || "").toLowerCase().includes(q) ||
        (item.project.candidate_email_snapshot || "").toLowerCase().includes(q)
      );
    });
    return [...list].sort((a, b) =>
      sortBy === "deadline"
        ? new Date(a.project.deadline).getTime() - new Date(b.project.deadline).getTime()
        : new Date(b.project.assigned_at).getTime() - new Date(a.project.assigned_at).getTime(),
    );
  }, [assignedItems, searchQuery, statusFilter, sortBy]);

  return (
    <div className="space-y-6">
      {/* Header matching HR Hub */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-2xl font-heading font-bold">HR → Software Intern Project Management</h2>
          <p className="text-sm text-muted-foreground">
            Validate a Software Intern&apos;s Unique ID, assign structured projects with deadlines &amp; files, and review completed submissions.
          </p>
        </div>
        <div className="flex items-center gap-2">
          {hrInternship?.intern_code && (
            <Badge className="bg-primary/10 text-primary border-primary/20 px-3 py-1 font-mono text-xs">
              HR Ref: {hrInternship.intern_code}
            </Badge>
          )}
          <Button variant="outline" size="sm" onClick={loadAssignedProjects} disabled={loadingList} className="gap-1.5 text-xs">
            <RefreshCw className={`h-3.5 w-3.5 ${loadingList ? "animate-spin" : ""}`} /> Sync
          </Button>
        </div>
      </div>

      {successBanner && (
        <div className="rounded-xl border border-healthcare/40 bg-healthcare/10 px-4 py-3 text-xs font-medium text-healthcare flex items-center justify-between gap-2">
          <span className="flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 shrink-0" /> {successBanner}
          </span>
          <button type="button" onClick={() => setSuccessBanner(null)}><X className="h-4 w-4" /></button>
        </div>
      )}

      <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-5">
        <TabsList className="bg-muted/60 p-1">
          <TabsTrigger value="manage" className="gap-1.5 text-xs">
            <ClipboardCheck className="h-3.5 w-3.5" /> Assigned Projects &amp; Reviews ({assignedItems.length})
          </TabsTrigger>
          <TabsTrigger value="assign" className="gap-1.5 text-xs">
            <FolderPlus className="h-3.5 w-3.5" /> {editingProjectId ? "Edit Project Assignment" : "Assign New Project"}
          </TabsTrigger>
        </TabsList>

        {/* TAB 1: HR MANAGEMENT & REVIEW TABLE */}
        <TabsContent value="manage" className="space-y-4">
          <Card className="shadow-card">
            <CardContent className="p-4 grid sm:grid-cols-2 lg:grid-cols-4 gap-3">
              <div className="relative">
                <Search className="h-4 w-4 text-muted-foreground absolute left-3 top-2.5" />
                <Input
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search ID, title, intern ID, candidate..."
                  className="pl-9 text-xs h-9"
                />
              </div>

              <Select value={statusFilter} onValueChange={setStatusFilter}>
                <SelectTrigger className="h-9 text-xs"><SelectValue placeholder="Filter status" /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Statuses</SelectItem>
                  <SelectItem value="assigned">ASSIGNED</SelectItem>
                  <SelectItem value="in_progress">IN_PROGRESS</SelectItem>
                  <SelectItem value="submitted">SUBMITTED</SelectItem>
                  <SelectItem value="under_review">UNDER_REVIEW</SelectItem>
                  <SelectItem value="revision_requested">REVISION_REQUESTED</SelectItem>
                  <SelectItem value="approved">APPROVED</SelectItem>
                  <SelectItem value="rejected">REJECTED</SelectItem>
                  <SelectItem value="overdue">OVERDUE</SelectItem>
                  <SelectItem value="cancelled">CANCELLED</SelectItem>
                </SelectContent>
              </Select>

              <Select value={sortBy} onValueChange={(v) => setSortBy(v as "deadline" | "assigned")}>
                <SelectTrigger className="h-9 text-xs"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="assigned">Sort: Newest Assigned First</SelectItem>
                  <SelectItem value="deadline">Sort: Nearest Deadline First</SelectItem>
                </SelectContent>
              </Select>

              <Button type="button" size="sm" onClick={() => { resetForm(); setActiveTab("assign"); }} className="h-9 text-xs gap-1.5">
                <FolderPlus className="h-3.5 w-3.5" /> Assign New Project
              </Button>
            </CardContent>
          </Card>

          {loadListError && (
            <div className="rounded-xl border border-destructive/40 bg-destructive/5 p-3 text-xs text-destructive flex items-center gap-2">
              <AlertCircle className="h-4 w-4 shrink-0" /> {loadListError}
            </div>
          )}

          <Card className="shadow-card overflow-hidden">
            <CardContent className="p-0 overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="text-xs">Project ID</TableHead>
                    <TableHead className="text-xs">Project Title</TableHead>
                    <TableHead className="text-xs">Intern ID</TableHead>
                    <TableHead className="text-xs">Candidate</TableHead>
                    <TableHead className="text-xs">Assigned Date</TableHead>
                    <TableHead className="text-xs">Deadline</TableHead>
                    <TableHead className="text-xs">Status</TableHead>
                    <TableHead className="text-xs">Submission</TableHead>
                    <TableHead className="text-right text-xs">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {loadingList ? (
                    <TableRow>
                      <TableCell colSpan={9} className="text-center py-10">
                        <Loader2 className="h-6 w-6 animate-spin mx-auto text-primary" />
                      </TableCell>
                    </TableRow>
                  ) : filteredItems.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={9} className="text-center py-10 text-xs text-muted-foreground">
                        No HR-to-Software assignments found matching your filters.
                      </TableCell>
                    </TableRow>
                  ) : (
                    filteredItems.map((item) => {
                      const { project } = item;
                      const timing = evaluateHrProjectDeadline(project);
                      return (
                        <TableRow key={project.id}>
                          <TableCell className="text-xs font-mono">
                            {project.project_code || project.id.slice(0, 8)}
                            {project.is_draft && <Badge variant="outline" className="ml-1 text-[10px]">Draft</Badge>}
                          </TableCell>
                          <TableCell className="text-xs font-medium max-w-[200px] truncate">{project.project_title}</TableCell>
                          <TableCell className="text-xs font-mono">{project.intern_code}</TableCell>
                          <TableCell className="text-xs">
                            <div>{project.candidate_name_snapshot || "Software Intern"}</div>
                            <div className="text-[11px] text-muted-foreground">{project.candidate_email_snapshot || ""}</div>
                          </TableCell>
                          <TableCell className="text-[11px] text-muted-foreground whitespace-nowrap">
                            {new Date(project.assigned_at).toLocaleDateString("en-IN")}
                          </TableCell>
                          <TableCell className="text-[11px] whitespace-nowrap">
                            <div>{new Date(project.deadline).toLocaleDateString("en-IN")}</div>
                            <div className={timing.isOverdue ? "text-destructive font-medium" : "text-muted-foreground"}>
                              {timing.countdownText}
                            </div>
                          </TableCell>
                          <TableCell className="text-xs">
                            <Badge
                              className={
                                timing.effectiveStatus === "approved"
                                  ? "bg-healthcare text-white text-[10px]"
                                  : timing.effectiveStatus === "revision_requested"
                                  ? "bg-amber-100 text-amber-800 text-[10px]"
                                  : "text-[10px]"
                              }
                              variant={
                                timing.effectiveStatus === "overdue" || timing.effectiveStatus === "rejected"
                                  ? "destructive"
                                  : timing.effectiveStatus === "submitted"
                                  ? "default"
                                  : "secondary"
                              }
                            >
                              {timing.statusLabel}
                            </Badge>
                          </TableCell>
                          <TableCell className="text-xs">
                            {project.submitted_at ? (
                              <span className="text-emerald-700 font-medium text-[11px]">
                                Submitted {new Date(project.submitted_at).toLocaleDateString("en-IN")}
                              </span>
                            ) : (
                              <span className="text-muted-foreground text-[11px]">Pending</span>
                            )}
                          </TableCell>
                          <TableCell className="text-right space-x-1 whitespace-nowrap">
                            <Button size="sm" variant="outline" onClick={() => loadItemIntoEditor(item)} className="h-7 text-xs gap-1">
                              <Edit3 className="h-3 w-3" /> Edit
                            </Button>
                            <Button size="sm" onClick={() => setReviewTarget(item)} className="h-7 text-xs gap-1">
                              <Eye className="h-3 w-3" /> Review
                            </Button>
                          </TableCell>
                        </TableRow>
                      );
                    })
                  )}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </TabsContent>

        {/* TAB 2: CREATE / EDIT PROJECT ASSIGNMENT */}
        <TabsContent value="assign" className="space-y-5">
          {/* A. Software Intern Identification */}
          <Card className="shadow-card border-primary/25">
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base">
                <UserCheck className="h-5 w-5 text-primary" /> Step 1: Identify &amp; Validate Software Intern
              </CardTitle>
              <CardDescription className="text-xs">
                Enter the Software Intern&apos;s Unique ID (for example <code className="font-mono">ADH-SW-2026-WBJ2PZ</code>) to retrieve their verified Software Internship profile.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex flex-wrap gap-2">
                <Input
                  value={internIdInput}
                  onChange={(e) => setInternIdInput(e.target.value.toUpperCase())}
                  placeholder="ADH-SW-2026-WBJ2PZ"
                  className="max-w-sm font-mono text-xs"
                  disabled={Boolean(editingProjectId)}
                />
                <Button type="button" onClick={handleValidateInternId} disabled={validatingIntern || Boolean(editingProjectId)} className="gap-1.5 text-xs">
                  {validatingIntern ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <ShieldCheck className="h-3.5 w-3.5" />}
                  Validate Intern ID
                </Button>
              </div>

              {lookupError && (
                <div className="rounded-xl border border-destructive/40 bg-destructive/5 px-3.5 py-2.5 text-xs text-destructive flex items-center gap-2">
                  <AlertCircle className="h-4 w-4 shrink-0" /> {lookupError}
                </div>
              )}

              {validatedCandidate && (
                <div className="rounded-xl border border-healthcare/40 bg-healthcare/5 p-4 grid sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
                  <div>
                    <p className="text-muted-foreground">Candidate Name</p>
                    <p className="font-semibold text-sm">{validatedCandidate.full_name}</p>
                  </div>
                  <div>
                    <p className="text-muted-foreground">Email Address</p>
                    <p className="font-medium">{validatedCandidate.email || "Linked via Intern Account"}</p>
                  </div>
                  <div>
                    <p className="text-muted-foreground">Unique Software Intern ID</p>
                    <Badge variant="outline" className="font-mono mt-0.5">{validatedCandidate.intern_code}</Badge>
                  </div>
                  <div>
                    <p className="text-muted-foreground">Program Verification</p>
                    <Badge className="bg-healthcare text-white mt-0.5">
                      Software Internship ({validatedCandidate.status})
                    </Badge>
                  </div>
                </div>
              )}
            </CardContent>
          </Card>

          {/* B. Project Details, Technical Requirements, Instructions, Deliverables & Deadline */}
          <Card className="shadow-card">
            <CardHeader>
              <CardTitle className="text-base">Step 2: Complete Project Specification &amp; Deadline</CardTitle>
              <CardDescription className="text-xs">
                Every field entered here appears directly inside the candidate&apos;s HR Assigned Projects tab and Project Detail view.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-6 text-xs">
              {/* Project Information */}
              <div className="grid md:grid-cols-3 gap-4">
                <div className="md:col-span-2 space-y-1.5">
                  <Label className="text-xs">Project Title *</Label>
                  <Input value={projectTitle} onChange={(e) => setProjectTitle(e.target.value)} placeholder="e.g. Candidate Onboarding & Analytics Portal" />
                </div>
                <div className="space-y-1.5">
                  <Label className="text-xs">Project Category *</Label>
                  <Select value={projectCategory} onValueChange={setProjectCategory}>
                    <SelectTrigger className="text-xs"><SelectValue /></SelectTrigger>
                    <SelectContent>
                      {HR_PROJECT_CATEGORIES.map((c) => <SelectItem key={c} value={c}>{c}</SelectItem>)}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-1.5">
                  <Label className="text-xs">Difficulty *</Label>
                  <Select value={difficulty} onValueChange={(v) => setDifficulty(v as "Beginner" | "Intermediate" | "Advanced")}>
                    <SelectTrigger className="text-xs"><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="Beginner">Beginner</SelectItem>
                      <SelectItem value="Intermediate">Intermediate</SelectItem>
                      <SelectItem value="Advanced">Advanced</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-1.5">
                  <Label className="text-xs">Expected Duration *</Label>
                  <Input value={expectedDuration} onChange={(e) => setExpectedDuration(e.target.value)} placeholder="e.g. 7 Days" />
                </div>
                <div className="space-y-1.5">
                  <Label className="text-xs">Assignment Date</Label>
                  <Input type="date" value={assignedDate} onChange={(e) => setAssignedDate(e.target.value)} />
                </div>
              </div>

              <div className="grid md:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <Label className="text-xs">Project Description * (min 20 chars)</Label>
                  <Textarea rows={3} value={projectDescription} onChange={(e) => setProjectDescription(e.target.value)} placeholder="Overview of the application and business goal (at least 20 characters)..." />
                </div>
                <div className="space-y-1.5">
                  <Label className="text-xs">Problem Statement * (min 10 chars)</Label>
                  <Textarea rows={3} value={problemStatement} onChange={(e) => setProblemStatement(e.target.value)} placeholder="Core engineering problem the candidate must solve..." />
                </div>
              </div>

              <div className="grid md:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <Label className="text-xs">Project Objectives (one per line)</Label>
                  <Textarea rows={3} value={objectivesText} onChange={(e) => setObjectivesText(e.target.value)} placeholder="Build role-based dashboard&#10;Implement form validation & PostgreSQL RLS" />
                </div>
                <div className="space-y-1.5">
                  <Label className="text-xs">Functional Requirements (one per line)</Label>
                  <Textarea rows={3} value={functionalReqsText} onChange={(e) => setFunctionalReqsText(e.target.value)} placeholder="Auth login/logout&#10;CSV export & filters" />
                </div>
              </div>

              {/* Technical Requirements */}
              <div className="rounded-xl border bg-muted/15 p-4 space-y-3">
                <p className="font-semibold text-sm">Technical Requirements</p>
                <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
                  <div className="space-y-1"><Label className="text-xs">Programming Languages</Label><Input value={languagesText} onChange={(e) => setLanguagesText(e.target.value)} placeholder="TypeScript, Python, SQL" /></div>
                  <div className="space-y-1"><Label className="text-xs">Frameworks</Label><Input value={frameworksText} onChange={(e) => setFrameworksText(e.target.value)} placeholder="React, Vite, Tailwind" /></div>
                  <div className="space-y-1"><Label className="text-xs">Databases</Label><Input value={databasesText} onChange={(e) => setDatabasesText(e.target.value)} placeholder="Supabase PostgreSQL" /></div>
                  <div className="space-y-1"><Label className="text-xs">Tools &amp; Technologies</Label><Input value={toolsText} onChange={(e) => setToolsText(e.target.value)} placeholder="Git, Vitest, Docker" /></div>
                  <div className="space-y-1"><Label className="text-xs">API Requirements</Label><Input value={apisText} onChange={(e) => setApisText(e.target.value)} placeholder="REST / RPC / Edge Functions" /></div>
                  <div className="space-y-1"><Label className="text-xs">Technical Specifications</Label><Input value={techSpecs} onChange={(e) => setTechSpecs(e.target.value)} placeholder="Responsive layout, strict RLS, unit tests" /></div>
                </div>
              </div>

              {/* Instructions & Guidelines */}
              <div className="grid md:grid-cols-3 gap-4">
                <div className="space-y-1.5">
                  <Label className="text-xs">Detailed Project Instructions (one per line)</Label>
                  <Textarea rows={3} value={requirementsText} onChange={(e) => setRequirementsText(e.target.value)} placeholder="Step-by-step build expectations..." />
                </div>
                <div className="space-y-1.5">
                  <Label className="text-xs">Submission Instructions</Label>
                  <Textarea rows={3} value={submissionInstructions} onChange={(e) => setSubmissionInstructions(e.target.value)} placeholder="How to structure repo, README, and demo video..." />
                </div>
                <div className="space-y-1.5">
                  <Label className="text-xs">Additional HR Instructions</Label>
                  <Textarea rows={3} value={additionalInstructions} onChange={(e) => setAdditionalInstructions(e.target.value)} placeholder="Reviewer notes, naming conventions, daily check-ins..." />
                </div>
              </div>

              {/* Deliverables Checklist */}
              <div className="rounded-xl border p-4 space-y-3">
                <p className="font-semibold text-sm">Expected Deliverables</p>
                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2.5">
                  {STANDARD_PROJECT_DELIVERABLES.map((item) => {
                    const checked = selectedDeliverables.includes(item);
                    return (
                      <label key={item} className="flex items-center gap-2 cursor-pointer">
                        <Checkbox
                          checked={checked}
                          onCheckedChange={(v) =>
                            setSelectedDeliverables((prev) =>
                              v ? Array.from(new Set([...prev, item])) : prev.filter((d) => d !== item),
                            )
                          }
                        />
                        <span>{item}</span>
                      </label>
                    );
                  })}
                </div>
                <div className="flex gap-2 max-w-sm pt-1">
                  <Input
                    value={customDeliverable}
                    onChange={(e) => setCustomDeliverable(e.target.value)}
                    placeholder="Add custom deliverable..."
                    className="h-8 text-xs"
                  />
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => {
                      if (!customDeliverable.trim()) return;
                      setSelectedDeliverables((prev) => Array.from(new Set([...prev, customDeliverable.trim()])));
                      setCustomDeliverable("");
                    }}
                    className="h-8 text-xs"
                  >
                    Add
                  </Button>
                </div>
              </div>

              {/* Deadline & Reference Materials */}
              <div className="grid md:grid-cols-2 gap-4">
                <div className="space-y-3 rounded-xl border p-4">
                  <p className="font-semibold text-sm">Deadline Schedule</p>
                  <div className="space-y-1.5">
                    <Label className="text-xs">Submission Deadline *</Label>
                    <Input type="datetime-local" value={deadline} onChange={(e) => setDeadline(e.target.value)} />
                  </div>
                  <div className="space-y-1.5">
                    <Label className="text-xs">Expected Completion Date</Label>
                    <Input type="date" value={expectedCompletionDate} onChange={(e) => setExpectedCompletionDate(e.target.value)} />
                  </div>
                </div>

                <div className="space-y-3 rounded-xl border p-4">
                  <p className="font-semibold text-sm">Reference Materials &amp; Files</p>
                  <div className="space-y-1.5">
                    <Label className="text-xs">External Reference Links (one per line)</Label>
                    <Textarea rows={2} value={referenceLinksText} onChange={(e) => setReferenceLinksText(e.target.value)} placeholder="https://figma.com/...&#10;https://docs.google.com/..." />
                  </div>
                  <input
                    ref={fileInputRef}
                    type="file"
                    multiple
                    accept=".pdf,.doc,.docx,.png,.jpg,.jpeg,.webp,.txt,.md,.zip"
                    className="hidden"
                    onChange={(e) => {
                      const files = Array.from(e.target.files || []);
                      if (files.length) setPendingFiles((prev) => [...prev, ...files]);
                      e.target.value = "";
                    }}
                  />
                  <Button type="button" size="sm" variant="outline" onClick={() => fileInputRef.current?.click()} className="gap-1.5 text-xs">
                    <FileUp className="h-3.5 w-3.5" /> Attach PDF / DOCX / Images
                  </Button>
                  {pendingFiles.length > 0 && (
                    <div className="space-y-1">
                      {pendingFiles.map((f, i) => (
                        <div key={`${f.name}-${i}`} className="flex items-center justify-between rounded border px-2.5 py-1 text-[11px]">
                          <span className="flex items-center gap-1.5 truncate"><Paperclip className="h-3 w-3" /> {f.name}</span>
                          <button type="button" onClick={() => setPendingFiles((prev) => prev.filter((_, idx) => idx !== i))}>
                            <Trash2 className="h-3 w-3 text-destructive" />
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              {/* Actions Bar */}
              <div className="flex flex-wrap items-center justify-between gap-2 border-t pt-4">
                <Button type="button" variant="ghost" onClick={resetForm} disabled={savingAction} className="text-xs">
                  {editingProjectId ? "Cancel Edit" : "Clear Form"}
                </Button>
                <div className="flex flex-wrap gap-2">
                  <Button type="button" variant="outline" onClick={() => setPreviewOpen(true)} disabled={savingAction} className="gap-1.5 text-xs">
                    <Eye className="h-3.5 w-3.5" /> Preview Project
                  </Button>
                  <Button type="button" variant="outline" onClick={() => executePersist(true)} disabled={!validatedCandidate || savingAction} className="gap-1.5 text-xs">
                    <Save className="h-3.5 w-3.5" /> Save Draft
                  </Button>
                  <Button
                    type="button"
                    onClick={() => {
                      if (!validatedCandidate) return;
                      const parsed = hrProjectAssignmentSchema.safeParse({
                        intern_code: validatedCandidate.intern_code,
                        project_title: projectTitle,
                        project_category: projectCategory,
                        project_description: projectDescription,
                        problem_statement: problemStatement || projectDescription,
                        difficulty,
                        expected_duration: expectedDuration,
                        deadline,
                      });
                      if (!parsed.success) {
                        toast.error(parsed.error.issues.map((i) => i.message).join(" "));
                        return;
                      }
                      setConfirmAssignOpen(true);
                    }}
                    disabled={!validatedCandidate || savingAction}
                    className="gap-1.5 text-xs"
                  >
                    <Send className="h-3.5 w-3.5" /> {editingProjectId ? "Update & Assign Project" : "Assign Project"}
                  </Button>
                </div>
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      {/* Preview Dialog */}
      <Dialog open={previewOpen} onOpenChange={setPreviewOpen}>
        <DialogContent className="max-w-2xl max-h-[85vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{projectTitle || "Project Preview"}</DialogTitle>
            <DialogDescription className="text-xs">
              Target Software Intern: {validatedCandidate?.intern_code || "(Not Validated)"} · {difficulty} · {expectedDuration}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3 text-xs">
            <p><strong>Description:</strong> {projectDescription}</p>
            <p><strong>Problem Statement:</strong> {problemStatement}</p>
            <p><strong>Deadline:</strong> {deadline ? new Date(deadline).toLocaleString("en-IN") : "-"}</p>
            <div>
              <strong>Deliverables:</strong>
              <ul className="list-disc list-inside text-muted-foreground">{selectedDeliverables.map((d) => <li key={d}>{d}</li>)}</ul>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Confirmation Dialog before Final Assignment */}
      <Dialog open={confirmAssignOpen} onOpenChange={setConfirmAssignOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>Confirm Project Assignment</DialogTitle>
            <DialogDescription className="text-xs">
              Verify candidate &amp; deadline details before saving to Supabase and notifying the Software Intern.
            </DialogDescription>
          </DialogHeader>
          <div className="rounded-xl border bg-muted/20 p-3.5 text-xs space-y-1.5">
            <p><strong>Candidate:</strong> {validatedCandidate?.full_name} ({validatedCandidate?.intern_code})</p>
            <p><strong>Email:</strong> {validatedCandidate?.email || "Verified Account"}</p>
            <p><strong>Project Title:</strong> {projectTitle || "Untitled"}</p>
            <p><strong>Category / Difficulty:</strong> {projectCategory} · {difficulty}</p>
            <p><strong>Submission Deadline:</strong> {deadline ? new Date(deadline).toLocaleString("en-IN") : "-"}</p>
            <p><strong>Deliverables ({selectedDeliverables.length}):</strong> {selectedDeliverables.join(", ")}</p>
          </div>
          <DialogFooter className="gap-2">
            <Button type="button" variant="outline" onClick={() => setConfirmAssignOpen(false)} disabled={savingAction}>
              Review Again
            </Button>
            <Button type="button" onClick={() => executePersist(false)} disabled={savingAction} className="gap-1.5">
              {savingAction ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
              Confirm &amp; Assign Project
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Review & Audit History Dialog */}
      <HrProjectReviewDialog
        item={reviewTarget}
        open={Boolean(reviewTarget)}
        onOpenChange={(o) => !o && setReviewTarget(null)}
        reviewerId={userId}
        reviewerName={userName}
        onUpdated={loadAssignedProjects}
      />
    </div>
  );
};
