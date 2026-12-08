import { useEffect, useRef, useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Textarea } from "@/components/ui/textarea";
import {
  ArrowLeft,
  BookOpen,
  Calendar,
  CheckCircle2,
  ClipboardList,
  Clock,
  Code2,
  Download,
  ExternalLink,
  FileText,
  FileUp,
  Film,
  Image as ImageIcon,
  Layers,
  Loader2,
  Paperclip,
  Save,
  Send,
  ShieldAlert,
  Trash2,
} from "lucide-react";
import { toast } from "sonner";
import { canInternSubmitProject, evaluateHrProjectDeadline } from "@/lib/hrProjectLifecycle";
import {
  createHrProjectAssetSignedUrl,
  formatReadableDbError,
  saveOrSubmitInternDetailedProject,
  uploadHrProjectAsset,
  type EnrichedHrAssignedProject,
} from "@/lib/hrSoftwareProjectsDb";
import type { SoftwareTaskSupportingFile } from "@/types/internship";

interface HrAssignedProjectDetailViewProps {
  item: EnrichedHrAssignedProject;
  userId: string;
  userName: string;
  onBack: () => void;
  onSaved: () => Promise<void>;
}

export const HrAssignedProjectDetailView = ({
  item,
  userId,
  userName,
  onBack,
  onSaved,
}: HrAssignedProjectDetailViewProps) => {
  const { project, attachments, detailedSubmission } = item;
  const timing = evaluateHrProjectDeadline(project);
  const canSubmit = canInternSubmitProject(project);

  const [githubUrl, setGithubUrl] = useState(
    detailedSubmission?.github_url || project.submission_github_url || "",
  );
  const [deploymentUrl, setDeploymentUrl] = useState(
    detailedSubmission?.deployment_url || project.submission_live_url || "",
  );
  const [projectDescription, setProjectDescription] = useState(
    detailedSubmission?.project_description || project.submission_notes || "",
  );
  const [submissionNotes, setSubmissionNotes] = useState(
    detailedSubmission?.submission_notes || "",
  );
  const [docFile, setDocFile] = useState<SoftwareTaskSupportingFile | null>(
    detailedSubmission?.documentation_path
      ? {
          name: detailedSubmission.documentation_name || "Documentation",
          path: detailedSubmission.documentation_path,
          size: 0,
          mime_type: "application/pdf",
        }
      : null,
  );
  const [screenshots, setScreenshots] = useState<SoftwareTaskSupportingFile[]>(
    detailedSubmission?.screenshots || [],
  );
  const [demoVideoFile, setDemoVideoFile] = useState<SoftwareTaskSupportingFile | null>(
    detailedSubmission?.demonstration_video_path
      ? {
          name: detailedSubmission.demonstration_video_name || "Demonstration Video",
          path: detailedSubmission.demonstration_video_path,
          size: 0,
          mime_type: "video/mp4",
        }
      : null,
  );
  const [additionalFiles, setAdditionalFiles] = useState<SoftwareTaskSupportingFile[]>(
    detailedSubmission?.additional_attachments || [],
  );

  const [checkedDeliverables, setCheckedDeliverables] = useState<Record<string, boolean>>({});
  const [uploadingSlot, setUploadingSlot] = useState<string | null>(null);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const docInputRef = useRef<HTMLInputElement | null>(null);
  const shotsInputRef = useRef<HTMLInputElement | null>(null);
  const videoInputRef = useRef<HTMLInputElement | null>(null);
  const extraInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    setGithubUrl(detailedSubmission?.github_url || project.submission_github_url || "");
    setDeploymentUrl(detailedSubmission?.deployment_url || project.submission_live_url || "");
    setProjectDescription(detailedSubmission?.project_description || project.submission_notes || "");
    setSubmissionNotes(detailedSubmission?.submission_notes || "");
  }, [project, detailedSubmission]);

  const uploadSlot = async (
    slot: "doc" | "screenshots" | "video" | "extra",
    fileList: FileList | null,
  ) => {
    if (!fileList || fileList.length === 0) return;
    setUploadingSlot(slot);
    try {
      const files = Array.from(fileList);
      const uploaded: SoftwareTaskSupportingFile[] = [];
      for (const f of files) {
        uploaded.push(
          await uploadHrProjectAsset({
            scope: "submissions",
            ownerId: userId,
            projectId: project.id,
            file: f,
          }),
        );
      }
      if (slot === "doc" && uploaded[0]) setDocFile(uploaded[0]);
      if (slot === "screenshots") setScreenshots((prev) => [...prev, ...uploaded]);
      if (slot === "video" && uploaded[0]) setDemoVideoFile(uploaded[0]);
      if (slot === "extra") setAdditionalFiles((prev) => [...prev, ...uploaded]);
      toast.success(`${uploaded.length} file${uploaded.length > 1 ? "s" : ""} uploaded securely.`);
    } catch (err) {
      toast.error(formatReadableDbError(err, "File upload failed."));
    } finally {
      setUploadingSlot(null);
    }
  };

  const openSignedAsset = async (path: string) => {
    try {
      const url = await createHrProjectAssetSignedUrl(path);
      window.open(url, "_blank", "noopener,noreferrer");
    } catch (err) {
      toast.error(formatReadableDbError(err, "Could not open attachment."));
    }
  };

  const handlePersist = async (submitFinal: boolean) => {
    setSubmitting(true);
    try {
      await saveOrSubmitInternDetailedProject({
        project,
        userId,
        userName,
        githubUrl,
        deploymentUrl,
        projectDescription,
        documentationFile: docFile,
        screenshots,
        demonstrationVideoFile: demoVideoFile,
        additionalAttachments: additionalFiles,
        submissionNotes,
        submitFinal,
      });
      setConfirmOpen(false);
      toast.success(
        submitFinal
          ? `Project "${project.project_title}" submitted! HR Coordinator notified.`
          : "Project submission draft saved.",
      );
      await onSaved();
    } catch (err) {
      toast.error(formatReadableDbError(err, "Could not submit project."));
    } finally {
      setSubmitting(false);
    }
  };

  const tr = project.technical_requirements || {};
  const deliverablesList = project.deliverables && project.deliverables.length > 0
    ? project.deliverables
    : ["GitHub repository", "Working application", "README documentation", "Screenshots"];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Button type="button" variant="outline" size="sm" onClick={onBack} className="gap-1.5 text-xs">
          <ArrowLeft className="h-3.5 w-3.5" /> Back to HR Assigned Projects
        </Button>
        <div className="flex flex-wrap items-center gap-2">
          {project.project_code && <Badge variant="secondary" className="font-mono text-xs">{project.project_code}</Badge>}
          <Badge variant="outline" className="font-mono text-xs">{project.intern_code}</Badge>
          <Badge
            className={
              timing.effectiveStatus === "approved"
                ? "bg-healthcare text-white text-xs"
                : timing.effectiveStatus === "revision_requested"
                ? "bg-amber-100 text-amber-800 text-xs"
                : "text-xs"
            }
            variant={timing.isOverdue || timing.effectiveStatus === "rejected" ? "destructive" : "default"}
          >
            {timing.statusLabel}
          </Badge>
        </div>
      </div>

      {/* 1. PROJECT OVERVIEW */}
      <Card className="shadow-card border-primary/25">
        <CardHeader>
          <div className="flex flex-wrap items-center gap-2 mb-1">
            {project.project_category && <Badge variant="outline" className="text-xs">{project.project_category}</Badge>}
            {project.difficulty && <Badge variant="secondary" className="text-xs">{project.difficulty}</Badge>}
            {project.expected_duration && <Badge variant="secondary" className="text-xs">{project.expected_duration}</Badge>}
          </div>
          <CardTitle className="text-xl">{project.project_title}</CardTitle>
          <CardDescription className="text-xs flex flex-wrap gap-4 pt-1">
            <span>Assigned Coordinator: <strong>{project.assigned_by_name || "HR Coordinator"}</strong></span>
            <span>Assigned Date: <strong>{new Date(project.assigned_at).toLocaleDateString("en-IN")}</strong></span>
            <span>Intern ID: <strong className="font-mono">{project.intern_code}</strong></span>
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4 text-sm">
          <div className="space-y-1">
            <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Project Description</p>
            <p className="leading-relaxed text-foreground/90">{project.project_description}</p>
          </div>
          {project.problem_statement && (
            <div className="rounded-xl border bg-muted/20 p-3.5 space-y-1">
              <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Problem Statement</p>
              <p className="text-xs leading-relaxed">{project.problem_statement}</p>
            </div>
          )}
          {project.project_objectives && project.project_objectives.length > 0 && (
            <div className="space-y-1.5">
              <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Project Objectives</p>
              <ul className="space-y-1 text-xs">
                {project.project_objectives.map((obj, idx) => (
                  <li key={idx} className="flex items-start gap-2">
                    <CheckCircle2 className="h-3.5 w-3.5 text-healthcare shrink-0 mt-0.5" />
                    <span>{obj}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Review Feedback Alert when Approved / Revision Requested / Rejected */}
      {(project.hr_feedback || project.revision_instructions) && (
        <Alert className={project.status === "revision_requested" ? "border-amber-400 bg-amber-50/70" : "border-primary/30 bg-primary/5"}>
          <ShieldAlert className="h-4 w-4 text-primary" />
          <AlertTitle className="text-xs font-semibold">
            HR Review Feedback ({timing.statusLabel})
          </AlertTitle>
          <AlertDescription className="text-xs space-y-1 mt-1">
            {project.hr_feedback && <p>{project.hr_feedback}</p>}
            {project.revision_instructions && (
              <p className="font-medium text-amber-900">Revision Instructions: {project.revision_instructions}</p>
            )}
          </AlertDescription>
        </Alert>
      )}

      {/* 2. TECHNICAL REQUIREMENTS & 5. DEADLINE INFORMATION */}
      <div className="grid lg:grid-cols-12 gap-5">
        <Card className="lg:col-span-7 shadow-card">
          <CardHeader>
            <CardTitle className="text-base flex items-center gap-2">
              <Code2 className="h-4 w-4 text-primary" /> Technical Requirements &amp; Stack
            </CardTitle>
          </CardHeader>
          <CardContent className="grid sm:grid-cols-2 gap-3 text-xs">
            {[
              { label: "Languages", items: tr.languages || [] },
              { label: "Frameworks", items: tr.frameworks || [] },
              { label: "Databases", items: tr.databases || [] },
              { label: "Tools", items: tr.tools || [] },
              { label: "APIs", items: tr.apis || [] },
            ].map((grp) => (
              <div key={grp.label} className="rounded-lg border p-2.5 bg-muted/15 space-y-1">
                <p className="font-semibold text-[11px] uppercase text-muted-foreground">{grp.label}</p>
                {grp.items.length > 0 ? (
                  <div className="flex flex-wrap gap-1">
                    {grp.items.map((x) => <Badge key={x} variant="secondary" className="text-[11px]">{x}</Badge>)}
                  </div>
                ) : (
                  <p className="text-muted-foreground">Specified in guidelines</p>
                )}
              </div>
            ))}
            {tr.specifications && (
              <div className="sm:col-span-2 rounded-lg border p-2.5 bg-muted/15">
                <p className="font-semibold text-[11px] uppercase text-muted-foreground mb-1">Technical Specifications</p>
                <p>{tr.specifications}</p>
              </div>
            )}
          </CardContent>
        </Card>

        <Card className="lg:col-span-5 shadow-card">
          <CardHeader>
            <CardTitle className="text-base flex items-center gap-2">
              <Clock className="h-4 w-4 text-primary" /> Deadline Information
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2.5 text-xs">
            <div className="flex justify-between rounded-lg border p-2.5 bg-muted/15">
              <span className="text-muted-foreground">Assignment Date</span>
              <span className="font-semibold">{new Date(project.assigned_at).toLocaleDateString("en-IN")}</span>
            </div>
            <div className="flex justify-between rounded-lg border p-2.5 bg-muted/15">
              <span className="text-muted-foreground">Submission Deadline</span>
              <span className="font-semibold">{new Date(project.deadline).toLocaleString("en-IN")}</span>
            </div>
            <div className="flex justify-between rounded-lg border p-2.5 bg-muted/15">
              <span className="text-muted-foreground">Remaining / Deadline Status</span>
              <Badge variant={timing.isOverdue ? "destructive" : "outline"} className="text-[11px]">
                {timing.countdownText}
              </Badge>
            </div>
            {project.expected_completion_date && (
              <div className="flex justify-between rounded-lg border p-2.5 bg-muted/15">
                <span className="text-muted-foreground">Expected Completion</span>
                <span className="font-semibold">{new Date(project.expected_completion_date).toLocaleDateString("en-IN")}</span>
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* 3. PROJECT INSTRUCTIONS & 4. DELIVERABLES CHECKLIST */}
      <div className="grid lg:grid-cols-12 gap-5">
        <Card className="lg:col-span-7 shadow-card">
          <CardHeader>
            <CardTitle className="text-base flex items-center gap-2">
              <BookOpen className="h-4 w-4 text-primary" /> Project Instructions &amp; Guidelines
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4 text-xs">
            {project.functional_requirements && project.functional_requirements.length > 0 && (
              <div>
                <p className="font-semibold uppercase text-[11px] text-muted-foreground mb-1">Functional Requirements</p>
                <ul className="list-disc list-inside space-y-1">{project.functional_requirements.map((r, i) => <li key={i}>{r}</li>)}</ul>
              </div>
            )}
            {project.requirements.length > 0 && (
              <div>
                <p className="font-semibold uppercase text-[11px] text-muted-foreground mb-1">Implementation Guidelines</p>
                <ul className="list-disc list-inside space-y-1">{project.requirements.map((r, i) => <li key={i}>{r}</li>)}</ul>
              </div>
            )}
            {project.submission_instructions && (
              <div className="rounded-lg border bg-muted/20 p-3">
                <p className="font-semibold text-[11px] uppercase text-muted-foreground mb-1">Submission Instructions</p>
                <p className="whitespace-pre-line">{project.submission_instructions}</p>
              </div>
            )}
            {project.additional_instructions && (
              <div className="rounded-lg border bg-primary/5 border-primary/20 p-3">
                <p className="font-semibold text-[11px] uppercase text-primary mb-1">Additional HR Notes</p>
                <p className="whitespace-pre-line">{project.additional_instructions}</p>
              </div>
            )}
          </CardContent>
        </Card>

        <Card className="lg:col-span-5 shadow-card">
          <CardHeader>
            <CardTitle className="text-base flex items-center gap-2">
              <ClipboardList className="h-4 w-4 text-primary" /> Expected Deliverables Checklist
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2.5 text-xs">
            {deliverablesList.map((del) => (
              <label key={del} className="flex items-center gap-2.5 p-2 rounded-lg border bg-card cursor-pointer hover:bg-muted/30">
                <Checkbox
                  checked={Boolean(checkedDeliverables[del])}
                  onCheckedChange={(v) => setCheckedDeliverables((prev) => ({ ...prev, [del]: Boolean(v) }))}
                />
                <span className={checkedDeliverables[del] ? "line-through text-muted-foreground" : ""}>{del}</span>
              </label>
            ))}
          </CardContent>
        </Card>
      </div>

      {/* 6. REFERENCE MATERIALS */}
      {(attachments.length > 0 || (project.reference_links?.length ?? 0) > 0 || project.resource_url) && (
        <Card className="shadow-card">
          <CardHeader>
            <CardTitle className="text-base flex items-center gap-2">
              <FileText className="h-4 w-4 text-primary" /> HR Reference Materials &amp; Attachments
            </CardTitle>
          </CardHeader>
          <CardContent className="flex flex-wrap gap-2 text-xs">
            {attachments.map((att) => (
              <Button key={att.id} type="button" size="sm" variant="outline" onClick={() => openSignedAsset(att.storage_path)} className="gap-1.5 text-xs">
                <Download className="h-3.5 w-3.5" /> {att.file_name}
              </Button>
            ))}
            {(project.reference_links || (project.resource_url ? [project.resource_url] : [])).map((url) => (
              <Button key={url} asChild size="sm" variant="outline" className="gap-1.5 text-xs">
                <a href={url} target="_blank" rel="noopener noreferrer">
                  Reference Link <ExternalLink className="h-3 w-3" />
                </a>
              </Button>
            ))}
          </CardContent>
        </Card>
      )}

      {/* 7. PROJECT SUBMISSION WORKSPACE */}
      <Card className="shadow-card border-2 border-primary/25">
        <CardHeader>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <CardTitle className="text-lg">Project Deliverables Submission</CardTitle>
              <CardDescription className="text-xs">
                Upload documentation, screenshots, demonstration video, repository links, and submit for HR review.
              </CardDescription>
            </div>
            {project.submitted_at && (
              <Badge variant="outline" className="text-xs gap-1">
                <Calendar className="h-3 w-3" /> Submitted {new Date(project.submitted_at).toLocaleString("en-IN")}
              </Badge>
            )}
          </div>
        </CardHeader>

        <CardContent className="space-y-4 text-xs">
          {!canSubmit && project.submitted_at && (
            <Alert>
              <CheckCircle2 className="h-4 w-4 text-healthcare" />
              <AlertTitle className="text-xs font-semibold">Submission Locked ({timing.statusLabel})</AlertTitle>
              <AlertDescription className="text-xs">
                Duplicate submissions are locked until your HR coordinator reviews your work or grants revision permission.
              </AlertDescription>
            </Alert>
          )}

          <div className="grid md:grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label className="text-xs">GitHub Repository URL *</Label>
              <Input
                value={githubUrl}
                onChange={(e) => setGithubUrl(e.target.value)}
                placeholder="https://github.com/your-org/project-repo"
                disabled={!canSubmit}
              />
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs">Live Deployment URL</Label>
              <Input
                value={deploymentUrl}
                onChange={(e) => setDeploymentUrl(e.target.value)}
                placeholder="https://your-live-app.vercel.app"
                disabled={!canSubmit}
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <Label className="text-xs">Project Architecture &amp; Implementation Description *</Label>
            <Textarea
              rows={3}
              value={projectDescription}
              onChange={(e) => setProjectDescription(e.target.value)}
              placeholder="Explain implemented features, architecture, DB tables, and verification steps (min 20 characters)..."
              disabled={!canSubmit}
            />
          </div>

          <div className="space-y-1.5">
            <Label className="text-xs">Additional Submission Notes</Label>
            <Textarea
              rows={2}
              value={submissionNotes}
              onChange={(e) => setSubmissionNotes(e.target.value)}
              placeholder="Demo credentials, known edge cases, or reviewer instructions..."
              disabled={!canSubmit}
            />
          </div>

          {/* Structured File Uploads: README/Doc, Screenshots, Demo Video, Additional */}
          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3 pt-1">
            {/* README / Docs */}
            <div className="rounded-xl border p-3 space-y-2 bg-muted/15">
              <p className="font-semibold flex items-center gap-1.5"><FileText className="h-3.5 w-3.5 text-primary" /> README / Documentation</p>
              <input ref={docInputRef} type="file" accept=".pdf,.doc,.docx,.md,.txt" className="hidden" onChange={(e) => uploadSlot("doc", e.target.files)} />
              <Button type="button" size="sm" variant="outline" disabled={!canSubmit || uploadingSlot === "doc"} onClick={() => docInputRef.current?.click()} className="w-full h-8 text-xs gap-1">
                {uploadingSlot === "doc" ? <Loader2 className="h-3 w-3 animate-spin" /> : <FileUp className="h-3 w-3" />}
                {docFile ? "Replace Doc" : "Upload README / PDF"}
              </Button>
              {docFile && (
                <button type="button" onClick={() => openSignedAsset(docFile.path)} className="text-[11px] text-primary hover:underline truncate block w-full text-left">
                  {docFile.name}
                </button>
              )}
            </div>

            {/* Screenshots */}
            <div className="rounded-xl border p-3 space-y-2 bg-muted/15">
              <p className="font-semibold flex items-center gap-1.5"><ImageIcon className="h-3.5 w-3.5 text-primary" /> Screenshots ({screenshots.length})</p>
              <input ref={shotsInputRef} type="file" multiple accept="image/png,image/jpeg,image/webp" className="hidden" onChange={(e) => uploadSlot("screenshots", e.target.files)} />
              <Button type="button" size="sm" variant="outline" disabled={!canSubmit || uploadingSlot === "screenshots"} onClick={() => shotsInputRef.current?.click()} className="w-full h-8 text-xs gap-1">
                {uploadingSlot === "screenshots" ? <Loader2 className="h-3 w-3 animate-spin" /> : <ImageIcon className="h-3 w-3" />}
                Upload Screenshots
              </Button>
              {screenshots.map((s) => (
                <div key={s.path} className="flex items-center justify-between gap-1 text-[11px]">
                  <button type="button" onClick={() => openSignedAsset(s.path)} className="text-primary hover:underline truncate">{s.name}</button>
                  {canSubmit && (
                    <button type="button" onClick={() => setScreenshots((p) => p.filter((x) => x.path !== s.path))}>
                      <Trash2 className="h-3 w-3 text-destructive" />
                    </button>
                  )}
                </div>
              ))}
            </div>

            {/* Demonstration Video */}
            <div className="rounded-xl border p-3 space-y-2 bg-muted/15">
              <p className="font-semibold flex items-center gap-1.5"><Film className="h-3.5 w-3.5 text-primary" /> Demo Video</p>
              <input ref={videoInputRef} type="file" accept="video/mp4,video/webm" className="hidden" onChange={(e) => uploadSlot("video", e.target.files)} />
              <Button type="button" size="sm" variant="outline" disabled={!canSubmit || uploadingSlot === "video"} onClick={() => videoInputRef.current?.click()} className="w-full h-8 text-xs gap-1">
                {uploadingSlot === "video" ? <Loader2 className="h-3 w-3 animate-spin" /> : <Film className="h-3 w-3" />}
                {demoVideoFile ? "Replace Video" : "Upload Demo Video"}
              </Button>
              {demoVideoFile && (
                <button type="button" onClick={() => openSignedAsset(demoVideoFile.path)} className="text-[11px] text-primary hover:underline truncate block w-full text-left">
                  {demoVideoFile.name}
                </button>
              )}
            </div>

            {/* Additional Files */}
            <div className="rounded-xl border p-3 space-y-2 bg-muted/15">
              <p className="font-semibold flex items-center gap-1.5"><Layers className="h-3.5 w-3.5 text-primary" /> Extra Files ({additionalFiles.length})</p>
              <input ref={extraInputRef} type="file" multiple accept=".pdf,.doc,.docx,.zip,.txt,.png,.jpg" className="hidden" onChange={(e) => uploadSlot("extra", e.target.files)} />
              <Button type="button" size="sm" variant="outline" disabled={!canSubmit || uploadingSlot === "extra"} onClick={() => extraInputRef.current?.click()} className="w-full h-8 text-xs gap-1">
                {uploadingSlot === "extra" ? <Loader2 className="h-3 w-3 animate-spin" /> : <Paperclip className="h-3 w-3" />}
                Attach Supporting Files
              </Button>
              {additionalFiles.map((f) => (
                <div key={f.path} className="flex items-center justify-between gap-1 text-[11px]">
                  <button type="button" onClick={() => openSignedAsset(f.path)} className="text-primary hover:underline truncate">{f.name}</button>
                  {canSubmit && (
                    <button type="button" onClick={() => setAdditionalFiles((p) => p.filter((x) => x.path !== f.path))}>
                      <Trash2 className="h-3 w-3 text-destructive" />
                    </button>
                  )}
                </div>
              ))}
            </div>
          </div>

          {canSubmit && (
            <div className="flex flex-wrap justify-end gap-2 border-t pt-4 pr-16">
              <Button type="button" variant="outline" disabled={submitting} onClick={() => handlePersist(false)} className="gap-1.5 text-xs">
                <Save className="h-3.5 w-3.5" /> Save Draft
              </Button>
              <Button type="button" disabled={submitting} onClick={() => setConfirmOpen(true)} className="gap-1.5 text-xs">
                <Send className="h-3.5 w-3.5" /> Submit Project to HR
              </Button>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Final Submission Confirmation Modal */}
      <Dialog open={confirmOpen} onOpenChange={setConfirmOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Confirm Final Project Submission</DialogTitle>
            <DialogDescription className="text-xs">
              Submitting sends your repository, deliverables, and timestamp to your HR Coordinator for formal review.
            </DialogDescription>
          </DialogHeader>
          <div className="rounded-xl border bg-muted/20 p-3 text-xs space-y-1">
            <p><strong>Project:</strong> {project.project_title}</p>
            <p className="truncate"><strong>GitHub URL:</strong> {githubUrl || "Not provided"}</p>
            <p><strong>Files Attached:</strong> {(docFile ? 1 : 0) + screenshots.length + (demoVideoFile ? 1 : 0) + additionalFiles.length}</p>
          </div>
          <DialogFooter className="gap-2">
            <Button type="button" variant="outline" onClick={() => setConfirmOpen(false)} disabled={submitting}>
              Cancel
            </Button>
            <Button type="button" onClick={() => handlePersist(true)} disabled={submitting} className="gap-1.5">
              {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
              Confirm Submission
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
};
