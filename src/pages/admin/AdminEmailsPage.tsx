import { useCallback, useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Loader2, Mail, RefreshCw, Send } from "lucide-react";
import { toast } from "sonner";
import { untypedSupabase } from "@/lib/internshipDb";
import type { EmailLogRecord } from "@/types/internship";

const AdminEmailsPage = () => {
  const [loading, setLoading] = useState(true);
  const [logs, setLogs] = useState<EmailLogRecord[]>([]);
  const [sending, setSending] = useState(false);
  const [testForm, setTestForm] = useState({ to: "", name: "", type: "internship_enrolled" });

  const loadLogs = useCallback(async () => {
    setLoading(true);
    try {
      const { data } = await untypedSupabase
        .from("email_logs")
        .select("*")
        .order("created_at", { ascending: false })
        .limit(100);
      setLogs((data || []) as EmailLogRecord[]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadLogs();
  }, [loadLogs]);

  const sendTestEmail = async () => {
    if (!testForm.to.trim()) return toast.error("Recipient email is required.");
    setSending(true);
    try {
      const { data, error } = await supabase.functions.invoke("send-notification-email", {
        body: {
          to: testForm.to.trim(),
          name: testForm.name.trim() || "Learner",
          type: testForm.type,
        },
      });
      if (error) throw error;
      toast.success(`Email logged with status: ${data?.status || "queued"}`);
      setTestForm({ to: "", name: "", type: "internship_enrolled" });
      await loadLogs();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to dispatch email");
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-2xl font-heading font-bold">Transactional Email Logs</h2>
          <p className="text-muted-foreground text-sm">
            Audit enrollment confirmations, invoice notifications, and credential dispatch logs
          </p>
        </div>
        <Button variant="outline" size="sm" onClick={loadLogs}>
          <RefreshCw className="h-4 w-4 mr-1.5" /> Refresh
        </Button>
      </div>

      <Card className="shadow-card">
        <CardHeader>
          <CardTitle className="text-lg">Send Transactional Notification</CardTitle>
          <CardDescription>Invokes the Supabase `send-notification-email` Edge Function and records status in `email_logs`</CardDescription>
        </CardHeader>
        <CardContent className="grid md:grid-cols-4 gap-3 items-end">
          <div>
            <Label>Recipient Email</Label>
            <Input value={testForm.to} onChange={(e) => setTestForm({ ...testForm, to: e.target.value })} placeholder="intern@example.com" className="mt-1" />
          </div>
          <div>
            <Label>Recipient Name</Label>
            <Input value={testForm.name} onChange={(e) => setTestForm({ ...testForm, name: e.target.value })} placeholder="Full Name" className="mt-1" />
          </div>
          <div>
            <Label>Template Key</Label>
            <Input value={testForm.type} onChange={(e) => setTestForm({ ...testForm, type: e.target.value })} className="mt-1" />
          </div>
          <Button onClick={sendTestEmail} disabled={sending} className="gap-2">
            {sending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />} Send Notification
          </Button>
        </CardContent>
      </Card>

      <Card className="shadow-card">
        <CardHeader>
          <CardTitle className="text-lg flex items-center gap-2"><Mail className="h-5 w-5 text-primary" /> Dispatch History ({logs.length})</CardTitle>
        </CardHeader>
        <CardContent>
          {loading ? (
            <div className="flex justify-center py-8"><Loader2 className="h-7 w-7 animate-spin text-primary" /></div>
          ) : logs.length === 0 ? (
            <p className="text-center py-8 text-muted-foreground text-sm">No emails logged yet.</p>
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Recipient</TableHead>
                    <TableHead>Template</TableHead>
                    <TableHead>Subject</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Timestamp</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {logs.map((log) => (
                    <TableRow key={log.id}>
                      <TableCell>
                        <p className="font-medium text-sm">{log.recipient_email}</p>
                        {log.recipient_name && <p className="text-xs text-muted-foreground">{log.recipient_name}</p>}
                      </TableCell>
                      <TableCell><Badge variant="outline">{log.template}</Badge></TableCell>
                      <TableCell className="text-xs max-w-xs truncate">{log.subject}</TableCell>
                      <TableCell>
                        <Badge className={log.status === "sent" ? "bg-healthcare text-white" : log.status === "failed" ? "bg-destructive text-white" : ""}>
                          {log.status}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-xs text-muted-foreground">{new Date(log.created_at).toLocaleString("en-IN")}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
};

export default AdminEmailsPage;
