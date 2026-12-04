import { useEffect, useState } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { supabase } from "@/integrations/supabase/client";
import { Plus, Edit, Loader2, Code, Trash2, CheckCircle2, XCircle, ExternalLink } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import ProjectFormDialog, { type ProjectFormData } from "@/components/admin/ProjectFormDialog";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { untypedSupabase } from "@/lib/internshipDb";
import type { InternshipProject } from "@/types/internship";

interface Project {
  id: string;
  title: string;
  description: string | null;
  project_type: string | null;
  price: number;
  is_active: boolean;
  tech_stack: string[] | null;
  preview_url: string | null;
  category_id: string | null;
  thumbnail_url: string | null;
  source_code_url: string | null;
  documentation_url: string | null;
  demo_video_url: string | null;
  category?: { name: string };
}

interface Category {
  id: string;
  name: string;
}

const emptyForm: ProjectFormData = {
  title: "",
  description: "",
  project_type: "",
  price: 5000,
  is_active: true,
  tech_stack: "",
  preview_url: "",
  category_id: "",
  thumbnail_url: "",
  source_code_url: "",
  documentation_url: "",
  demo_video_url: "",
};

const AdminProjects = () => {
  const { user } = useAuth();
  const [projects, setProjects] = useState<Project[]>([]);
  const [internProjects, setInternProjects] = useState<InternshipProject[]>([]);
  const [profiles, setProfiles] = useState<Record<string, string>>({});
  const [feedbackMap, setFeedbackMap] = useState<Record<string, string>>({});
  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingProject, setEditingProject] = useState<Project | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Project | null>(null);
  const [formData, setFormData] = useState<ProjectFormData>(emptyForm);
  const { toast } = useToast();

  useEffect(() => {
    void fetchData();
  }, []);

  const fetchData = async () => {
    try {
      const [projectsRes, categoriesRes, internProjRes, profRes] = await Promise.all([
        supabase.from("live_projects").select("*, category:course_categories(name)").order("created_at", { ascending: false }),
        supabase.from("course_categories").select("id, name").order("name"),
        untypedSupabase.from("internship_projects").select("*").order("submitted_at", { ascending: false }),
        supabase.from("profiles").select("user_id, full_name"),
      ]);
      if (projectsRes.error) throw projectsRes.error;
      if (categoriesRes.error) throw categoriesRes.error;
      setProjects((projectsRes.data as Project[]) || []);
      setCategories(categoriesRes.data || []);
      setInternProjects((internProjRes.data || []) as InternshipProject[]);
      const map: Record<string, string> = {};
      (profRes.data || []).forEach((p) => {
        map[p.user_id] = p.full_name;
      });
      setProfiles(map);
    } catch (error) {
      console.error("Error fetching data:", error);
    } finally {
      setLoading(false);
    }
  };

  const verifyInternProject = async (proj: InternshipProject, status: "verified" | "rejected") => {
    try {
      const feedback = feedbackMap[proj.id] ?? proj.admin_feedback ?? "";
      const { error } = await untypedSupabase
        .from("internship_projects")
        .update({
          verification_status: status,
          admin_feedback: feedback || null,
          verified_by: user?.id ?? null,
          verified_at: new Date().toISOString(),
        })
        .eq("id", proj.id);
      if (error) throw error;

      await untypedSupabase.from("audit_logs").insert({
        actor_id: user?.id ?? null,
        action: `intern_project_${status}`,
        entity_type: "internship_projects",
        entity_id: proj.id,
        new_data: { verification_status: status, program_type: proj.program_type },
      });

      toast({ title: `Intern project ${status}` });
      await fetchData();
    } catch (error: unknown) {
      toast({ title: "Error", description: error instanceof Error ? error.message : "Failed", variant: "destructive" });
    }
  };

  const openCreateDialog = () => {
    setEditingProject(null);
    setFormData(emptyForm);
    setDialogOpen(true);
  };

  const openEditDialog = (p: Project) => {
    setEditingProject(p);
    setFormData({
      title: p.title,
      description: p.description || "",
      project_type: p.project_type || "",
      price: p.price,
      is_active: p.is_active,
      tech_stack: p.tech_stack?.join(", ") || "",
      preview_url: p.preview_url || "",
      category_id: p.category_id || "",
      thumbnail_url: p.thumbnail_url || "",
      source_code_url: p.source_code_url || "",
      documentation_url: p.documentation_url || "",
      demo_video_url: p.demo_video_url || "",
    });
    setDialogOpen(true);
  };

  const handleSubmit = async () => {
    if (!formData.title.trim()) {
      toast({ title: "Validation Error", description: "Please enter a project title", variant: "destructive" });
      return;
    }
    setSaving(true);
    try {
      const data = {
        title: formData.title.trim(),
        description: formData.description || null,
        project_type: formData.project_type || null,
        price: formData.price,
        is_active: formData.is_active,
        tech_stack: formData.tech_stack ? formData.tech_stack.split(",").map((t) => t.trim()).filter(Boolean) : null,
        preview_url: formData.preview_url || null,
        category_id: formData.category_id || null,
        thumbnail_url: formData.thumbnail_url || null,
        source_code_url: formData.source_code_url || null,
        documentation_url: formData.documentation_url || null,
        demo_video_url: formData.demo_video_url || null,
      };

      if (editingProject) {
        const { error } = await supabase.from("live_projects").update(data).eq("id", editingProject.id);
        if (error) throw error;
        toast({ title: "Project updated successfully" });
      } else {
        const { error } = await supabase.from("live_projects").insert(data);
        if (error) throw error;
        toast({ title: "Project created successfully" });
      }
      setDialogOpen(false);
      await fetchData();
    } catch (error: unknown) {
      toast({ title: "Error", description: error instanceof Error ? error.message : "Save failed", variant: "destructive" });
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    try {
      const { error } = await supabase.from("live_projects").delete().eq("id", deleteTarget.id);
      if (error) throw error;
      toast({ title: "Project deleted" });
      setDeleteTarget(null);
      await fetchData();
    } catch (error: unknown) {
      toast({ title: "Error", description: error instanceof Error ? error.message : "Delete failed", variant: "destructive" });
    }
  };

  const toggleStatus = async (p: Project) => {
    try {
      const { error } = await supabase.from("live_projects").update({ is_active: !p.is_active }).eq("id", p.id);
      if (error) throw error;
      setProjects(projects.map((x) => (x.id === p.id ? { ...x, is_active: !x.is_active } : x)));
      toast({ title: p.is_active ? "Project deactivated" : "Project activated" });
    } catch (error: unknown) {
      toast({ title: "Error", description: error instanceof Error ? error.message : "Update failed", variant: "destructive" });
    }
  };

  const fileCount = (p: Project) =>
    [p.thumbnail_url, p.source_code_url, p.documentation_url, p.demo_video_url].filter(Boolean).length;

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-heading font-bold">Projects & Intern Verification</h2>
          <p className="text-muted-foreground">Verify HR/Software intern project submissions and manage live projects</p>
        </div>
        <Button onClick={openCreateDialog}>
          <Plus className="h-4 w-4 mr-2" />
          Add Live Project
        </Button>
      </div>

      <Tabs defaultValue="verification" className="space-y-4">
        <TabsList>
          <TabsTrigger value="verification">Intern Project Verification ({internProjects.length})</TabsTrigger>
          <TabsTrigger value="catalog">Live Projects Catalog ({projects.length})</TabsTrigger>
        </TabsList>

        <TabsContent value="verification">
          <Card className="shadow-card">
            <CardHeader>
              <CardTitle>Intern Project Submissions (HR Task 3 & Software Track)</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              {loading ? (
                <div className="flex justify-center py-8"><Loader2 className="h-8 w-8 animate-spin text-primary" /></div>
              ) : internProjects.length === 0 ? (
                <p className="text-center py-8 text-muted-foreground text-sm">No intern project submissions yet.</p>
              ) : (
                internProjects.map((proj) => (
                  <div key={proj.id} className="p-4 rounded-xl border space-y-3">
                    <div className="flex flex-wrap justify-between items-start gap-2">
                      <div>
                        <div className="flex items-center gap-2">
                          <Badge variant="outline" className="uppercase">{proj.program_type}</Badge>
                          <h4 className="font-semibold">{proj.title}</h4>
                        </div>
                        <p className="text-xs text-muted-foreground mt-1">
                          By {profiles[proj.user_id] || "Intern"} · {proj.tech_stack?.join(", ")}
                        </p>
                        <p className="text-sm mt-2">{proj.description}</p>
                        <div className="flex flex-wrap gap-3 mt-2 text-xs">
                          {proj.repo_url && (
                            <a href={proj.repo_url} target="_blank" rel="noopener noreferrer" className="text-primary inline-flex items-center gap-1 hover:underline">
                              Repository <ExternalLink className="h-3 w-3" />
                            </a>
                          )}
                          {proj.live_url && (
                            <a href={proj.live_url} target="_blank" rel="noopener noreferrer" className="text-primary inline-flex items-center gap-1 hover:underline">
                              Live Demo <ExternalLink className="h-3 w-3" />
                            </a>
                          )}
                        </div>
                      </div>
                      <Badge className={proj.verification_status === "verified" ? "bg-healthcare text-white" : ""}>
                        {proj.verification_status}
                      </Badge>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <Input
                        placeholder="Verification feedback..."
                        value={feedbackMap[proj.id] ?? proj.admin_feedback ?? ""}
                        onChange={(e) => setFeedbackMap((prev) => ({ ...prev, [proj.id]: e.target.value }))}
                        className="flex-1 min-w-[200px]"
                      />
                      <Button size="sm" onClick={() => verifyInternProject(proj, "verified")}>
                        <CheckCircle2 className="h-4 w-4 mr-1" /> Verify
                      </Button>
                      <Button size="sm" variant="destructive" onClick={() => verifyInternProject(proj, "rejected")}>
                        <XCircle className="h-4 w-4 mr-1" /> Reject
                      </Button>
                    </div>
                  </div>
                ))
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="catalog">
          <Card className="shadow-card">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Code className="h-5 w-5" />
                All Projects ({projects.length})
              </CardTitle>
            </CardHeader>
            <CardContent>
              {loading ? (
                <div className="flex items-center justify-center py-8">
                  <Loader2 className="h-8 w-8 animate-spin text-primary" />
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Project</TableHead>
                        <TableHead>Type</TableHead>
                        <TableHead>Category</TableHead>
                        <TableHead>Price</TableHead>
                        <TableHead>Files</TableHead>
                        <TableHead>Status</TableHead>
                        <TableHead className="text-right">Actions</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {projects.length === 0 ? (
                        <TableRow>
                          <TableCell colSpan={7} className="text-center py-8 text-muted-foreground">
                            No projects found. Click &quot;Add Live Project&quot; to create one.
                          </TableCell>
                        </TableRow>
                      ) : (
                        projects.map((p) => (
                          <TableRow key={p.id}>
                            <TableCell>
                              <div className="flex items-center gap-3">
                                {p.thumbnail_url ? (
                                  <img src={p.thumbnail_url} alt="" className="h-10 w-10 rounded object-cover" />
                                ) : (
                                  <div className="h-10 w-10 rounded bg-muted flex items-center justify-center">
                                    <Code className="h-5 w-5 text-muted-foreground" />
                                  </div>
                                )}
                                <div className="max-w-[180px]">
                                  <p className="font-medium truncate">{p.title}</p>
                                </div>
                              </div>
                            </TableCell>
                            <TableCell className="capitalize">{p.project_type || "-"}</TableCell>
                            <TableCell>{p.category?.name || "-"}</TableCell>
                            <TableCell>₹{p.price.toLocaleString()}</TableCell>
                            <TableCell><Badge variant="secondary">{fileCount(p)}/4</Badge></TableCell>
                            <TableCell>
                              <Badge variant={p.is_active ? "default" : "secondary"} className={p.is_active ? "bg-green-600" : ""}>
                                {p.is_active ? "Active" : "Inactive"}
                              </Badge>
                            </TableCell>
                            <TableCell className="text-right">
                              <div className="flex items-center justify-end gap-1">
                                <Button variant="ghost" size="sm" onClick={() => openEditDialog(p)}><Edit className="h-4 w-4" /></Button>
                                <Button variant="ghost" size="sm" onClick={() => toggleStatus(p)}>{p.is_active ? "Off" : "On"}</Button>
                                <Button variant="ghost" size="sm" onClick={() => setDeleteTarget(p)} className="text-destructive"><Trash2 className="h-4 w-4" /></Button>
                              </div>
                            </TableCell>
                          </TableRow>
                        ))
                      )}
                    </TableBody>
                  </Table>
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      <ProjectFormDialog
        open={dialogOpen}
        onOpenChange={setDialogOpen}
        formData={formData}
        setFormData={setFormData}
        onSubmit={handleSubmit}
        saving={saving}
        isEditing={!!editingProject}
        categories={categories}
      />

      <AlertDialog open={!!deleteTarget} onOpenChange={(o) => !o && setDeleteTarget(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete Project</AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to delete &quot;{deleteTarget?.title}&quot;? This action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={handleDelete} className="bg-destructive text-destructive-foreground">Delete</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
};

export default AdminProjects;
