import { useCallback, useEffect, useState } from "react";
import { motion } from "framer-motion";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import {
  ArrowRight,
  Briefcase,
  Calendar,
  Clock,
  Copy,
  FolderGit2,
  Loader2,
  RefreshCw,
} from "lucide-react";
import { toast } from "sonner";
import { evaluateHrProjectDeadline } from "@/lib/hrProjectLifecycle";
import {
  fetchInternAssignedProjectsEnriched,
  formatReadableDbError,
  HR_ASSIGNED_PROJECTS_SYNC_EVENT,
  subscribeToHrAssignedProjectsRealtime,
  type EnrichedHrAssignedProject,
} from "@/lib/hrSoftwareProjectsDb";
import { HrAssignedProjectDetailView } from "@/components/internship/HrAssignedProjectDetailView";

interface HrAssignedProjectsPanelProps {
  userId: string;
  userName?: string;
  internCode: string | null;
}

export const HrAssignedProjectsPanel = ({
  userId,
  userName = "Software Intern",
  internCode,
}: HrAssignedProjectsPanelProps) => {
  const [loading, setLoading] = useState(true);
  const [items, setItems] = useState<EnrichedHrAssignedProject[]>([]);
  const [loadNotice, setLoadNotice] = useState<string | null>(null);
  const [selectedProjectId, setSelectedProjectId] = useState<string | null>(null);

  const loadProjects = useCallback(async () => {
    setLoading(true);
    setLoadNotice(null);
    try {
      const enriched = await fetchInternAssignedProjectsEnriched(userId, internCode);
      setItems(enriched);
    } catch (err) {
      setLoadNotice(
        formatReadableDbError(err, "Could not load HR assigned projects."),
      );
      setItems([]);
    } finally {
      setLoading(false);
    }
  }, [userId, internCode]);

  useEffect(() => {
    void loadProjects();
    const syncHandler = () => void loadProjects();
    window.addEventListener(HR_ASSIGNED_PROJECTS_SYNC_EVENT, syncHandler);
    window.addEventListener("focus", syncHandler);
    const unsubscribeRealtime = subscribeToHrAssignedProjectsRealtime(syncHandler);

    return () => {
      window.removeEventListener(HR_ASSIGNED_PROJECTS_SYNC_EVENT, syncHandler);
      window.removeEventListener("focus", syncHandler);
      unsubscribeRealtime();
    };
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

  if (loading) {
    return (
      <div className="flex items-center justify-center h-48">
        <Loader2 className="h-7 w-7 animate-spin text-primary" />
      </div>
    );
  }

  const activeItem = selectedProjectId
    ? items.find((i) => i.project.id === selectedProjectId) ?? null
    : null;

  if (activeItem) {
    return (
      <HrAssignedProjectDetailView
        item={activeItem}
        userId={userId}
        userName={userName}
        onBack={() => setSelectedProjectId(null)}
        onSaved={loadProjects}
      />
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
              Projects assigned directly by HR coordinators using your <strong>Unique Software Intern ID</strong> synchronize here automatically in real time.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <Badge variant="outline" className="bg-background px-3 py-1.5 font-mono text-xs border-primary/30">
              Unique ID: {internCode || "Pending Assignment"}
            </Badge>
            {internCode && (
              <Button size="sm" variant="outline" onClick={copyInternCode} className="gap-1.5 h-8 text-xs">
                <Copy className="h-3.5 w-3.5" /> Copy ID
              </Button>
            )}
            <Button size="sm" variant="ghost" onClick={loadProjects} className="h-8 w-8 p-0" aria-label="Refresh assigned projects">
              <RefreshCw className="h-3.5 w-3.5" />
            </Button>
          </div>
        </CardContent>
      </Card>

      {loadNotice && (
        <Alert variant="destructive">
          <AlertTitle className="text-sm">Could not load HR Assigned Projects</AlertTitle>
          <AlertDescription className="text-xs">
            {loadNotice}
          </AlertDescription>
        </Alert>
      )}

      {items.length === 0 ? (
        <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }}>
          <Card className="shadow-card border-dashed">
            <CardContent className="py-12 text-center space-y-3">
              <div className="h-14 w-14 mx-auto rounded-2xl bg-primary/10 text-primary flex items-center justify-center">
                <FolderGit2 className="h-8 w-8" />
              </div>
              <h3 className="font-heading text-lg font-semibold">No Projects Assigned Yet</h3>
              <p className="text-sm text-muted-foreground max-w-lg mx-auto">
                Your HR coordinator has not assigned a project to your Software Intern ID yet. Once a project is assigned,
                it will appear here with its instructions, deadline and submission requirements.
              </p>
            </CardContent>
          </Card>
        </motion.div>
      ) : (
        <div className="grid md:grid-cols-2 gap-4">
          {items.map((item, idx) => {
            const { project } = item;
            const timing = evaluateHrProjectDeadline(project);
            return (
              <motion.div
                key={project.id}
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: idx * 0.05 }}
              >
                <Card
                  className={`shadow-card h-full flex flex-col justify-between transition-all hover:shadow-card-hover ${
                    timing.effectiveStatus === "approved" ? "border-healthcare/40" : "border-primary/20"
                  }`}
                >
                  <CardHeader className="pb-3">
                    <div className="flex flex-wrap items-center justify-between gap-2 mb-1.5">
                      <div className="flex flex-wrap gap-1.5">
                        {project.project_code && (
                          <Badge variant="secondary" className="font-mono text-[11px]">{project.project_code}</Badge>
                        )}
                        {project.project_category && (
                          <Badge variant="outline" className="text-[11px]">{project.project_category}</Badge>
                        )}
                      </div>
                      <Badge
                        className={
                          timing.effectiveStatus === "approved"
                            ? "bg-healthcare text-white text-[11px]"
                            : timing.effectiveStatus === "revision_requested"
                            ? "bg-amber-100 text-amber-800 text-[11px]"
                            : "text-[11px]"
                        }
                        variant={timing.isOverdue || timing.effectiveStatus === "rejected" ? "destructive" : "default"}
                      >
                        {timing.statusLabel}
                      </Badge>
                    </div>

                    <CardTitle className="text-base">{project.project_title}</CardTitle>
                    <CardDescription className="text-xs line-clamp-2 pt-1">
                      {project.project_description}
                    </CardDescription>
                  </CardHeader>

                  <CardContent className="space-y-3 text-xs pt-0">
                    <div className="grid grid-cols-2 gap-2 rounded-lg border bg-muted/20 p-2.5">
                      <div>
                        <span className="text-muted-foreground block text-[10px] uppercase">Assigned By</span>
                        <span className="font-medium truncate block">{project.assigned_by_name || "HR Coordinator"}</span>
                      </div>
                      <div>
                        <span className="text-muted-foreground block text-[10px] uppercase">Difficulty · Duration</span>
                        <span className="font-medium block">
                          {project.difficulty || "Intermediate"} · {project.expected_duration || "7 Days"}
                        </span>
                      </div>
                      <div>
                        <span className="text-muted-foreground block text-[10px] uppercase">Assigned Date</span>
                        <span className="inline-flex items-center gap-1">
                          <Calendar className="h-3 w-3" /> {new Date(project.assigned_at).toLocaleDateString("en-IN")}
                        </span>
                      </div>
                      <div>
                        <span className="text-muted-foreground block text-[10px] uppercase">Deadline</span>
                        <span className={`inline-flex items-center gap-1 font-medium ${timing.isOverdue ? "text-destructive" : "text-primary"}`}>
                          <Clock className="h-3 w-3" /> {timing.countdownText}
                        </span>
                      </div>
                    </div>

                    <Button
                      type="button"
                      onClick={() => setSelectedProjectId(project.id)}
                      className="w-full gap-1.5 text-xs"
                    >
                      View Details &amp; Submit <ArrowRight className="h-3.5 w-3.5" />
                    </Button>
                  </CardContent>
                </Card>
              </motion.div>
            );
          })}
        </div>
      )}
    </div>
  );
};
