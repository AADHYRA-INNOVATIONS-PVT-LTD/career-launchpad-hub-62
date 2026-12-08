import { useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { CheckCircle2, FileUp, Loader2, Paperclip, Send, Trash2 } from "lucide-react";
import { toast } from "sonner";
import {
  createSupportingFileSignedUrl,
  softwareTaskSubmissionSchema,
  uploadSoftwareTaskSupportingFile,
  upsertCandidateSoftwareTaskSubmission,
} from "@/lib/softwareTasksDb";
import type {
  SoftwareTask,
  SoftwareTaskAssignment,
  SoftwareTaskSubmission,
  SoftwareTaskSupportingFile,
} from "@/types/internship";

interface SoftwareTaskSubmissionFormProps {
  userId: string;
  internshipId: string;
  task: SoftwareTask;
  assignment: SoftwareTaskAssignment;
  existingSubmission: SoftwareTaskSubmission | null;
  onSubmitted: (submission: SoftwareTaskSubmission) => void | Promise<void>;
}

export const SoftwareTaskSubmissionForm = ({
  userId,
  internshipId,
  task,
  assignment,
  existingSubmission,
  onSubmitted,
}: SoftwareTaskSubmissionFormProps) => {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [githubRepoUrl, setGithubRepoUrl] = useState(existingSubmission?.github_repo_url ?? "");
  const [liveDeploymentUrl, setLiveDeploymentUrl] = useState(existingSubmission?.live_deployment_url ?? "");
  const [projectDescription, setProjectDescription] = useState(existingSubmission?.project_description ?? "");
  const [technicalDocUrl, setTechnicalDocUrl] = useState(existingSubmission?.technical_doc_url ?? "");
  const [additionalComments, setAdditionalComments] = useState(existingSubmission?.additional_comments ?? "");
  const [files, setFiles] = useState<SoftwareTaskSupportingFile[]>(existingSubmission?.supporting_files ?? []);
  const [uploading, setUploading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [formErrors, setFormErrors] = useState<Record<string, string>>({});

  const isProjectStage = task.task_number >= 5 || Boolean(task.assessment_payload?.is_project_stage);
  const isLockedSubmitted = existingSubmission?.status === "approved" || assignment.status === "completed";

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const selected = Array.from(e.target.files || []);
    if (selected.length === 0) return;

    setUploading(true);
    try {
      const uploaded: SoftwareTaskSupportingFile[] = [];
      for (const file of selected) {
        const meta = await uploadSoftwareTaskSupportingFile(userId, task.task_number, file);
        uploaded.push(meta);
      }
      setFiles((prev) => [...prev, ...uploaded]);
      toast.success(`${uploaded.length} supporting file${uploaded.length > 1 ? "s" : ""} uploaded.`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "File upload failed");
    } finally {
      setUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  };

  const handleDownloadFile = async (file: SoftwareTaskSupportingFile) => {
    try {
      const url = await createSupportingFileSignedUrl(file.path);
      window.open(url, "_blank", "noopener,noreferrer");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not open file");
    }
  };

  const handleRemoveFile = (path: string) => {
    setFiles((prev) => prev.filter((f) => f.path !== path));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormErrors({});

    const parsed = softwareTaskSubmissionSchema.safeParse({
      github_repo_url: githubRepoUrl,
      live_deployment_url: liveDeploymentUrl,
      project_description: projectDescription,
      technical_doc_url: technicalDocUrl,
      additional_comments: additionalComments,
    });

    if (!parsed.success) {
      const fieldErrors: Record<string, string> = {};
      for (const issue of parsed.error.issues) {
        const key = String(issue.path[0] || "form");
        fieldErrors[key] = issue.message;
      }
      setFormErrors(fieldErrors);
      toast.error(parsed.error.issues[0]?.message || "Please check submission fields");
      return;
    }

    setSubmitting(true);
    try {
      const saved = await upsertCandidateSoftwareTaskSubmission({
        assignmentId: assignment.id,
        internshipId,
        userId,
        taskId: task.id,
        taskNumber: task.task_number,
        form: parsed.data,
        supportingFiles: files,
      });
      toast.success(`Task 0${task.task_number} submitted successfully!`);
      await onSubmitted(saved);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to submit task");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      {existingSubmission && (
        <Alert className="border-primary/25 bg-primary/5">
          <CheckCircle2 className="h-4 w-4 text-primary" />
          <AlertDescription className="text-xs flex flex-wrap items-center justify-between gap-2">
            <span>
              <strong>Last Submitted:</strong>{" "}
              {new Date(existingSubmission.submitted_at).toLocaleString("en-IN")} · Status:{" "}
              <span className="capitalize font-medium">{existingSubmission.status.replace("_", " ")}</span>
            </span>
            {existingSubmission.updated_at && (
              <span className="text-muted-foreground">
                Updated: {new Date(existingSubmission.updated_at).toLocaleString("en-IN")}
              </span>
            )}
          </AlertDescription>
        </Alert>
      )}

      <div className="grid md:grid-cols-2 gap-4">
        <div>
          <Label htmlFor="sw-github-url">
            {isProjectStage ? "GitHub Repository URL *" : "Solution GitHub Repository / Gist URL *"}
          </Label>
          <Input
            id="sw-github-url"
            value={githubRepoUrl}
            onChange={(e) => setGithubRepoUrl(e.target.value)}
            placeholder={
              isProjectStage
                ? "https://github.com/username/project-repo"
                : "https://github.com/username/aadhyra-stage-submission"
            }
            className="mt-1"
            disabled={isLockedSubmitted}
          />
          {formErrors.github_repo_url && (
            <p className="text-xs text-destructive mt-1">{formErrors.github_repo_url}</p>
          )}
        </div>

        <div>
          <Label htmlFor="sw-live-url">
            {isProjectStage ? "Live Deployment / Demo Video URL" : "Sandbox / Fiddle / Postman Link (Optional)"}
          </Label>
          <Input
            id="sw-live-url"
            value={liveDeploymentUrl}
            onChange={(e) => setLiveDeploymentUrl(e.target.value)}
            placeholder={
              isProjectStage
                ? "https://your-project.vercel.app or demo video link"
                : "https://dbfiddle.uk/... or Replit / Postman link (optional)"
            }
            className="mt-1"
            disabled={isLockedSubmitted}
          />
          {formErrors.live_deployment_url && (
            <p className="text-xs text-destructive mt-1">{formErrors.live_deployment_url}</p>
          )}
        </div>
      </div>

      <div>
        <Label htmlFor="sw-doc-url">
          {isProjectStage
            ? "Technical Documentation & Demo Video URL"
            : "Technical Report / Complexity / Audit Document URL (Optional)"}
        </Label>
        <Input
          id="sw-doc-url"
          value={technicalDocUrl}
          onChange={(e) => setTechnicalDocUrl(e.target.value)}
          placeholder="https://github.com/.../blob/main/README.md or report link"
          className="mt-1"
          disabled={isLockedSubmitted}
        />
        {formErrors.technical_doc_url && (
          <p className="text-xs text-destructive mt-1">{formErrors.technical_doc_url}</p>
        )}
      </div>

      <div>
        <Label htmlFor="sw-proj-desc">
          {isProjectStage
            ? "Project Implementation & Architecture Summary *"
            : "Written Report / Answers & Complexity Analysis *"}
        </Label>
        <Textarea
          id="sw-proj-desc"
          value={projectDescription}
          onChange={(e) => setProjectDescription(e.target.value)}
          rows={4}
          placeholder={
            isProjectStage
              ? "Explain implemented domain features, database schema, RBAC/validation security, and test verification (min 20 chars)..."
              : "Summarize your solutions, Big-O analysis, 4-part bug reports, SQL/HTTP findings, or Code Review takeaways (min 20 chars)..."
          }
          className="mt-1"
          disabled={isLockedSubmitted}
        />
        {formErrors.project_description && (
          <p className="text-xs text-destructive mt-1">{formErrors.project_description}</p>
        )}
      </div>

      <div>
        <Label htmlFor="sw-comments">Additional Comments</Label>
        <Textarea
          id="sw-comments"
          value={additionalComments}
          onChange={(e) => setAdditionalComments(e.target.value)}
          rows={2}
          placeholder="Reviewer notes, demo test credentials (non-privileged), known limitations..."
          className="mt-1"
          disabled={isLockedSubmitted}
        />
        {formErrors.additional_comments && (
          <p className="text-xs text-destructive mt-1">{formErrors.additional_comments}</p>
        )}
      </div>

      {/* Supporting Files Upload */}
      <div className="rounded-xl border border-dashed p-4 bg-muted/20 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <p className="text-sm font-medium">Supporting Files (Optional)</p>
            <p className="text-xs text-muted-foreground">
              Upload architecture PDF, screenshots, ER diagrams, or ZIP reports (max 10 MB each).
            </p>
          </div>
          {!isLockedSubmitted && (
            <div>
              <input
                ref={fileInputRef}
                type="file"
                multiple
                accept=".pdf,.zip,.doc,.docx,.txt,.md,.png,.jpg,.jpeg,.webp"
                onChange={handleFileChange}
                className="hidden"
                id={`sw-file-upload-${task.task_number}`}
              />
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={uploading}
                onClick={() => fileInputRef.current?.click()}
                className="gap-1.5"
              >
                {uploading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <FileUp className="h-3.5 w-3.5" />}
                {uploading ? "Uploading..." : "Attach File"}
              </Button>
            </div>
          )}
        </div>

        {files.length > 0 && (
          <div className="space-y-1.5">
            {files.map((f) => (
              <div
                key={f.path}
                className="flex items-center justify-between gap-2 rounded-lg border bg-card px-3 py-2 text-xs"
              >
                <button
                  type="button"
                  onClick={() => handleDownloadFile(f)}
                  className="flex items-center gap-2 text-primary hover:underline truncate text-left"
                >
                  <Paperclip className="h-3.5 w-3.5 shrink-0" />
                  <span className="truncate font-medium">{f.name}</span>
                  <Badge variant="secondary" className="text-[10px]">
                    {(f.size / 1024).toFixed(0)} KB
                  </Badge>
                </button>
                {!isLockedSubmitted && (
                  <button
                    type="button"
                    onClick={() => handleRemoveFile(f.path)}
                    aria-label={`Remove ${f.name}`}
                    className="text-muted-foreground hover:text-destructive p-1"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
            ))}
          </div>
        )}
      </div>

      {!isLockedSubmitted && (
        <div className="flex justify-end pt-2">
          <Button type="submit" disabled={submitting || uploading} className="gap-2">
            {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
            {existingSubmission ? "Update Task Submission" : "Submit Task for Evaluation"}
          </Button>
        </div>
      )}
    </form>
  );
};
