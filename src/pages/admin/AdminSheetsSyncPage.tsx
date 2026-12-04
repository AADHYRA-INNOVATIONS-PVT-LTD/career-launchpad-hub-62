import { useCallback, useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { FileSpreadsheet, Loader2, RefreshCw, Save } from "lucide-react";
import { toast } from "sonner";
import { untypedSupabase } from "@/lib/internshipDb";
import type { SyncLogRecord } from "@/types/internship";

interface SheetsConfig {
  id: string;
  spreadsheet_id: string | null;
  auto_sync_enabled: boolean;
  last_synced_at: string | null;
}

const AdminSheetsSyncPage = () => {
  const [loading, setLoading] = useState(true);
  const [syncing, setSyncing] = useState(false);
  const [config, setConfig] = useState<SheetsConfig | null>(null);
  const [spreadsheetId, setSpreadsheetId] = useState("");
  const [autoSync, setAutoSync] = useState(true);
  const [logs, setLogs] = useState<SyncLogRecord[]>([]);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [{ data: cfg }, { data: syncLogs }] = await Promise.all([
        untypedSupabase.from("sheets_sync_config").select("*").limit(1).maybeSingle(),
        untypedSupabase.from("sync_logs").select("*").order("created_at", { ascending: false }).limit(50),
      ]);
      if (cfg) {
        setConfig(cfg as SheetsConfig);
        setSpreadsheetId(cfg.spreadsheet_id || "");
        setAutoSync(Boolean(cfg.auto_sync_enabled));
      }
      setLogs((syncLogs || []) as SyncLogRecord[]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const saveConfig = async () => {
    if (config?.id) {
      const { error } = await untypedSupabase
        .from("sheets_sync_config")
        .update({ spreadsheet_id: spreadsheetId.trim() || null, auto_sync_enabled: autoSync })
        .eq("id", config.id);
      if (error) return toast.error(error.message);
    } else {
      const { error } = await untypedSupabase
        .from("sheets_sync_config")
        .insert({ spreadsheet_id: spreadsheetId.trim() || null, auto_sync_enabled: autoSync });
      if (error) return toast.error(error.message);
    }
    toast.success("Google Sheets sync configuration saved.");
    await loadData();
  };

  const triggerSync = async (entityType = "all") => {
    setSyncing(true);
    try {
      const { data, error } = await supabase.functions.invoke("sync-google-sheets", {
        body: { entity_type: entityType },
      });
      if (error) throw error;
      if (data?.success) {
        toast.success(`Synced ${data.records_synced} records to Google Sheets.`);
      } else {
        toast.warning(data?.message || "Sync skipped — configure Google Service Account credentials in Supabase Secrets.");
      }
      await loadData();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Sync failed");
    } finally {
      setSyncing(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-2xl font-heading font-bold">Google Sheets Synchronization</h2>
          <p className="text-muted-foreground text-sm">
            Sync enrollments, payments, HR candidates, interviewers, clients & certificates to Google Sheets via Edge Function
          </p>
        </div>
        <Button onClick={() => triggerSync("all")} disabled={syncing} className="gap-2">
          {syncing ? <Loader2 className="h-4 w-4 animate-spin" /> : <RefreshCw className="h-4 w-4" />} Sync All Tabs Now
        </Button>
      </div>

      <Card className="shadow-card">
        <CardHeader>
          <CardTitle className="text-lg flex items-center gap-2"><FileSpreadsheet className="h-5 w-5 text-healthcare" /> Sheet Configuration</CardTitle>
          <CardDescription>
            Service account JSON is stored strictly as a Supabase Edge Function secret (`GOOGLE_SERVICE_ACCOUNT_JSON`) — never in client code.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid md:grid-cols-2 gap-4 items-end">
            <div>
              <Label>Target Google Spreadsheet ID</Label>
              <Input
                value={spreadsheetId}
                onChange={(e) => setSpreadsheetId(e.target.value)}
                placeholder="1BxiMVs0XRA5nFMdKvBdBZjgmUUqptlbs74OgvE2upms"
                className="mt-1"
              />
            </div>
            <div className="flex items-center justify-between border rounded-lg p-3">
              <div>
                <p className="text-sm font-medium">Auto-Sync Enabled</p>
                <p className="text-xs text-muted-foreground">
                  Last synced: {config?.last_synced_at ? new Date(config.last_synced_at).toLocaleString("en-IN") : "Never"}
                </p>
              </div>
              <Switch checked={autoSync} onCheckedChange={setAutoSync} />
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" onClick={saveConfig}><Save className="h-4 w-4 mr-1.5" /> Save Settings</Button>
            {["enrollments", "payments", "hr_candidates", "interviewers", "clients", "certificates"].map((tab) => (
              <Button key={tab} variant="secondary" size="sm" disabled={syncing} onClick={() => triggerSync(tab)}>
                Sync {tab}
              </Button>
            ))}
          </div>
        </CardContent>
      </Card>

      <Card className="shadow-card">
        <CardHeader><CardTitle className="text-lg">Synchronization Logs ({logs.length})</CardTitle></CardHeader>
        <CardContent>
          {loading ? (
            <div className="flex justify-center py-8"><Loader2 className="h-7 w-7 animate-spin text-primary" /></div>
          ) : logs.length === 0 ? (
            <p className="text-center py-8 text-muted-foreground text-sm">No sync runs logged yet.</p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Entity</TableHead>
                  <TableHead>Records</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Message</TableHead>
                  <TableHead>Timestamp</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {logs.map((log) => (
                  <TableRow key={log.id}>
                    <TableCell className="font-medium capitalize">{log.entity_type}</TableCell>
                    <TableCell>{log.records_synced}</TableCell>
                    <TableCell>
                      <Badge className={log.status === "success" ? "bg-healthcare text-white" : ""}>{log.status}</Badge>
                    </TableCell>
                    <TableCell className="text-xs text-muted-foreground">{log.error_message || "OK"}</TableCell>
                    <TableCell className="text-xs text-muted-foreground">{new Date(log.created_at).toLocaleString("en-IN")}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </div>
  );
};

export default AdminSheetsSyncPage;
