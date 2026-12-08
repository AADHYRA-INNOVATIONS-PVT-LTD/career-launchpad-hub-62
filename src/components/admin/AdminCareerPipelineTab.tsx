import { useCallback, useEffect, useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { supabase } from '@/integrations/supabase/client';
import { useToast } from '@/hooks/use-toast';
import {
  CareerApplication,
  CareerHRInterview,
  CAREER_STATUS_LABELS,
  toDateTimeLocalInput,
} from '@/types/career';
import {
  Eye,
  Loader2,
  Briefcase,
  Calendar,
  ShieldAlert,
  Code,
  CheckCircle2,
  XCircle,
  MapPin,
  Clock,
} from 'lucide-react';
import { format } from 'date-fns';

interface AdminCareerRow extends CareerApplication {
  hr_interview?: CareerHRInterview | null;
}

const AdminCareerPipelineTab = () => {
  const { toast } = useToast();
  const [rows, setRows] = useState<AdminCareerRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedRow, setSelectedRow] = useState<AdminCareerRow | null>(null);
  const [proctoringEvents, setProctoringEvents] = useState<any[]>([]);
  const [codingSubmissions, setCodingSubmissions] = useState<any[]>([]);

  // HR scheduling form inside details modal
  const [hrStatus, setHrStatus] = useState('scheduled');
  const [hrScheduledAt, setHrScheduledAt] = useState('');
  const [hrMeetingUrl, setHrMeetingUrl] = useState('');
  const [hrNotes, setHrNotes] = useState('');
  const [savingHr, setSavingHr] = useState(false);

  // Final application decision (Shortlist / Reject)
  const [decisionNotes, setDecisionNotes] = useState('');
  const [savingDecision, setSavingDecision] = useState<'shortlisted' | 'rejected' | null>(null);

  const fetchRows = useCallback(async (silent = false) => {
    if (!silent) setLoading(true);
    try {
      const { data: apps } = await (supabase as any)
        .from('career_applications')
        .select('*, career_roles(title, slug, category, requires_coding)')
        .order('created_at', { ascending: false });

      const { data: hrs } = await (supabase as any)
        .from('career_hr_interviews')
        .select('*');

      const hrMap: Record<string, CareerHRInterview> = {};
      (hrs || []).forEach((h: CareerHRInterview) => {
        hrMap[h.application_id] = h;
      });

      const merged: AdminCareerRow[] = (apps || []).map((a: any) => ({
        ...a,
        hr_interview: hrMap[a.id] || null,
      }));

      setRows(merged);
      setSelectedRow((prev) => (prev ? merged.find((r) => r.id === prev.id) || prev : null));
    } catch (err) {
      console.error('Error loading career pipeline applications:', err);
    } finally {
      if (!silent) setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchRows(false);

    const channel = supabase
      .channel('admin-career-pipeline-live')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'career_applications' }, () => {
        fetchRows(true);
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'career_hr_interviews' }, () => {
        fetchRows(true);
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'career_fee_payments' }, () => {
        fetchRows(true);
      })
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [fetchRows]);

  const openDetails = async (row: AdminCareerRow) => {
    setSelectedRow(row);
    setHrStatus(row.hr_interview?.status || 'scheduled');
    setHrScheduledAt(toDateTimeLocalInput(row.hr_interview?.scheduled_at));
    setHrMeetingUrl(row.hr_interview?.meeting_url || '');
    setHrNotes(row.hr_interview?.hr_notes || '');
    setDecisionNotes('');

    const [eventsRes, codingRes] = await Promise.all([
      (supabase as any)
        .from('career_proctoring_events')
        .select('*')
        .eq('application_id', row.id)
        .order('created_at', { ascending: false }),
      (supabase as any)
        .from('career_coding_submissions')
        .select('*')
        .eq('application_id', row.id)
        .order('created_at', { ascending: false })
        .limit(10),
    ]);

    setProctoringEvents(eventsRes.data || []);
    setCodingSubmissions(codingRes.data || []);
  };

  const handleSaveHR = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedRow) return;
    setSavingHr(true);
    try {
      const { error } = await (supabase as any).rpc('admin_update_hr_interview', {
        p_application_id: selectedRow.id,
        p_status: hrStatus,
        p_scheduled_at: hrScheduledAt ? new Date(hrScheduledAt).toISOString() : null,
        p_meeting_url: selectedRow.hr_interview?.interview_mode === 'zoom' ? hrMeetingUrl.trim() || null : null,
        p_hr_notes: hrNotes.trim() || null,
      });

      if (error) throw error;

      toast({ title: 'HR Interview Updated', description: 'Candidate has been notified.' });
      await fetchRows(true);
      setSelectedRow(null);
    } catch (err: any) {
      toast({
        title: 'Update Failed',
        description: err.message || 'Could not update HR interview',
        variant: 'destructive',
      });
    } finally {
      setSavingHr(false);
    }
  };

  const handleApplicationDecision = async (decision: 'shortlisted' | 'rejected') => {
    if (!selectedRow) return;
    setSavingDecision(decision);
    try {
      const { error } = await (supabase as any).rpc('admin_decide_career_application', {
        p_application_id: selectedRow.id,
        p_decision: decision,
        p_notes: decisionNotes.trim() || null,
      });

      if (error) throw error;

      toast({
        title: decision === 'shortlisted' ? 'Candidate Shortlisted' : 'Application Rejected',
        description: `${selectedRow.application_code} marked as ${decision}. Candidate notified.`,
      });
      await fetchRows(true);
      setSelectedRow(null);
    } catch (err: any) {
      toast({
        title: 'Decision Failed',
        description: err.message || 'Could not update application status',
        variant: 'destructive',
      });
    } finally {
      setSavingDecision(null);
    }
  };

  return (
    <Card className="shadow-card">
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Briefcase className="h-5 w-5" />
          6-Step Career Applications ({rows.length})
        </CardTitle>
      </CardHeader>
      <CardContent>
        {loading ? (
          <div className="flex justify-center py-8">
            <Loader2 className="h-7 w-7 animate-spin text-primary" />
          </div>
        ) : (
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Code</TableHead>
                  <TableHead>Candidate</TableHead>
                  <TableHead>Role</TableHead>
                  <TableHead>MCQ</TableHead>
                  <TableHead>Coding</TableHead>
                  <TableHead>HR Mode</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Fee</TableHead>
                  <TableHead className="text-right">Details</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {rows.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={9} className="text-center py-8 text-muted-foreground">
                      No career pipeline applications yet
                    </TableCell>
                  </TableRow>
                ) : (
                  rows.map((row) => (
                    <TableRow key={row.id}>
                      <TableCell className="font-mono text-xs">{row.application_code}</TableCell>
                      <TableCell>
                        <div className="font-medium">{row.full_name}</div>
                        <div className="text-xs text-muted-foreground">{row.email}</div>
                      </TableCell>
                      <TableCell>{row.career_roles?.title || '-'}</TableCell>
                      <TableCell>
                        {row.mcq_score !== null ? `${row.mcq_score}/${row.mcq_max_score}` : '-'}
                      </TableCell>
                      <TableCell>
                        {!row.career_roles?.requires_coding
                          ? 'Skipped'
                          : row.coding_score !== null
                            ? `${row.coding_score}/${row.coding_max_score}`
                            : '-'}
                      </TableCell>
                      <TableCell className="capitalize">
                        {row.hr_interview
                          ? `${row.hr_interview.interview_mode.replace('_', ' ')} (${row.hr_interview.status})`
                          : '-'}
                      </TableCell>
                      <TableCell>
                        <Badge
                          variant={
                            row.overall_status === 'disqualified' || row.overall_status === 'rejected'
                              ? 'destructive'
                              : row.overall_status === 'shortlisted' || row.overall_status === 'paid'
                                ? 'default'
                                : 'secondary'
                          }
                        >
                          {CAREER_STATUS_LABELS[row.overall_status] || row.overall_status}
                        </Badge>
                      </TableCell>
                      <TableCell>
                        <Badge variant={row.payment_status === 'paid' ? 'default' : 'outline'}>
                          ₹{row.fee_amount_inr} ({row.payment_status})
                        </Badge>
                      </TableCell>
                      <TableCell className="text-right">
                        <Button variant="ghost" size="sm" onClick={() => openDetails(row)}>
                          <Eye className="h-4 w-4" />
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </div>
        )}
      </CardContent>

      <Dialog open={!!selectedRow} onOpenChange={() => setSelectedRow(null)}>
        <DialogContent className="max-w-3xl max-h-[85vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>
              {selectedRow?.full_name} — {selectedRow?.application_code}
            </DialogTitle>
          </DialogHeader>

          {selectedRow && (
            <div className="space-y-6 text-sm">
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 p-3 rounded-lg bg-muted/40">
                <div><span className="text-xs text-muted-foreground block">Role</span>{selectedRow.career_roles?.title}</div>
                <div><span className="text-xs text-muted-foreground block">Mobile</span>{selectedRow.mobile}</div>
                <div><span className="text-xs text-muted-foreground block">Experience</span>{selectedRow.experience_level} ({selectedRow.years_of_experience} yrs)</div>
                <div><span className="text-xs text-muted-foreground block">Qualification</span>{selectedRow.highest_qualification}</div>
                <div><span className="text-xs text-muted-foreground block">College/Company</span>{selectedRow.college_or_company || '-'}</div>
                <div><span className="text-xs text-muted-foreground block">Payment</span>₹{selectedRow.fee_amount_inr} ({selectedRow.payment_status})</div>
              </div>

              {/* Proctoring Events */}
              <div>
                <h4 className="font-semibold flex items-center gap-1.5 mb-2">
                  <ShieldAlert className="h-4 w-4 text-amber-500" />
                  Proctoring Log ({proctoringEvents.length})
                </h4>
                {proctoringEvents.length === 0 ? (
                  <p className="text-xs text-muted-foreground">No proctoring warnings or violations recorded.</p>
                ) : (
                  <div className="space-y-1.5 max-h-36 overflow-auto border rounded-lg p-2">
                    {proctoringEvents.map((ev) => (
                      <div key={ev.id} className="flex items-center justify-between text-xs border-b last:border-0 pb-1">
                        <span className="capitalize font-medium">{ev.event_type.replace(/_/g, ' ')}</span>
                        <Badge variant={ev.action_taken === 'terminated' ? 'destructive' : 'outline'}>
                          {ev.action_taken}
                        </Badge>
                        <span className="text-muted-foreground">{format(new Date(ev.created_at), 'MMM d, HH:mm:ss')}</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Recent Coding Submissions */}
              {codingSubmissions.length > 0 && (
                <div>
                  <h4 className="font-semibold flex items-center gap-1.5 mb-2">
                    <Code className="h-4 w-4 text-primary" />
                    Coding Submissions ({codingSubmissions.length})
                  </h4>
                  <div className="space-y-2 max-h-40 overflow-auto">
                    {codingSubmissions.map((sub) => (
                      <div key={sub.id} className="p-2 rounded border text-xs flex items-center justify-between">
                        <span>{sub.language} ({sub.submission_mode})</span>
                        <span>{sub.passed_cases}/{sub.total_cases} cases • {sub.execution_time_ms ?? 0}ms</span>
                        <Badge variant={sub.passed ? 'default' : 'destructive'}>{sub.passed ? 'Passed' : 'Failed'}</Badge>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Step 5 HR Interview Management */}
              {selectedRow.hr_interview && (
                <form onSubmit={handleSaveHR} className="border rounded-lg p-4 space-y-3 bg-card">
                  <h4 className="font-semibold flex items-center gap-1.5">
                    <Calendar className="h-4 w-4 text-primary" />
                    Manage Step 5 HR Interview (
                    {selectedRow.hr_interview.interview_mode === 'zoom'
                      ? 'Zoom Video Meeting'
                      : 'Face-to-Face Office'}
                    )
                  </h4>

                  {/* Candidate's Preferred Slots & Availability Notes */}
                  <div className="p-3 rounded-lg bg-muted/40 border space-y-2 text-xs">
                    <p className="font-semibold text-foreground">Candidate Preference</p>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-muted-foreground flex items-center gap-1">
                        <Clock className="h-3.5 w-3.5" /> Slot 1:{' '}
                        <strong className="text-foreground">
                          {selectedRow.hr_interview.preferred_slot_1
                            ? new Date(selectedRow.hr_interview.preferred_slot_1).toLocaleString()
                            : 'Not specified'}
                        </strong>
                      </span>
                      {selectedRow.hr_interview.preferred_slot_1 && (
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          className="h-6 px-2 text-[11px]"
                          onClick={() =>
                            setHrScheduledAt(toDateTimeLocalInput(selectedRow.hr_interview?.preferred_slot_1))
                          }
                        >
                          Use Slot 1
                        </Button>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-muted-foreground flex items-center gap-1">
                        <Clock className="h-3.5 w-3.5" /> Slot 2:{' '}
                        <strong className="text-foreground">
                          {selectedRow.hr_interview.preferred_slot_2
                            ? new Date(selectedRow.hr_interview.preferred_slot_2).toLocaleString()
                            : 'Not specified'}
                        </strong>
                      </span>
                      {selectedRow.hr_interview.preferred_slot_2 && (
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          className="h-6 px-2 text-[11px]"
                          onClick={() =>
                            setHrScheduledAt(toDateTimeLocalInput(selectedRow.hr_interview?.preferred_slot_2))
                          }
                        >
                          Use Slot 2
                        </Button>
                      )}
                    </div>

                    {selectedRow.hr_interview.candidate_notes && (
                      <p className="text-muted-foreground">
                        Candidate Notes:{' '}
                        <span className="text-foreground">{selectedRow.hr_interview.candidate_notes}</span>
                      </p>
                    )}

                    {selectedRow.hr_interview.interview_mode === 'in_office' && (
                      <p className="text-muted-foreground flex items-start gap-1">
                        <MapPin className="h-3.5 w-3.5 flex-shrink-0 mt-0.5 text-primary" />
                        <span>Venue: {selectedRow.hr_interview.office_address}</span>
                      </p>
                    )}
                  </div>

                  <div className="grid sm:grid-cols-2 gap-3">
                    <div className="space-y-1">
                      <Label>Status</Label>
                      <Select value={hrStatus} onValueChange={setHrStatus}>
                        <SelectTrigger><SelectValue /></SelectTrigger>
                        <SelectContent>
                          <SelectItem value="requested">Requested</SelectItem>
                          <SelectItem value="scheduled">Scheduled (Accept)</SelectItem>
                          <SelectItem value="completed">Completed</SelectItem>
                          <SelectItem value="cancelled">Cancelled (Reject Slot)</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="space-y-1">
                      <Label>Confirmed Date &amp; Time</Label>
                      <Input
                        type="datetime-local"
                        value={hrScheduledAt}
                        onChange={(e) => setHrScheduledAt(e.target.value)}
                      />
                    </div>
                  </div>
                  {selectedRow.hr_interview.interview_mode === 'zoom' && (
                    <div className="space-y-1">
                      <Label>Zoom Meeting Link</Label>
                      <Input
                        value={hrMeetingUrl}
                        onChange={(e) => setHrMeetingUrl(e.target.value)}
                        placeholder="https://zoom.us/j/..."
                      />
                    </div>
                  )}
                  <div className="space-y-1">
                    <Label>HR Remarks</Label>
                    <Textarea rows={2} value={hrNotes} onChange={(e) => setHrNotes(e.target.value)} />
                  </div>
                  <Button type="submit" disabled={savingHr}>
                    {savingHr ? 'Saving...' : 'Save HR Interview Schedule'}
                  </Button>
                </form>
              )}

              {/* Final Application Decision (Shortlist / Reject) */}
              <div className="border rounded-lg p-4 space-y-3 bg-muted/20">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <h4 className="font-semibold text-foreground">Final Application Decision</h4>
                  <Badge variant="outline">
                    {CAREER_STATUS_LABELS[selectedRow.overall_status] || selectedRow.overall_status}
                  </Badge>
                </div>
                <div className="space-y-1">
                  <Label htmlFor="decisionNotes">Decision Feedback / Notes for Candidate (Optional)</Label>
                  <Textarea
                    id="decisionNotes"
                    rows={2}
                    value={decisionNotes}
                    onChange={(e) => setDecisionNotes(e.target.value)}
                    placeholder="Optional note shown in candidate notification..."
                  />
                </div>
                <div className="flex flex-wrap gap-2">
                  <Button
                    type="button"
                    disabled={savingDecision !== null || selectedRow.overall_status === 'shortlisted'}
                    onClick={() => handleApplicationDecision('shortlisted')}
                    className="gap-1.5"
                  >
                    {savingDecision === 'shortlisted' ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <CheckCircle2 className="h-4 w-4" />
                    )}
                    Shortlist Candidate
                  </Button>
                  <Button
                    type="button"
                    variant="destructive"
                    disabled={savingDecision !== null || selectedRow.overall_status === 'rejected'}
                    onClick={() => handleApplicationDecision('rejected')}
                    className="gap-1.5"
                  >
                    {savingDecision === 'rejected' ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <XCircle className="h-4 w-4" />
                    )}
                    Reject Application
                  </Button>
                </div>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </Card>
  );
};

export default AdminCareerPipelineTab;
