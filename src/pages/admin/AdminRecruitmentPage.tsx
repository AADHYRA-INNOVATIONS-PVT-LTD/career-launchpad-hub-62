import { useCallback, useEffect, useState } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { CheckCircle2, ClipboardCheck, Loader2, LockOpen, Search, Users, XCircle } from "lucide-react";
import { toast } from "sonner";
import { untypedSupabase } from "@/lib/internshipDb";
import type { CandidateRecord, HrTaskSubmission, Task3Selection } from "@/types/internship";

const AdminRecruitmentPage = () => {
  const { user } = useAuth();
  const [loading, setLoading] = useState(true);
  const [candidates, setCandidates] = useState<CandidateRecord[]>([]);
  const [taskSubs, setTaskSubs] = useState<HrTaskSubmission[]>([]);
  const [task3Selections, setTask3Selections] = useState<Task3Selection[]>([]);
  const [profiles, setProfiles] = useState<Record<string, string>>({});
  const [search, setSearch] = useState("");
  const [busyId, setBusyId] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [{ data: candData }, { data: subData }, { data: t3Data }, { data: profData }] = await Promise.all([
        untypedSupabase.from("candidates").select("*").order("created_at", { ascending: false }),
        untypedSupabase.from("hr_task_submissions").select("*").order("updated_at", { ascending: false }),
        untypedSupabase.from("task3_selections").select("*").order("selected_at", { ascending: false }),
        supabase.from("profiles").select("user_id, full_name"),
      ]);
      const profMap: Record<string, string> = {};
      (profData || []).forEach((p) => {
        profMap[p.user_id] = p.full_name;
      });
      setProfiles(profMap);
      setCandidates((candData || []) as CandidateRecord[]);
      setTaskSubs((subData || []) as HrTaskSubmission[]);
      setTask3Selections((t3Data || []) as Task3Selection[]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const updateCandidateStatus = async (
    candidate: CandidateRecord,
    verificationStatus: "verified" | "onboarded" | "rejected",
  ) => {
    setBusyId(candidate.id);
    try {
      const patch = {
        verification_status: verificationStatus,
        recruitment_status: verificationStatus,
        selection_status: verificationStatus === "rejected" ? "rejected" : "selected",
        onboarding_status: verificationStatus === "onboarded" ? "onboarded" : verificationStatus === "rejected" ? "rejected" : "approved",
        verified_by: user?.id ?? null,
        verified_at: new Date().toISOString(),
      };
      const { error } = await untypedSupabase.from("candidates").update(patch).eq("id", candidate.id);
      if (error) throw error;

      const { data: approvedCands } = await untypedSupabase
        .from("candidates")
        .select("id")
        .eq("internship_id", candidate.internship_id)
        .eq("task_number", candidate.task_number)
        .in("verification_status", ["verified", "onboarded"]);

      await untypedSupabase
        .from("hr_task_submissions")
        .update({ approved_count: approvedCands?.length || 0 })
        .eq("internship_id", candidate.internship_id)
        .eq("task_number", candidate.task_number);

      await untypedSupabase.from("audit_logs").insert({
        actor_id: user?.id ?? null,
        action: `candidate_${verificationStatus}`,
        entity_type: "candidates",
        entity_id: candidate.id,
        new_data: patch,
      });

      toast.success(`Candidate marked ${verificationStatus}.`);
      await loadData();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to update candidate");
    } finally {
      setBusyId(null);
    }
  };

  const updateTaskApproval = async (
    task: HrTaskSubmission,
    status: "approved" | "changes_requested" | "rejected",
  ) => {
    setBusyId(task.id);
    try {
      const { error } = await untypedSupabase
        .from("hr_task_submissions")
        .update({ status, reviewed_by: user?.id ?? null, reviewed_at: new Date().toISOString() })
        .eq("id", task.id);
      if (error) throw error;

      await untypedSupabase.from("audit_logs").insert({
        actor_id: user?.id ?? null,
        action: `hr_task_${status}`,
        entity_type: "hr_task_submissions",
        entity_id: task.id,
        new_data: { task_number: task.task_number, status },
      });

      toast.success(`Task ${task.task_number} marked ${status.replace("_", " ")}.`);
      await loadData();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Task approval update failed");
    } finally {
      setBusyId(null);
    }
  };

  // Allows HR intern to re-pick Task 3 option ONLY with Admin approval
  const resetTask3Selection = async (sel: Task3Selection) => {
    setBusyId(sel.id);
    try {
      const { error } = await untypedSupabase.from("task3_selections").delete().eq("id", sel.id);
      if (error) throw error;

      await untypedSupabase.from("audit_logs").insert({
        actor_id: user?.id ?? null,
        action: "task3_selection_unlocked_by_admin",
        entity_type: "task3_selections",
        entity_id: sel.id,
        old_data: { selected_option: sel.selected_option, user_id: sel.user_id },
      });
      toast.success("Task 3 lock released! HR Intern can now choose a different option.");
      await loadData();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to unlock Task 3 selection");
    } finally {
      setBusyId(null);
    }
  };

  const filteredCandidates = candidates.filter(
    (c) =>
      c.full_name.toLowerCase().includes(search.toLowerCase()) ||
      c.email.toLowerCase().includes(search.toLowerCase()) ||
      c.phone.includes(search) ||
      (c.hr_reference_id || "").toLowerCase().includes(search.toLowerCase()),
  );

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-heading font-bold">Recruitment &amp; HR Task Approvals</h2>
        <p className="text-muted-foreground text-sm">
          Verify HR Intern candidate submissions, approve sequential Tasks 1–3, and manage Task 3 option change requests
        </p>
      </div>

      <Tabs defaultValue="candidates" className="space-y-4">
        <TabsList>
          <TabsTrigger value="candidates">Candidate Verification ({candidates.length})</TabsTrigger>
          <TabsTrigger value="tasks">HR Task Approvals ({taskSubs.length})</TabsTrigger>
          <TabsTrigger value="task3">Task 3 Locks ({task3Selections.length})</TabsTrigger>
        </TabsList>

        <TabsContent value="candidates">
          <Card className="shadow-card">
            <CardHeader>
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <CardTitle className="flex items-center gap-2 text-lg"><Users className="h-5 w-5 text-primary" /> Submitted Candidates</CardTitle>
                <div className="relative w-full sm:w-64">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                  <Input placeholder="Search candidate, email, HR Ref..." value={search} onChange={(e) => setSearch(e.target.value)} className="pl-9" />
                </div>
              </div>
            </CardHeader>
            <CardContent>
              {loading ? (
                <div className="flex justify-center py-8"><Loader2 className="h-7 w-7 animate-spin text-primary" /></div>
              ) : filteredCandidates.length === 0 ? (
                <p className="text-center py-8 text-muted-foreground text-sm">No candidate submissions yet.</p>
              ) : (
                <div className="overflow-x-auto">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Candidate</TableHead>
                        <TableHead>Referring HR Intern</TableHead>
                        <TableHead>Task</TableHead>
                        <TableHead>Category &amp; Date</TableHead>
                        <TableHead>Status</TableHead>
                        <TableHead className="text-right">Actions</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {filteredCandidates.map((c) => (
                        <TableRow key={c.id}>
                          <TableCell>
                            <p className="font-medium text-sm">{c.full_name}</p>
                            <p className="text-xs text-muted-foreground">{c.email} · {c.phone}</p>
                          </TableCell>
                          <TableCell className="text-xs">
                            <p className="font-medium">{c.hr_intern_name || profiles[c.hr_intern_id] || "HR Intern"}</p>
                            {c.hr_reference_id && <p className="font-mono text-muted-foreground">{c.hr_reference_id}</p>}
                          </TableCell>
                          <TableCell><Badge variant="outline">Task {c.task_number}</Badge></TableCell>
                          <TableCell className="text-xs">
                            <p>{c.internship_category || c.program_interested}</p>
                            <p className="text-muted-foreground">Applied: {c.application_date || "-"}</p>
                          </TableCell>
                          <TableCell>
                            <Badge className={c.verification_status === "onboarded" || c.verification_status === "verified" ? "bg-healthcare text-white" : c.verification_status === "rejected" ? "bg-destructive text-white" : ""}>
                              {c.verification_status}
                            </Badge>
                          </TableCell>
                          <TableCell className="text-right space-x-1 whitespace-nowrap">
                            <Button size="sm" variant="outline" disabled={busyId === c.id} onClick={() => updateCandidateStatus(c, "verified")}>Verify</Button>
                            <Button size="sm" disabled={busyId === c.id} onClick={() => updateCandidateStatus(c, "onboarded")}>
                              <CheckCircle2 className="h-3.5 w-3.5 mr-1" /> Onboard
                            </Button>
                            <Button size="sm" variant="ghost" className="text-destructive" disabled={busyId === c.id} onClick={() => updateCandidateStatus(c, "rejected")}>
                              <XCircle className="h-3.5 w-3.5" />
                            </Button>
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="tasks">
          <Card className="shadow-card">
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-lg"><ClipboardCheck className="h-5 w-5 text-primary" /> HR Task Milestone Approvals</CardTitle>
              <CardDescription>Approving Task 1 or Task 2 unlocks the next milestone for the HR Intern</CardDescription>
            </CardHeader>
            <CardContent>
              {taskSubs.length === 0 ? (
                <p className="text-center py-8 text-muted-foreground text-sm">No HR task milestones initialized yet.</p>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>HR Intern</TableHead>
                      <TableHead>Task</TableHead>
                      <TableHead>Approved Count</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead className="text-right">Approval</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {taskSubs.map((t) => (
                      <TableRow key={t.id}>
                        <TableCell className="font-medium text-sm">{profiles[t.user_id] || "HR Intern"}</TableCell>
                        <TableCell className="text-sm">{t.title}</TableCell>
                        <TableCell className="text-sm">{t.approved_count} / {t.target_count}</TableCell>
                        <TableCell><Badge variant="outline" className="capitalize">{t.status.replace("_", " ")}</Badge></TableCell>
                        <TableCell className="text-right space-x-1 whitespace-nowrap">
                          <Button size="sm" disabled={busyId === t.id} onClick={() => updateTaskApproval(t, "approved")}>Approve</Button>
                          <Button size="sm" variant="outline" disabled={busyId === t.id} onClick={() => updateTaskApproval(t, "changes_requested")}>Request Changes</Button>
                          <Button size="sm" variant="ghost" className="text-destructive" disabled={busyId === t.id} onClick={() => updateTaskApproval(t, "rejected")}>Reject</Button>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="task3">
          <Card className="shadow-card">
            <CardHeader>
              <CardTitle className="text-lg">Task 3 Locked Selections (Admin Unlock Control)</CardTitle>
              <CardDescription>Participants cannot change their Task 3 option unless Admin releases the lock here</CardDescription>
            </CardHeader>
            <CardContent>
              {task3Selections.length === 0 ? (
                <p className="text-center py-8 text-muted-foreground text-sm">No Task 3 options selected yet.</p>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>HR Intern</TableHead>
                      <TableHead>Locked Option</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead className="text-right">Admin Action</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {task3Selections.map((sel) => (
                      <TableRow key={sel.id}>
                        <TableCell className="font-medium text-sm">{profiles[sel.user_id] || "HR Intern"}</TableCell>
                        <TableCell className="capitalize">{sel.selected_option.replace("_", " ")}</TableCell>
                        <TableCell><Badge variant="outline">{sel.status}</Badge></TableCell>
                        <TableCell className="text-right">
                          <Button size="sm" variant="outline" disabled={busyId === sel.id} onClick={() => resetTask3Selection(sel)} className="gap-1.5">
                            <LockOpen className="h-3.5 w-3.5" /> Approve Change (Unlock)
                          </Button>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
};

export default AdminRecruitmentPage;
