import { useCallback, useEffect, useState } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Calendar, CheckCircle2, ClipboardCheck, Loader2, Plus, User } from "lucide-react";
import { toast } from "sonner";
import { untypedSupabase } from "@/lib/internshipDb";
import type {
  AssignmentRecord,
  AssignmentSubmission,
  InternshipRecord,
  TrainerRecord,
  TrainingSession,
} from "@/types/internship";

const AdminTrainingPage = () => {
  const { user } = useAuth();
  const [loading, setLoading] = useState(true);
  const [trainers, setTrainers] = useState<TrainerRecord[]>([]);
  const [sessions, setSessions] = useState<TrainingSession[]>([]);
  const [assignments, setAssignments] = useState<AssignmentRecord[]>([]);
  const [submissions, setSubmissions] = useState<AssignmentSubmission[]>([]);
  const [softwareInterns, setSoftwareInterns] = useState<Array<InternshipRecord & { name: string }>>([]);

  const [trainerForm, setTrainerForm] = useState({ full_name: "", email: "", phone: "", specialization: "", bio: "" });
  const [sessionForm, setSessionForm] = useState({
    title: "",
    module_name: "",
    trainer_id: "",
    session_date: "",
    duration_minutes: "90",
    meeting_link: "",
    materials_url: "",
    description: "",
  });
  const [assignForm, setAssignForm] = useState({
    title: "",
    week_number: "1",
    max_score: "100",
    due_date: "",
    description: "",
  });
  const [selectedSessionId, setSelectedSessionId] = useState("");
  const [gradeInputs, setGradeInputs] = useState<Record<string, { score: string; feedback: string }>>({});

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [trRes, sesRes, asgRes, subRes, intRes, profRes] = await Promise.all([
        untypedSupabase.from("trainers").select("*").order("created_at", { ascending: false }),
        untypedSupabase.from("training_sessions").select("*, trainer:trainers(*)").order("session_date", { ascending: false }),
        untypedSupabase.from("assignments").select("*").order("week_number"),
        untypedSupabase.from("assignment_submissions").select("*").order("submitted_at", { ascending: false }),
        untypedSupabase.from("internships").select("*").eq("program_type", "software"),
        supabase.from("profiles").select("user_id, full_name"),
      ]);

      const tRows = (trRes.data || []) as TrainerRecord[];
      const sRows = (sesRes.data || []) as TrainingSession[];
      setTrainers(tRows);
      setSessions(sRows);
      if (sRows[0] && !selectedSessionId) setSelectedSessionId(sRows[0].id);
      if (tRows[0] && !sessionForm.trainer_id) {
        setSessionForm((prev) => ({ ...prev, trainer_id: tRows[0].id }));
      }
      setAssignments((asgRes.data || []) as AssignmentRecord[]);
      setSubmissions((subRes.data || []) as AssignmentSubmission[]);

      const internRows = ((intRes.data || []) as InternshipRecord[]).map((i) => ({
        ...i,
        name: profRes.data?.find((p) => p.user_id === i.user_id)?.full_name || "Software Intern",
      }));
      setSoftwareInterns(internRows);
    } finally {
      setLoading(false);
    }
  }, [selectedSessionId, sessionForm.trainer_id]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const createTrainer = async () => {
    if (!trainerForm.full_name.trim() || !trainerForm.email.trim() || !trainerForm.specialization.trim()) {
      return toast.error("Trainer name, email, and specialization are required.");
    }
    const { error } = await untypedSupabase.from("trainers").insert({
      full_name: trainerForm.full_name.trim(),
      email: trainerForm.email.trim(),
      phone: trainerForm.phone.trim() || null,
      specialization: trainerForm.specialization.trim(),
      bio: trainerForm.bio.trim() || null,
    });
    if (error) return toast.error(error.message);
    toast.success("Trainer created.");
    setTrainerForm({ full_name: "", email: "", phone: "", specialization: "", bio: "" });
    await loadData();
  };

  const createSession = async () => {
    if (!sessionForm.title.trim() || !sessionForm.session_date || !sessionForm.meeting_link.trim()) {
      return toast.error("Session title, date/time, and meeting link are required.");
    }
    const { error } = await untypedSupabase.from("training_sessions").insert({
      program_code: "software",
      trainer_id: sessionForm.trainer_id || null,
      title: sessionForm.title.trim(),
      module_name: sessionForm.module_name.trim() || null,
      session_date: new Date(sessionForm.session_date).toISOString(),
      duration_minutes: parseInt(sessionForm.duration_minutes, 10) || 90,
      meeting_link: sessionForm.meeting_link.trim(),
      materials_url: sessionForm.materials_url.trim() || null,
      description: sessionForm.description.trim() || null,
    });
    if (error) return toast.error(error.message);
    toast.success("Live session scheduled.");
    setSessionForm((prev) => ({ ...prev, title: "", module_name: "", session_date: "", meeting_link: "", materials_url: "", description: "" }));
    await loadData();
  };

  const markAttendance = async (intern: InternshipRecord, status: "present" | "absent" | "late") => {
    if (!selectedSessionId) return toast.error("Select a session first.");
    const { error } = await untypedSupabase.from("session_attendance").upsert(
      {
        session_id: selectedSessionId,
        user_id: intern.user_id,
        internship_id: intern.id,
        status,
        marked_by: user?.id ?? null,
        marked_at: new Date().toISOString(),
      },
      { onConflict: "session_id,user_id" },
    );
    if (error) return toast.error(error.message);
    toast.success(`Marked ${status}.`);
  };

  const createAssignment = async () => {
    if (!assignForm.title.trim() || !assignForm.description.trim()) {
      return toast.error("Title and description are required.");
    }
    const { error } = await untypedSupabase.from("assignments").insert({
      program_code: "software",
      title: assignForm.title.trim(),
      week_number: parseInt(assignForm.week_number, 10) || 1,
      max_score: parseInt(assignForm.max_score, 10) || 100,
      due_date: assignForm.due_date ? new Date(assignForm.due_date).toISOString() : null,
      description: assignForm.description.trim(),
    });
    if (error) return toast.error(error.message);
    toast.success("Assignment published.");
    setAssignForm({ title: "", week_number: "1", max_score: "100", due_date: "", description: "" });
    await loadData();
  };

  const gradeSubmission = async (sub: AssignmentSubmission, status: "graded" | "needs_revision") => {
    const draft = gradeInputs[sub.id] || { score: String(sub.score ?? 85), feedback: sub.feedback || "" };
    const { error } = await untypedSupabase
      .from("assignment_submissions")
      .update({
        status,
        score: parseInt(draft.score, 10) || 0,
        feedback: draft.feedback || null,
        graded_by: user?.id ?? null,
        graded_at: new Date().toISOString(),
      })
      .eq("id", sub.id);
    if (error) return toast.error(error.message);
    toast.success("Assignment evaluated.");
    await loadData();
  };

  if (loading) {
    return <div className="flex justify-center py-12"><Loader2 className="h-8 w-8 animate-spin text-primary" /></div>;
  }

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-heading font-bold">Trainers, Live Sessions, Attendance & Assignments</h2>
        <p className="text-muted-foreground text-sm">Complete Software Internship academic operations</p>
      </div>

      <Tabs defaultValue="sessions" className="space-y-4">
        <TabsList className="flex flex-wrap h-auto gap-1">
          <TabsTrigger value="trainers">Trainers ({trainers.length})</TabsTrigger>
          <TabsTrigger value="sessions">Live Sessions ({sessions.length})</TabsTrigger>
          <TabsTrigger value="attendance">Attendance ({softwareInterns.length} Interns)</TabsTrigger>
          <TabsTrigger value="assignments">Assignments & Grading ({submissions.length})</TabsTrigger>
        </TabsList>

        <TabsContent value="trainers" className="space-y-4">
          <Card className="shadow-card">
            <CardHeader><CardTitle className="text-lg flex items-center gap-2"><User className="h-5 w-5" /> Add Trainer</CardTitle></CardHeader>
            <CardContent className="grid md:grid-cols-3 gap-3">
              <div><Label>Full Name *</Label><Input value={trainerForm.full_name} onChange={(e) => setTrainerForm({ ...trainerForm, full_name: e.target.value })} className="mt-1" /></div>
              <div><Label>Email *</Label><Input value={trainerForm.email} onChange={(e) => setTrainerForm({ ...trainerForm, email: e.target.value })} className="mt-1" /></div>
              <div><Label>Specialization *</Label><Input value={trainerForm.specialization} onChange={(e) => setTrainerForm({ ...trainerForm, specialization: e.target.value })} className="mt-1" /></div>
              <div className="md:col-span-3 flex justify-end"><Button onClick={createTrainer}><Plus className="h-4 w-4 mr-1" /> Save Trainer</Button></div>
            </CardContent>
          </Card>

          <div className="grid md:grid-cols-2 gap-4">
            {trainers.map((t) => (
              <Card key={t.id} className="shadow-card">
                <CardContent className="p-4 flex justify-between items-start">
                  <div>
                    <p className="font-semibold">{t.full_name}</p>
                    <p className="text-xs text-primary">{t.specialization}</p>
                    <p className="text-xs text-muted-foreground">{t.email}</p>
                  </div>
                  <Badge variant={t.is_active ? "default" : "secondary"}>{t.is_active ? "Active" : "Inactive"}</Badge>
                </CardContent>
              </Card>
            ))}
          </div>
        </TabsContent>

        <TabsContent value="sessions" className="space-y-4">
          <Card className="shadow-card">
            <CardHeader><CardTitle className="text-lg flex items-center gap-2"><Calendar className="h-5 w-5" /> Schedule Live Session</CardTitle></CardHeader>
            <CardContent className="grid md:grid-cols-3 gap-3">
              <div><Label>Session Title *</Label><Input value={sessionForm.title} onChange={(e) => setSessionForm({ ...sessionForm, title: e.target.value })} className="mt-1" /></div>
              <div><Label>Module Name</Label><Input value={sessionForm.module_name} onChange={(e) => setSessionForm({ ...sessionForm, module_name: e.target.value })} className="mt-1" /></div>
              <div>
                <Label>Trainer</Label>
                <Select value={sessionForm.trainer_id} onValueChange={(val) => setSessionForm({ ...sessionForm, trainer_id: val })}>
                  <SelectTrigger className="mt-1"><SelectValue placeholder="Select trainer" /></SelectTrigger>
                  <SelectContent>{trainers.map((t) => <SelectItem key={t.id} value={t.id}>{t.full_name}</SelectItem>)}</SelectContent>
                </Select>
              </div>
              <div><Label>Date & Time *</Label><Input type="datetime-local" value={sessionForm.session_date} onChange={(e) => setSessionForm({ ...sessionForm, session_date: e.target.value })} className="mt-1" /></div>
              <div><Label>Meeting Link *</Label><Input value={sessionForm.meeting_link} onChange={(e) => setSessionForm({ ...sessionForm, meeting_link: e.target.value })} placeholder="https://meet.google.com/..." className="mt-1" /></div>
              <div><Label>Materials URL</Label><Input value={sessionForm.materials_url} onChange={(e) => setSessionForm({ ...sessionForm, materials_url: e.target.value })} className="mt-1" /></div>
              <div className="md:col-span-3 flex justify-end"><Button onClick={createSession}><Plus className="h-4 w-4 mr-1" /> Schedule Session</Button></div>
            </CardContent>
          </Card>

          <Card className="shadow-card">
            <CardContent className="pt-6 space-y-2">
              {sessions.map((s) => (
                <div key={s.id} className="p-3 rounded-lg border flex flex-wrap justify-between items-center gap-2 text-sm">
                  <div>
                    <p className="font-semibold">{s.title}</p>
                    <p className="text-xs text-muted-foreground">{new Date(s.session_date).toLocaleString("en-IN")} · {s.meeting_link}</p>
                  </div>
                  <Badge variant="outline">{s.status}</Badge>
                </div>
              ))}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="attendance" className="space-y-4">
          <Card className="shadow-card">
            <CardHeader>
              <div className="flex flex-wrap items-center justify-between gap-3">
                <CardTitle className="text-lg flex items-center gap-2"><ClipboardCheck className="h-5 w-5" /> Mark Session Attendance</CardTitle>
                <Select value={selectedSessionId} onValueChange={setSelectedSessionId}>
                  <SelectTrigger className="w-72"><SelectValue placeholder="Choose session" /></SelectTrigger>
                  <SelectContent>{sessions.map((s) => <SelectItem key={s.id} value={s.id}>{s.title}</SelectItem>)}</SelectContent>
                </Select>
              </div>
            </CardHeader>
            <CardContent>
              {softwareInterns.length === 0 ? (
                <p className="text-sm text-muted-foreground">No active Software interns enrolled yet.</p>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Intern ID</TableHead>
                      <TableHead>Name</TableHead>
                      <TableHead className="text-right">Mark Attendance</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {softwareInterns.map((intern) => (
                      <TableRow key={intern.id}>
                        <TableCell className="font-mono text-xs">{intern.intern_code}</TableCell>
                        <TableCell className="font-medium text-sm">{intern.name}</TableCell>
                        <TableCell className="text-right space-x-1">
                          <Button size="sm" onClick={() => markAttendance(intern, "present")}>Present</Button>
                          <Button size="sm" variant="outline" onClick={() => markAttendance(intern, "late")}>Late</Button>
                          <Button size="sm" variant="destructive" onClick={() => markAttendance(intern, "absent")}>Absent</Button>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="assignments" className="space-y-4">
          <Card className="shadow-card">
            <CardHeader><CardTitle className="text-lg">Create Software Assignment</CardTitle></CardHeader>
            <CardContent className="grid md:grid-cols-3 gap-3">
              <div><Label>Title *</Label><Input value={assignForm.title} onChange={(e) => setAssignForm({ ...assignForm, title: e.target.value })} className="mt-1" /></div>
              <div><Label>Week #</Label><Input type="number" value={assignForm.week_number} onChange={(e) => setAssignForm({ ...assignForm, week_number: e.target.value })} className="mt-1" /></div>
              <div><Label>Max Score</Label><Input type="number" value={assignForm.max_score} onChange={(e) => setAssignForm({ ...assignForm, max_score: e.target.value })} className="mt-1" /></div>
              <div className="md:col-span-3"><Label>Description *</Label><Textarea value={assignForm.description} onChange={(e) => setAssignForm({ ...assignForm, description: e.target.value })} rows={2} className="mt-1" /></div>
              <div className="md:col-span-3 flex justify-end"><Button onClick={createAssignment}><Plus className="h-4 w-4 mr-1" /> Publish Assignment</Button></div>
            </CardContent>
          </Card>

          <Card className="shadow-card">
            <CardHeader><CardTitle className="text-lg">Submissions for Evaluation ({submissions.length})</CardTitle></CardHeader>
            <CardContent className="space-y-3">
              {submissions.length === 0 ? (
                <p className="text-sm text-muted-foreground">No assignment submissions yet.</p>
              ) : (
                submissions.map((sub) => {
                  const asg = assignments.find((a) => a.id === sub.assignment_id);
                  const draft = gradeInputs[sub.id] || { score: String(sub.score ?? 85), feedback: sub.feedback || "" };
                  return (
                    <div key={sub.id} className="p-4 rounded-xl border space-y-3 text-sm">
                      <div className="flex justify-between items-start gap-2">
                        <div>
                          <p className="font-semibold">{asg?.title || "Assignment"}</p>
                          <p className="text-xs text-muted-foreground">Repo: {sub.repo_url || "-"}</p>
                          {sub.notes && <p className="text-xs mt-1">{sub.notes}</p>}
                        </div>
                        <Badge>{sub.status}</Badge>
                      </div>
                      <div className="grid md:grid-cols-3 gap-2">
                        <Input
                          type="number"
                          placeholder="Score"
                          value={draft.score}
                          onChange={(e) => setGradeInputs((prev) => ({ ...prev, [sub.id]: { ...draft, score: e.target.value } }))}
                        />
                        <Input
                          placeholder="Feedback..."
                          value={draft.feedback}
                          onChange={(e) => setGradeInputs((prev) => ({ ...prev, [sub.id]: { ...draft, feedback: e.target.value } }))}
                        />
                        <div className="flex gap-2">
                          <Button size="sm" onClick={() => gradeSubmission(sub, "graded")}>
                            <CheckCircle2 className="h-3.5 w-3.5 mr-1" /> Grade
                          </Button>
                          <Button size="sm" variant="outline" onClick={() => gradeSubmission(sub, "needs_revision")}>
                            Revision
                          </Button>
                        </div>
                      </div>
                    </div>
                  );
                })
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
};

export default AdminTrainingPage;
