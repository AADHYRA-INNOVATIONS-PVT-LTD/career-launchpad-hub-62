import { useEffect, useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import {
  Ban,
  CalendarClock,
  CheckCircle2,
  Clock,
  Download,
  ExternalLink,
  Eye,
  Film,
  History,
  Image as ImageIcon,
  Loader2,
  Paperclip,
  RotateCcw,
  Save,
  XCircle,
} from "lucide-react";
import { toast } from "sonner";
import { evaluateHrProjectDeadline } from "@/lib/hrProjectLifecycle";
import {
  createHrProjectAssetSignedUrl,
  formatReadableDbError,
  reviewHrAssignedProject,
  updateHrAssignmentDeadlineOrCancel,
  type EnrichedHrAssignedProject,
} from "@/lib/hrSoftwareProjectsDb";

interface HrProjectReviewDialogProps {
  item: EnrichedHrAssignedProject | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  reviewerId: string;
  reviewerName: string;
  onUpdated: () => Promise<void>;
}

export const HrProjectReviewDialog = ({
  item,
  open,
  onOpenChange,
  reviewerId,
  reviewerName,
  onUpdated,
}: HrProjectReviewDialogProps) => {
  const [feedback, setFeedback] = useState("");
  const [revisionInstructions, setRevisionInstructions] = useState("");
  const [allowResubmission, setAllowResubmission] = useState(true);
  const [newDeadline, setNewDeadline] = useState("");
  const [newAdditionalNote, setNewAdditionalNote] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [videoSignedUrl, setVideoSignedUrl] = useState<string | null>(null);
  const [screenshotUrls, setScreenshotUrls] = useState<Record<string, string>>({});
  const [loadingMedia, setLoadingMedia] = useState(false);

  useEffect(() => {
    if (!item || !open) return;
    setFeedback(item.project.hr_feedback || "");
    setRevisionInstructions(item.project.revision_instructions || "");
    setAllowResubmission(Boolean(item.project.allow_resubmission));
    setNewDeadline(item.project.deadline ? item.project.deadline.slice(0, 16) : "");
    setNewAdditionalNote(item.project.additional_instructions || "");
    setVideoSignedUrl(null);
    setScreenshotUrls({});
  }, [item, open]);

  if (!item) return null;
  const { project, attachments, detailedSubmission, reviews, history } = item;
  const timing = evaluateHrProjectDeadline(project);

  const openAsset = async (path: string) => {
    try {
      const url = await createHrProjectAssetSignedUrl(path);
      window.open(url, "_blank", "noopener,noreferrer");
    } catch (err) {
      toast.error(formatReadableDbError(err, "Could not open attachment."));
    }
  };

  const loadSubmissionMedia = async () => {
    setLoadingMedia(true);
    try {
      if (detailedSubmission?.demonstration_video_path) {
        const vUrl = await createHrProjectAssetSignedUrl(detailedSubmission.demonstration_video_path);
        setVideoSignedUrl(vUrl);
      }
      if (detailedSubmission?.screenshots?.length) {
        const entries = await Promise.all(
          detailedSubmission.screenshots.map(async (s) => [s.path, await createHrProjectAssetSignedUrl(s.path)] as const),
        );
        setScreenshotUrls(Object.fromEntries(entries));
      }
    } catch (err) {
      toast.error(formatReadableDbError(err, "Failed to load signed submission media."));
    } finally {
      setLoadingMedia(false);
    }
  };

  const handleReviewAction = async (status: "under_review" | "approved" | "rejected" | "revision_requested") => {
    if ((status === "revision_requested" || status === "rejected") && !feedback.trim()) {
      toast.error("Please add review feedback before requesting revisions or rejecting.");
      return;
    }
    setSubmitting(true);
    try {
      await reviewHrAssignedProject({
        project,
        submissionId: detailedSubmission?.id ?? null,
        reviewerId,
        reviewerName,
        reviewStatus: status,
        feedback: feedback || `Project marked ${status.replace(/_/g, " ")}.`,
        revisionInstructions,
        allowResubmission: status === "revision_requested" ? true : allowResubmission,
      });
      toast.success(`Project updated to ${status.replace(/_/g, " ").toUpperCase()}. Candidate notified.`);
      await onUpdated();
      onOpenChange(false);
    } catch (err) {
      toast.error(formatReadableDbError(err, "Could not save review decision."));
    } finally {
      setSubmitting(false);
    }
  };

  const handleSaveDeadlineOrCancel = async (cancel = false) => {
    setSubmitting(true);
    try {
      await updateHrAssignmentDeadlineOrCancel({
        project,
        changedBy: reviewerId,
        changedByName: reviewerName,
        newDeadlineIso: newDeadline ? new Date(newDeadline).toISOString() : undefined,
        newAdditionalInstructions: newAdditionalNote,
        cancel,
      });
      toast.success(cancel ? "Assignment cancelled cleanly (history preserved)." : "Deadline & instructions updated. Candidate notified.");
      await onUpdated();
      if (cancel) onOpenChange(false);
    } catch (err) {
      toast.error(formatReadableDbError(err, "Could not update assignment."));
    } finally {
      setSubmitting(false);
    }
  };

  const githubUrl = detailedSubmission?.github_url || project.submission_github_url;
  const liveUrl = detailedSubmission?.deployment_url || project.submission_live_url;
  const description = detailedSubmission?.project_description || project.submission_notes;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-4xl max-h-[92vh] overflow-y-auto">
        <DialogHeader>
          <div className="flex flex-wrap items-center gap-2 mb-1">
            {project.project_code && <Badge variant="secondary" className="font-mono">{project.project_code}</Badge>}
            <Badge variant="outline" className="font-mono">{project.intern_code}</Badge>
            <Badge className={timing.effectiveStatus === "approved" ? "bg-healthcare text-white" : ""}>
              {timing.statusLabel}
            </Badge>
          </div>
          <DialogTitle className="text-xl">{project.project_title}</DialogTitle>
          <DialogDescription className="text-xs">
            Candidate: <strong>{project.candidate_name_snapshot || project.intern_code}</strong>{" "}
            {project.candidate_email_snapshot ? `(${project.candidate_email_snapshot})` : ""} · Deadline:{" "}
            {new Date(project.deadline).toLocaleString("en-IN")} ({timing.countdownText})
          </DialogDescription>
        </DialogHeader>

        <Tabs defaultValue="submission" className="space-y-4">
          <TabsList className="flex flex-wrap h-auto gap-1">
            <TabsTrigger value="submission" className="text-xs gap-1.5">
              <Eye className="h-3.5 w-3.5" /> Submission &amp; Review
            </TabsTrigger>
            <TabsTrigger value="deadline" className="text-xs gap-1.5">
              <CalendarClock className="h-3.5 w-3.5" /> Deadline &amp; Instructions
            </TabsTrigger>
            <TabsTrigger value="history" className="text-xs gap-1.5">
              <History className="h-3.5 w-3.5" /> Change History ({history.length})
            </TabsTrigger>
          </TabsList>

          {/* SUBMISSION & REVIEW TAB */}
          <TabsContent value="submission" className="space-y-4">
            {!project.submitted_at && !githubUrl ? (
              <div className="rounded-xl border border-dashed p-6 text-center text-xs text-muted-foreground space-y-1">
                <Clock className="h-7 w-7 mx-auto opacity-50" />
                <p className="font-semibold text-sm text-foreground">No Candidate Submission Yet</p>
                <p>The Software Intern has not submitted their GitHub repository or deliverables yet.</p>
              </div>
            ) : (
              <div className="rounded-xl border p-4 space-y-3 bg-muted/15 text-xs">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap gap-2">
                    {githubUrl && (
                      <Button asChild size="sm" variant="outline" className="h-8 text-xs gap-1.5">
                        <a href={githubUrl} target="_blank" rel="noopener noreferrer">
                          GitHub Repo <ExternalLink className="h-3 w-3" />
                        </a>
                      </Button>
                    )}
                    {liveUrl && (
                      <Button asChild size="sm" variant="outline" className="h-8 text-xs gap-1.5">
                        <a href={liveUrl} target="_blank" rel="noopener noreferrer">
                          Live Deployment <ExternalLink className="h-3 w-3" />
                        </a>
                      </Button>
                    )}
                    {detailedSubmission?.documentation_path && (
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        className="h-8 text-xs gap-1.5"
                        onClick={() => openAsset(detailedSubmission.documentation_path!)}
                      >
                        <Download className="h-3 w-3" /> {detailedSubmission.documentation_name || "Documentation"}
                      </Button>
                    )}
                  </div>
                  <Badge variant={timing.submittedOnTime ? "default" : "destructive"} className="text-[10px]">
                    {timing.submittedOnTime ? "Submitted On Time" : "Submitted Late"}
                  </Badge>
                </div>

                {description && (
                  <div className="rounded-lg border bg-card p-3 space-y-1">
                    <p className="font-semibold text-muted-foreground uppercase text-[10px]">Candidate Description &amp; Notes</p>
                    <p className="whitespace-pre-line leading-relaxed">{description}</p>
                  </div>
                )}

                {(detailedSubmission?.demonstration_video_path || (detailedSubmission?.screenshots?.length ?? 0) > 0) && (
                  <div className="space-y-2 pt-1">
                    {!videoSignedUrl && Object.keys(screenshotUrls).length === 0 ? (
                      <Button type="button" size="sm" variant="secondary" onClick={loadSubmissionMedia} disabled={loadingMedia} className="gap-1.5 text-xs">
                        {loadingMedia ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Film className="h-3.5 w-3.5" />}
                        Load Screenshots &amp; Demo Video Preview
                      </Button>
                    ) : (
                      <div className="space-y-3">
                        {videoSignedUrl && (
                          <div className="space-y-1">
                            <p className="font-semibold flex items-center gap-1.5"><Film className="h-3.5 w-3.5 text-primary" /> Demonstration Video</p>
                            <video src={videoSignedUrl} controls className="w-full max-h-64 rounded-lg bg-black border" />
                          </div>
                        )}
                        {Object.entries(screenshotUrls).length > 0 && (
                          <div className="space-y-1">
                            <p className="font-semibold flex items-center gap-1.5"><ImageIcon className="h-3.5 w-3.5 text-primary" /> Uploaded Screenshots</p>
                            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                              {Object.entries(screenshotUrls).map(([p, u]) => (
                                <a key={p} href={u} target="_blank" rel="noopener noreferrer" className="block rounded-lg overflow-hidden border hover:opacity-90">
                                  <img src={u} alt="Submission screenshot" className="h-28 w-full object-cover" />
                                </a>
                              ))}
                            </div>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                )}

                {project.supporting_files?.length > 0 && (
                  <div className="space-y-1">
                    <p className="font-semibold text-[11px] text-muted-foreground">Submitted Files:</p>
                    <div className="flex flex-wrap gap-1.5">
                      {project.supporting_files.map((f) => (
                        <Button key={f.path} type="button" size="sm" variant="outline" className="h-7 text-[11px] gap-1" onClick={() => openAsset(f.path)}>
                          <Paperclip className="h-3 w-3" /> {f.name}
                        </Button>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* HR Reference Attachments Recap */}
            {attachments.length > 0 && (
              <div className="rounded-xl border p-3 text-xs space-y-1.5">
                <p className="font-semibold">HR Reference Attachments ({attachments.length})</p>
                <div className="flex flex-wrap gap-1.5">
                  {attachments.map((att) => (
                    <Button key={att.id} type="button" size="sm" variant="outline" className="h-7 text-[11px] gap-1" onClick={() => openAsset(att.storage_path)}>
                      <Download className="h-3 w-3" /> {att.file_name}
                    </Button>
                  ))}
                </div>
              </div>
            )}

            {/* Review Decision Form */}
            <div className="rounded-xl border p-4 space-y-3 bg-card text-xs">
              <p className="font-semibold text-sm">HR Coordinator Review &amp; Decision</p>
              <div className="space-y-1.5">
                <Label className="text-xs">Review Feedback *</Label>
                <Textarea
                  rows={3}
                  value={feedback}
                  onChange={(e) => setFeedback(e.target.value)}
                  placeholder="Provide detailed feedback on code quality, functionality, and UI..."
                  className="text-xs"
                />
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs">Revision Instructions (optional, shown prominently on revision request)</Label>
                <Textarea
                  rows={2}
                  value={revisionInstructions}
                  onChange={(e) => setRevisionInstructions(e.target.value)}
                  placeholder="Specific items to fix before re-submitting..."
                  className="text-xs"
                />
              </div>
              <label className="flex items-center gap-2 cursor-pointer">
                <Checkbox checked={allowResubmission} onCheckedChange={(v) => setAllowResubmission(Boolean(v))} />
                <span>Permit candidate resubmission after this review</span>
              </label>

              <div className="flex flex-wrap gap-2 pt-1">
                <Button type="button" size="sm" variant="outline" disabled={submitting} onClick={() => handleReviewAction("under_review")} className="text-xs">
                  Mark Under Review
                </Button>
                <Button type="button" size="sm" disabled={submitting} onClick={() => handleReviewAction("approved")} className="text-xs gap-1 bg-healthcare hover:bg-healthcare/90 text-white">
                  <CheckCircle2 className="h-3.5 w-3.5" /> Approve Project
                </Button>
                <Button type="button" size="sm" variant="secondary" disabled={submitting} onClick={() => handleReviewAction("revision_requested")} className="text-xs gap-1">
                  <RotateCcw className="h-3.5 w-3.5" /> Request Revision
                </Button>
                <Button type="button" size="sm" variant="destructive" disabled={submitting} onClick={() => handleReviewAction("rejected")} className="text-xs gap-1">
                  <XCircle className="h-3.5 w-3.5" /> Reject
                </Button>
              </div>
            </div>

            {reviews.length > 0 && (
              <div className="space-y-2 text-xs">
                <p className="font-semibold">Previous Review Log</p>
                {reviews.map((rv) => (
                  <div key={rv.id} className="rounded-lg border p-2.5 bg-muted/20 space-y-0.5">
                    <div className="flex justify-between">
                      <Badge variant="outline" className="capitalize text-[10px]">{rv.review_status.replace(/_/g, " ")}</Badge>
                      <span className="text-[11px] text-muted-foreground">{new Date(rv.reviewed_at).toLocaleString("en-IN")}</span>
                    </div>
                    <p>{rv.feedback}</p>
                  </div>
                ))}
              </div>
            )}
          </TabsContent>

          {/* DEADLINE & CANCEL TAB */}
          <TabsContent value="deadline" className="space-y-4 text-xs">
            <div className="rounded-xl border p-4 space-y-3">
              <div className="space-y-1.5">
                <Label className="text-xs">Update Submission Deadline</Label>
                <Input type="datetime-local" value={newDeadline} onChange={(e) => setNewDeadline(e.target.value)} className="text-xs" />
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs">Update Additional HR Instructions</Label>
                <Textarea rows={3} value={newAdditionalNote} onChange={(e) => setNewAdditionalNote(e.target.value)} className="text-xs" />
              </div>
              <div className="flex flex-wrap justify-between gap-2 pt-2">
                <Button
                  type="button"
                  size="sm"
                  variant="destructive"
                  disabled={submitting || project.status === "cancelled"}
                  onClick={() => handleSaveDeadlineOrCancel(true)}
                  className="gap-1.5 text-xs"
                >
                  <Ban className="h-3.5 w-3.5" /> Cancel Assignment
                </Button>
                <Button type="button" size="sm" disabled={submitting} onClick={() => handleSaveDeadlineOrCancel(false)} className="gap-1.5 text-xs">
                  <Save className="h-3.5 w-3.5" /> Save Deadline &amp; Notify Candidate
                </Button>
              </div>
            </div>
          </TabsContent>

          {/* AUDIT HISTORY TAB */}
          <TabsContent value="history" className="space-y-2 text-xs">
            {history.length === 0 ? (
              <p className="text-muted-foreground text-center py-6">No modification history recorded yet.</p>
            ) : (
              history.map((h) => (
                <div key={h.id} className="rounded-lg border p-3 bg-muted/15 space-y-1">
                  <div className="flex items-center justify-between">
                    <Badge variant="outline" className="font-mono text-[10px]">{h.change_type}</Badge>
                    <span className="text-[11px] text-muted-foreground">
                      {h.changed_by_name || "System"} · {new Date(h.created_at).toLocaleString("en-IN")}
                    </span>
                  </div>
                  <pre className="text-[11px] font-mono text-muted-foreground overflow-x-auto">
                    {JSON.stringify(h.new_values)}
                  </pre>
                </div>
              ))
            )}
          </TabsContent>
        </Tabs>
      </DialogContent>
    </Dialog>
  );
};
