import { useCallback, useEffect, useState } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Building2, CheckCircle2, Loader2, Users, XCircle } from "lucide-react";
import { toast } from "sonner";
import { untypedSupabase } from "@/lib/internshipDb";
import type { ClientRecord, InterviewerRecord } from "@/types/internship";

const AdminPartnersPage = () => {
  const { user } = useAuth();
  const [loading, setLoading] = useState(true);
  const [interviewers, setInterviewers] = useState<InterviewerRecord[]>([]);
  const [clients, setClients] = useState<ClientRecord[]>([]);
  const [profiles, setProfiles] = useState<Record<string, string>>({});

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [{ data: ivData }, { data: clData }, { data: profData }] = await Promise.all([
        untypedSupabase.from("interviewers").select("*").order("created_at", { ascending: false }),
        untypedSupabase.from("clients").select("*").order("created_at", { ascending: false }),
        supabase.from("profiles").select("user_id, full_name"),
      ]);
      const map: Record<string, string> = {};
      (profData || []).forEach((p) => {
        map[p.user_id] = p.full_name;
      });
      setProfiles(map);
      setInterviewers((ivData || []) as InterviewerRecord[]);
      setClients((clData || []) as ClientRecord[]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const updateInterviewer = async (iv: InterviewerRecord, status: "verified" | "rejected") => {
    const { error } = await untypedSupabase
      .from("interviewers")
      .update({ verification_status: status, verified_by: user?.id ?? null, verified_at: new Date().toISOString() })
      .eq("id", iv.id);
    if (error) return toast.error(error.message);

    await untypedSupabase.from("audit_logs").insert({
      actor_id: user?.id ?? null,
      action: `interviewer_${status}`,
      entity_type: "interviewers",
      entity_id: iv.id,
      new_data: { verification_status: status },
    });
    toast.success(`Interviewer ${status}.`);
    await loadData();
  };

  const updateClient = async (cl: ClientRecord, status: "verified" | "onboarded" | "rejected") => {
    const { error } = await untypedSupabase
      .from("clients")
      .update({ onboarding_status: status, verified_by: user?.id ?? null, verified_at: new Date().toISOString() })
      .eq("id", cl.id);
    if (error) return toast.error(error.message);

    await untypedSupabase.from("audit_logs").insert({
      actor_id: user?.id ?? null,
      action: `client_${status}`,
      entity_type: "clients",
      entity_id: cl.id,
      new_data: { onboarding_status: status },
    });
    toast.success(`Client marked ${status}.`);
    await loadData();
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-heading font-bold">Interviewer & Client Onboarding Management</h2>
        <p className="text-muted-foreground text-sm">
          Verify interviewers recruited under HR Task 3 Option B and approve onboarded clients under Option C
        </p>
      </div>

      <Tabs defaultValue="interviewers" className="space-y-4">
        <TabsList>
          <TabsTrigger value="interviewers">Interviewers ({interviewers.length})</TabsTrigger>
          <TabsTrigger value="clients">Clients ({clients.length})</TabsTrigger>
        </TabsList>

        <TabsContent value="interviewers">
          <Card className="shadow-card">
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-lg">
                <Users className="h-5 w-5 text-primary" /> Recruited Interviewers
              </CardTitle>
            </CardHeader>
            <CardContent>
              {loading ? (
                <div className="flex justify-center py-8"><Loader2 className="h-7 w-7 animate-spin text-primary" /></div>
              ) : interviewers.length === 0 ? (
                <p className="text-center py-8 text-muted-foreground text-sm">No interviewers submitted yet.</p>
              ) : (
                <div className="overflow-x-auto">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Interviewer</TableHead>
                        <TableHead>Company / Domain</TableHead>
                        <TableHead>Recruited By</TableHead>
                        <TableHead>Status</TableHead>
                        <TableHead className="text-right">Actions</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {interviewers.map((iv) => (
                        <TableRow key={iv.id}>
                          <TableCell>
                            <p className="font-medium text-sm">{iv.full_name}</p>
                            <p className="text-xs text-muted-foreground">{iv.email} · {iv.phone}</p>
                          </TableCell>
                          <TableCell className="text-xs">
                            <p className="font-medium">{iv.company} ({iv.designation})</p>
                            <p className="text-muted-foreground">{iv.domain} · {iv.experience_years || 0} yrs · {iv.availability || "Flexible"}</p>
                          </TableCell>
                          <TableCell className="text-sm">{profiles[iv.hr_intern_id] || "HR Intern"}</TableCell>
                          <TableCell>
                            <Badge className={iv.verification_status === "verified" ? "bg-healthcare text-white" : ""}>
                              {iv.verification_status}
                            </Badge>
                          </TableCell>
                          <TableCell className="text-right space-x-1">
                            <Button size="sm" onClick={() => updateInterviewer(iv, "verified")}>
                              <CheckCircle2 className="h-3.5 w-3.5 mr-1" /> Verify
                            </Button>
                            <Button size="sm" variant="ghost" className="text-destructive" onClick={() => updateInterviewer(iv, "rejected")}>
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

        <TabsContent value="clients">
          <Card className="shadow-card">
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-lg">
                <Building2 className="h-5 w-5 text-primary" /> Client Onboarding Pipeline
              </CardTitle>
            </CardHeader>
            <CardContent>
              {loading ? (
                <div className="flex justify-center py-8"><Loader2 className="h-7 w-7 animate-spin text-primary" /></div>
              ) : clients.length === 0 ? (
                <p className="text-center py-8 text-muted-foreground text-sm">No client onboarding submissions yet.</p>
              ) : (
                <div className="overflow-x-auto">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Company & Contact</TableHead>
                        <TableHead>Service Scope</TableHead>
                        <TableHead>Submitted By</TableHead>
                        <TableHead>Status</TableHead>
                        <TableHead className="text-right">Actions</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {clients.map((cl) => (
                        <TableRow key={cl.id}>
                          <TableCell>
                            <p className="font-medium text-sm">{cl.company_name}</p>
                            <p className="text-xs text-muted-foreground">{cl.contact_person} · {cl.email} · {cl.phone}</p>
                          </TableCell>
                          <TableCell className="text-xs">
                            <p>{cl.service_scope}</p>
                            {cl.meeting_details && <p className="text-muted-foreground">Meeting: {cl.meeting_details}</p>}
                            {cl.deal_value_inr ? <p className="font-semibold">Est. ₹{cl.deal_value_inr.toLocaleString("en-IN")}</p> : null}
                          </TableCell>
                          <TableCell className="text-sm">{profiles[cl.hr_intern_id] || "HR Intern"}</TableCell>
                          <TableCell>
                            <Badge className={cl.onboarding_status === "onboarded" ? "bg-healthcare text-white" : ""}>
                              {cl.onboarding_status}
                            </Badge>
                          </TableCell>
                          <TableCell className="text-right space-x-1">
                            <Button size="sm" variant="outline" onClick={() => updateClient(cl, "verified")}>Verify</Button>
                            <Button size="sm" onClick={() => updateClient(cl, "onboarded")}>Onboard</Button>
                            <Button size="sm" variant="ghost" className="text-destructive" onClick={() => updateClient(cl, "rejected")}>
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
      </Tabs>
    </div>
  );
};

export default AdminPartnersPage;
