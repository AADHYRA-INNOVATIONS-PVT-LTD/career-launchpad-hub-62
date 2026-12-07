import { useCallback, useEffect, useRef, useState } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import {
  Briefcase,
  Calendar,
  CheckCircle2,
  Clock,
  Copy,
  ExternalLink,
  FileUp,
  FolderGit2,
  Loader2,
  Paperclip,
  Send,
  Trash2,
} from "lucide-react";
import { toast } from "sonner";
import {
  createSupportingFileSignedUrl,
  fetchHrAssignedProjectsForIntern,
  submitHrAssignedProject,
  uploadSoftwareTaskSupportingFile,
} from "@/lib/softwareTasksDb";
import type { HrAssignedProject, SoftwareTaskSupportingFile } from "@/types/internship";

interface HrAssignedProjectsPanelProps {
  userId: string;
  internCode: string | null;
}

const getDeadlineBadge = (deadlineIso: string, status: HrAssignedProject["status"]) => {
  if (status === "approved") {
    return <Badge className="bg-healthcare text-white">Approved</Badge>;
  }
  const msLeft = new Date(deadlineIso).getTime() - Date.now();
  const daysLeft = Math.ceil(msLeft / (1000 * 60 * 60 * 24));
  if (msLeft < 0) {
    return (
      <Badge variant="destructive" className="gap-1">
        <Clock className="h-3 w-3" /> Overdue ({new Date(deadlineIso).toLocaleDateString("en-IN")})
      </Badge>
    );
  }
  return (
    <Badge variant="outline" className="border-amber-400 text-amber-700 bg-amber-50/70 gap-1">
      <Clock className="h-3 w-3" /> Due {new Date(deadlineIso).toLocaleDateString("en-IN")} ({daysLeft}d left)
    </Badge>
  );
};

export const HrAssignedProjectsPanel = ({ userId, internCode }: HrAssignedProjectsPanelProps) => {
  const [loading, setLoading] = useState(true);
  const [projects, setProjects] = useState<HrAssignedProject[]>([]);
  const [loadNotice, setLoadNotice] = useState<string | null>(null);
  const [submittingId, setSubmittingId] = useState<string | null>(null);
  const [uploadingId, setUploadingId] = useState<string | null>(null);
  const fileRefs = useRef<Record<string, HTMLInputElement | null>>({});

  const [drafts, setDrafts] = useState<
    Record<
      string,
      {
        githubUrl: string;
        liveUrl: string;
        docUrl: string;
        notes: string;
        files: SoftwareTaskSupportingFile[];
      }
    >
  >({});

  const loadProjects = useCallback(async () => {
    setLoading(true);
    setLoadNotice(null);
    try {
      const rows = await fetchHrAssignedProjectsForIntern(userId, internCode);
      setProjects(rows);
      const nextDrafts: typeof drafts = {};
      for (const p of rows) {
        nextDrafts[p.id] = {
          githubUrl: p.submission_github_url || "",
          liveUrl: p.submission_live_url || "",
          docUrl: p.submission_doc_url || "",
          notes: p.submission_notes || "",
          files: p.supporting_files || [],
        };
      }
      setDrafts(nextDrafts);
    } catch (err) {
      setLoadNotice(
        err instanceof Error
          ? err.message
          : "HR assigned projects table is not initialized yet.",
      );
      setProjects([]);
    } finally {
      setLoading(false);
    }
  }, [userId, internCode]);

  useEffect(() => {
    void loadProjects();
  }, [loadProjects]);

  const copyInternCode = async () => {
    if (!internCode) return;
    try {
      await navigator.clipboard.writeText(internCode);
      toast.success(`Copied your unique Intern ID: ${internCode}`);
    } catch {
      toast.info(`Your Unique Intern ID: ${internCode}`);
    }
  };

  const handleFileUpload = async (projectId: string, selectedFiles: FileList | null) => {
    if (!selectedFiles || selectedFiles.length === 0) return;
    setUploadingId(projectId);
    try {
      const uploaded: SoftwareTaskSupportingFile[] = [];
      for (const file of Array.from(selectedFiles)) {
        const meta = await uploadSoftwareTaskSupportingFile(userId, 0, file);
        uploaded.push(meta);
      }
      setDrafts((prev) => ({
        ...prev,
        [projectId]: {
          ...(prev[projectId] || { githubUrl: "", liveUrl: "", docUrl: "", notes: "", files: [] }),
          files: [...(prev[projectId]?.files || []), ...uploaded],
        },
      }));
      toast.success(`${uploaded.length} supporting file${uploaded.length > 1 ? "s" : ""} attached.`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "File upload failed");
    } finally {
      setUploadingId(null);
      const el = fileRefs.current[projectId];
      if (el) el.value = "";
    }
  };

  const handleSubmitProject = async (project: HrAssignedProject) => {
    const draft = drafts[project.id] || { githubUrl: "", liveUrl: "", docUrl: "", notes: "", files: [] };
    setSubmittingId(project.id);
    try {
      await submitHrAssignedProject({
        projectId: project.id,
        userId,
        githubUrl: draft.githubUrl,
        liveUrl: draft.liveUrl,
        docUrl: draft.docUrl,
        notes: draft.notes,
        supportingFiles: draft.files,
      });
      toast.success(`Submitted "${project.project_title}" for HR deadline review!`);
      await loadProjects();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Please enter a valid GitHub URL and description (20+ chars).");
    } finally {
      setSubmittingId(null);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-48">
        <Loader2 className="h-7 w-7 animate-spin text-primary" />
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {/* Unique ID Connection Card */}
      <Card className="shadow-card border-primary/25 bg-primary/5">
        <CardContent className="p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <p className="text-sm font-semibold flex items-center gap-2">
              <Briefcase className="h-4 w-4 text-primary" /> HR Coordinator Project Assignment Channel
            </p>
            <p className="text-xs text-muted-foreground">
              Your HR coordinator assigns particular projects directly to your <strong>Unique Software Intern ID</strong> with a fixed submission deadline.
            </p>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <Badge variant="outline" className="bg-background px-3 py-1.5 font-mono text-xs border-primary/30">
              Unique ID: {internCode || "Pending Assignment"}
            </Badge>
            {internCode && (
              <Button size="sm" variant="outline" onClick={copyInternCode} className="gap-1.5 h-8">
                <Copy className="h-3.5 w-3.5" /> Copy ID
              </Button>
            )}
          </div>
        </CardContent>
      </Card>

      {loadNotice && (
        <Alert>
          <AlertTitle className="text-sm">HR Assigned Projects Schema Notice</AlertTitle>
          <AlertDescription className="text-xs text-muted-foreground">
            {loadNotice}
          </AlertDescription>
        </Alert>
      )}

      {projects.length === 0 ? (
        <Card className="shadow-card border-dashed">
          <CardContent className="py-12 text-center space-y-2">
            <FolderGit2 className="h-12 w-12 mx-auto text-primary/40" />
            <h3 className="font-heading text-lg font-semibold">No Project Assigned by HR Yet</h3>
            <p className="text-sm text-muted-foreground max-w-md mx-auto">
              Once an HR coordinator assigns a project to your Unique Intern ID{" "}
              <strong className="font-mono">{internCode || "ADH-SW"}</strong>, it will appear here with the deadline and submission form.
            </p>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-5">
          {projects.map((proj) => {
            const draft = drafts[proj.id] || { githubUrl: "", liveUrl: "", docUrl: "", notes: "", files: [] };
            const isApproved = proj.status === "approved";
            return (
              <Card key={proj.id} className={`shadow-card ${isApproved ? "border-healthcare/40" : "border-2 border-primary/30"}`}>
                <CardHeader>
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <Badge variant="secondary" className="font-mono text-xs">
                          Assigned to {proj.intern_code}
                        </Badge>
                        {proj.hr_reference_code && (
                          <Badge variant="outline" className="font-mono text-xs">
                            HR Ref: {proj.hr_reference_code}
                          </Badge>
                        )}
                        {getDeadlineBadge(proj.deadline, proj.status)}
                      </div>
                      <CardTitle className="text-lg pt-1">{proj.project_title}</CardTitle>
                      <CardDescription className="text-xs flex flex-wrap items-center gap-3">
                        <span>Assigned by: <strong>{proj.assigned_by_name || "HR Coordinator"}</strong></span>
                        <span className="inline-flex items-center gap-1">
                          <Calendar className="h-3 w-3" /> Assigned {new Date(proj.assigned_at).toLocaleDateString("en-IN")}
                        </span>
                      </CardDescription>
                    </div>
                    <Badge
                      className={
                        isApproved
                          ? "bg-healthcare text-white capitalize"
                          : proj.status === "revision_requested"
                          ? "bg-amber-100 text-amber-800 capitalize"
                          : "capitalize"
                      }
                      variant={proj.status === "submitted" ? "default" : "outline"}
                    >
                      {proj.status.replace("_", " ")}
                    </Badge>
                  </div>
                </CardHeader>

                <CardContent className="space-y-5">
                  <div className="rounded-xl border bg-muted/30 p-4 space-y-3 text-sm">
                    <p className="text-muted-foreground leading-relaxed">{proj.project_description}</p>

                    {proj.technologies.length > 0 && (
                      <div className="flex flex-wrap gap-1.5">
                        {proj.technologies.map((t) => (
                          <Badge key={t} variant="secondary" className="text-[11px]">{t}</Badge>
                        ))}
                      </div>
                    )}

                    {proj.requirements.length > 0 && (
                      <div>
                        <p className="text-xs font-semibold mb-1">HR Requirements Checklist:</p>
                        <ul className="space-y-1 text-xs text-muted-foreground list-disc list-inside">
                          {proj.requirements.map((req, idx) => (
                            <li key={idx}>{req}</li>
                          ))}
                        </ul>
                      </div>
                    )}

                    {proj.resource_url && (
                      <Button asChild size="sm" variant="outline" className="gap-1.5 h-8 text-xs">
                        <a href={proj.resource_url} target="_blank" rel="noopener noreferrer">
                          Open HR Brief / Specs <ExternalLink className="h-3 w-3" />
                        </a>
                      </Button>
                    )}
                  </div>

                  {proj.hr_feedback && (
                    <Alert className="border-primary/25 bg-primary/5">
                      <CheckCircle2 className="h-4 w-4 text-primary" />
                      <AlertTitle className="text-xs font-semibold">HR Review Feedback</AlertTitle>
                      <AlertDescription className="text-xs">{proj.hr_feedback}</AlertDescription>
                    </Alert>
                  )}

                  {/* Submission Form */}
                  <div className="rounded-xl border p-4 bg-card space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <h4 className="font-semibold text-sm">Submit Before HR Deadline</h4>
                      {proj.submitted_at && (
                        <span className="text-xs text-muted-foreground">
                          Submitted: {new Date(proj.submitted_at).toLocaleString("en-IN")}
                        </span>
                      )}
                    </div>

                    <div className="grid md:grid-cols-2 gap-3">
                      <div>
                        <Label className="text-xs">GitHub Repository URL *</Label>
                        <Input
                          value={draft.githubUrl}
                          onChange={(e) =>
                            setDrafts((prev) => ({
                              ...prev,
                              [proj.id]: { ...draft, githubUrl: e.target.value },
                            }))
                          }
                          placeholder="https://github.com/..."
                          className="mt-1"
                          disabled={isApproved}
                        />
                      </div>
                      <div>
                        <Label className="text-xs">Live Deployment URL</Label>
                        <Input
                          value={draft.liveUrl}
                          onChange={(e) =>
                            setDrafts((prev) => ({
                              ...prev,
                              [proj.id]: { ...draft, liveUrl: e.target.value },
                            }))
                          }
                          placeholder="https://your-demo.vercel.app"
                          className="mt-1"
                          disabled={isApproved}
                        />
                      </div>
                    </div>

                    <div>
                      <Label className="text-xs">Documentation URL</Label>
                      <Input
                        value={draft.docUrl}
                        onChange={(e) =>
                          setDrafts((prev) => ({
                            ...prev,
                            [proj.id]: { ...draft, docUrl: e.target.value },
                          }))
                        }
                        placeholder="https://..."
                        className="mt-1"
                        disabled={isApproved}
                      />
                    </div>

                    <div>
                      <Label className="text-xs">Implementation Summary &amp; Notes *</Label>
                      <Textarea
                        rows={3}
                        value={draft.notes}
                        onChange={(e) =>
                          setDrafts((prev) => ({
                            ...prev,
                            [proj.id]: { ...draft, notes: e.target.value },
                          }))
                        }
                        placeholder="Describe features delivered, DB/API setup, and testing steps (min 20 characters)..."
                        className="mt-1"
                        disabled={isApproved}
                      />
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        {!isApproved && (
                          <>
                            <input
                              ref={(el) => {
                                fileRefs.current[proj.id] = el;
                              }}
                              type="file"
                              multiple
                              className="hidden"
                              onChange={(e) => handleFileUpload(proj.id, e.target.files)}
                            />
                            <Button
                              type="button"
                              size="sm"
                              variant="outline"
                              disabled={uploadingId === proj.id}
                              onClick={() => fileRefs.current[proj.id]?.click()}
                              className="gap-1.5"
                            >
                              {uploadingId === proj.id ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <FileUp className="h-3.5 w-3.5" />}
                              Attach Supporting File
                            </Button>
                          </>
                        )}
                      </div>

                      {!isApproved && (
                        <Button
                          size="sm"
                          disabled={submittingId === proj.id || uploadingId === proj.id}
                          onClick={() => handleSubmitProject(proj)}
                          className="gap-1.5"
                        >
                          {submittingId === proj.id ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
                          {proj.submitted_at ? "Update Project Submission" : "Submit HR Assigned Project"}
                        </Button>
                      )}
                    </div>

                    {draft.files.length > 0 && (
                      <div className="space-y-1.5 pt-1">
                        {draft.files.map((f) => (
                          <div key={f.path} className="flex items-center justify-between rounded-lg border px-3 py-1.5 text-xs">
                            <button
                              type="button"
                              className="flex items-center gap-2 text-primary hover:underline truncate"
                              onClick={async () => {
                                try {
                                  const url = await createSupportingFileSignedUrl(f.path);
                                  window.open(url, "_blank", "noopener,noreferrer");
                                } catch (err) {
                                  toast.error(err instanceof Error ? err.message : "Could not open file");
                                }
                              }}
                            >
                              <Paperclip className="h-3.5 w-3.5 shrink-0" />
                              <span className="truncate">{f.name}</span>
                            </button>
                            {!isApproved && (
                              <button
                                type="button"
                                className="text-muted-foreground hover:text-destructive p-1"
                                onClick={() =>
                                  setDrafts((prev) => ({
                                    ...prev,
                                    [proj.id]: { ...draft, files: draft.files.filter((x) => x.path !== f.path) },
                                  }))
                                }
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            )}
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
};
