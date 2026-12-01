import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Progress } from '@/components/ui/progress';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Textarea } from '@/components/ui/textarea';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import {
  Briefcase,
  Calendar,
  CheckCircle,
  Clock,
  Upload,
  FileText,
  User,
  Loader2,
  Send,
  Download,
  AlertCircle,
  XCircle,
  PlusCircle,
  ExternalLink,
  Ban,
  Building,
  HelpCircle
} from 'lucide-react';
import { useToast } from '@/hooks/use-toast';

interface InternshipApplication {
  id: string;
  application_code: string;
  duration_months: number;
  price_inr_snapshot: number;
  currency: string;
  mode: string;
  status: string;
  start_preference: string | null;
  statement: string | null;
  created_at: string;
  updated_at: string;
  internship_programs: {
    title: string;
    vertical: string;
    slug?: string;
  } | null;
}

interface LegacyInternship {
  id: string;
  course_id: string;
  status: string;
  start_date: string | null;
  end_date: string | null;
  mentor_name: string | null;
}

interface Task {
  id: string;
  title: string;
  description: string;
  week_number: number;
  due_date: string | null;
  status: string;
}

interface Submission {
  id: string;
  task_id: string;
  submission_url: string | null;
  notes: string | null;
  mentor_feedback: string | null;
  grade: string | null;
  submitted_at: string;
}

const DashboardInternship = () => {
  const { user } = useAuth();
  const { toast } = useToast();

  const [activeTab, setActiveTab] = useState<'applications' | 'workspace'>('applications');
  const [loading, setLoading] = useState(true);

  // Applications state
  const [applications, setApplications] = useState<InternshipApplication[]>([]);
  const [cancellingId, setCancellingId] = useState<string | null>(null);
  const [cancellingApp, setCancellingApp] = useState<InternshipApplication | null>(null);

  // Workspace tasks & submissions state
  const [legacyInternships, setLegacyInternships] = useState<LegacyInternship[]>([]);
  const [tasks, setTasks] = useState<Task[]>([]);
  const [submissions, setSubmissions] = useState<Submission[]>([]);
  const [submittingTask, setSubmittingTask] = useState<string | null>(null);
  const [submissionNotes, setSubmissionNotes] = useState<Record<string, string>>({});

  useEffect(() => {
    if (user) {
      fetchAllData();
    }
  }, [user]);

  const fetchAllData = async () => {
    setLoading(true);
    try {
      // 1. Fetch official internship applications
      const { data: appData, error: appErr } = await supabase
        .from('internship_applications')
        .select(`
          id,
          application_code,
          duration_months,
          price_inr_snapshot,
          currency,
          mode,
          status,
          start_preference,
          statement,
          created_at,
          updated_at,
          internship_programs (
            title,
            vertical,
            slug
          )
        `)
        .eq('user_id', user?.id)
        .order('created_at', { ascending: false });

      if (appErr) {
        console.warn('Error querying internship_applications:', appErr);
      } else {
        setApplications((appData as any) || []);
      }

      // 2. Fetch legacy/active internship workspace records if present
      const { data: internshipData } = await (supabase
        .from('internships') as any)
        .select('*')
        .eq('user_id', user?.id)
        .order('created_at', { ascending: false });

      if (internshipData && internshipData.length > 0) {
        setLegacyInternships(internshipData);
        const internshipIds = internshipData.map((i: any) => i.id);

        const { data: taskData } = await (supabase
          .from('internship_tasks') as any)
          .select('*')
          .in('internship_id', internshipIds)
          .order('week_number', { ascending: true });

        setTasks(taskData || []);

        const { data: submissionData } = await (supabase
          .from('internship_submissions') as any)
          .select('*')
          .eq('user_id', user?.id);

        setSubmissions(submissionData || []);
      }
    } catch (error) {
      console.error('Error fetching dashboard internship data:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleCancelApplication = async () => {
    if (!cancellingApp) return;

    setCancellingId(cancellingApp.id);
    try {
      const { error } = await supabase.rpc('cancel_internship_application', {
        p_application_id: cancellingApp.id,
      });

      if (error) {
        throw error;
      }

      toast({
        title: 'Application Cancelled',
        description: `Application ${cancellingApp.application_code} has been cancelled.`,
      });

      // Refetch applications list
      await fetchAllData();
    } catch (err: any) {
      console.error('Error cancelling application:', err);
      toast({
        title: 'Cancellation Failed',
        description: err.message || 'Unable to cancel this application.',
        variant: 'destructive',
      });
    } finally {
      setCancellingId(null);
      setCancellingApp(null);
    }
  };

  const handleSubmitTask = async (taskId: string) => {
    setSubmittingTask(taskId);
    try {
      const { error } = await (supabase
        .from('internship_submissions') as any)
        .insert({
          task_id: taskId,
          user_id: user?.id,
          notes: submissionNotes[taskId] || '',
          submission_url: null
        });

      if (error) throw error;

      toast({
        title: 'Submission Successful',
        description: 'Your task has been submitted for mentor review.'
      });

      fetchAllData();
      setSubmissionNotes(prev => ({ ...prev, [taskId]: '' }));
    } catch (error: any) {
      console.error('Error submitting task:', error);
      toast({
        title: 'Submission Failed',
        description: error.message || 'Please try again later.',
        variant: 'destructive'
      });
    } finally {
      setSubmittingTask(null);
    }
  };

  const getTaskSubmission = (taskId: string) => {
    return submissions.find(s => s.task_id === taskId);
  };

  const getApplicationStatusBadge = (status: string) => {
    switch (status) {
      case 'submitted':
        return (
          <Badge variant="outline" className="bg-amber-500/10 text-amber-700 dark:text-amber-300 border-amber-500/30">
            <Clock className="h-3 w-3 mr-1" /> Submitted (Under Review)
          </Badge>
        );
      case 'under_review':
        return (
          <Badge variant="outline" className="bg-blue-500/10 text-blue-700 dark:text-blue-300 border-blue-500/30">
            <Clock className="h-3 w-3 mr-1" /> Under Review
          </Badge>
        );
      case 'approved':
        return (
          <Badge className="bg-emerald-600 text-white hover:bg-emerald-700">
            <CheckCircle className="h-3 w-3 mr-1" /> Approved
          </Badge>
        );
      case 'payment_pending':
        return (
          <Badge variant="outline" className="bg-purple-500/10 text-purple-700 dark:text-purple-300 border-purple-500/30">
            Payment Pending
          </Badge>
        );
      case 'enrolled':
        return (
          <Badge className="bg-green-600 text-white hover:bg-green-700">
            <CheckCircle className="h-3 w-3 mr-1" /> Enrolled & Active
          </Badge>
        );
      case 'completed':
        return (
          <Badge className="bg-blue-600 text-white hover:bg-blue-700">
            <CheckCircle className="h-3 w-3 mr-1" /> Completed
          </Badge>
        );
      case 'rejected':
        return (
          <Badge variant="destructive">
            <XCircle className="h-3 w-3 mr-1" /> Rejected
          </Badge>
        );
      case 'cancelled':
        return (
          <Badge variant="secondary" className="text-muted-foreground">
            <Ban className="h-3 w-3 mr-1" /> Cancelled
          </Badge>
        );
      default:
        return <Badge variant="outline">{status}</Badge>;
    }
  };

  const calculateProgress = (internshipId: string) => {
    const internshipTasks = tasks.filter(t =>
      legacyInternships.find(i => i.id === internshipId)
    );
    const completedTasks = internshipTasks.filter(t =>
      submissions.some(s => s.task_id === t.id)
    ).length;
    return internshipTasks.length > 0
      ? Math.round((completedTasks / internshipTasks.length) * 100)
      : 0;
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  const hasWorkspace = legacyInternships.length > 0;
  const activeInternship = legacyInternships[0];

  return (
    <div className="space-y-6 max-w-5xl mx-auto">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h2 className="text-2xl font-heading font-bold">Internship Portal</h2>
          <p className="text-muted-foreground text-sm">
            Track your internship applications, admissions review, and project milestones
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button asChild size="sm" className="gap-1.5">
            <Link to="/internships/enroll">
              <PlusCircle className="h-4 w-4" /> Apply for Internship
            </Link>
          </Button>
        </div>
      </div>

      {/* Main Tabs (Applications vs Active Workspace) */}
      <Tabs value={activeTab} onValueChange={(val: any) => setActiveTab(val)}>
        <TabsList className="mb-4">
          <TabsTrigger value="applications" className="gap-2">
            <FileText className="h-4 w-4" />
            My Applications ({applications.length})
          </TabsTrigger>
          {hasWorkspace && (
            <TabsTrigger value="workspace" className="gap-2">
              <Briefcase className="h-4 w-4" />
              Active Workspace
            </TabsTrigger>
          )}
        </TabsList>

        {/* TAB 1: Applications */}
        <TabsContent value="applications" className="space-y-4">
          {applications.length === 0 ? (
            <Card className="shadow-card">
              <CardContent className="py-16 text-center space-y-4">
                <Briefcase className="h-16 w-16 mx-auto text-muted-foreground/40" />
                <div className="space-y-1">
                  <h3 className="text-lg font-semibold">No Internship Applications Yet</h3>
                  <p className="text-sm text-muted-foreground max-w-md mx-auto">
                    You have not submitted any internship applications. Browse our active IT and
                    specialized tracks and submit your application.
                  </p>
                </div>
                <Button asChild>
                  <Link to="/internships/enroll">
                    Explore & Apply for Internships
                  </Link>
                </Button>
              </CardContent>
            </Card>
          ) : (
            <div className="space-y-4">
              {applications.map((app) => {
                const programTitle = app.internship_programs?.title || 'Technical Internship Track';
                const vertical = app.internship_programs?.vertical || 'IT';
                const isSubmitted = app.status === 'submitted';

                return (
                  <Card key={app.id} className="shadow-card hover:shadow-md transition-shadow">
                    <CardHeader className="pb-3">
                      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
                        <div className="space-y-1">
                          <div className="flex items-center gap-2">
                            <CardTitle className="text-lg font-bold">{programTitle}</CardTitle>
                            <Badge variant="outline" className="text-xs uppercase font-mono">
                              {vertical}
                            </Badge>
                          </div>
                          <p className="text-xs text-muted-foreground font-mono">
                            Application Code: <span className="text-foreground font-semibold">{app.application_code}</span>
                          </p>
                        </div>
                        <div>
                          {getApplicationStatusBadge(app.status)}
                        </div>
                      </div>
                    </CardHeader>

                    <CardContent className="space-y-4 pt-1">
                      {/* Meta Grid */}
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 p-3 bg-muted/40 rounded-lg text-xs">
                        <div>
                          <span className="text-muted-foreground">Duration</span>
                          <p className="font-semibold text-sm">{app.duration_months} Months</p>
                        </div>
                        <div>
                          <span className="text-muted-foreground">Mode</span>
                          <p className="font-semibold text-sm capitalize">{app.mode}</p>
                        </div>
                        <div>
                          <span className="text-muted-foreground">Tuition Fee</span>
                          <p className="font-semibold text-sm">
                            ₹{app.price_inr_snapshot?.toLocaleString()} {app.currency}
                          </p>
                        </div>
                        <div>
                          <span className="text-muted-foreground">Applied On</span>
                          <p className="font-semibold text-sm">
                            {new Date(app.created_at).toLocaleDateString('en-IN', {
                              day: 'numeric',
                              month: 'short',
                              year: 'numeric',
                            })}
                          </p>
                        </div>
                      </div>

                      {/* Additional Details */}
                      <div className="flex flex-wrap items-center justify-between gap-2 text-xs pt-1">
                        <div className="flex items-center gap-2 text-muted-foreground">
                          <Calendar className="h-3.5 w-3.5" />
                          <span>
                            Start Preference:{' '}
                            <strong className="text-foreground">
                              {app.start_preference
                                ? new Date(app.start_preference).toLocaleDateString('en-IN', {
                                    day: 'numeric',
                                    month: 'short',
                                    year: 'numeric',
                                  })
                                : 'Immediate Next Batch'}
                            </strong>
                          </span>
                        </div>

                        {/* Actions */}
                        {isSubmitted && (
                          <Button
                            variant="outline"
                            size="sm"
                            className="text-destructive hover:text-destructive hover:bg-destructive/10 border-destructive/30 h-8"
                            onClick={() => setCancellingApp(app)}
                            disabled={cancellingId === app.id}
                          >
                            {cancellingId === app.id ? (
                              <Loader2 className="h-3.5 w-3.5 animate-spin mr-1" />
                            ) : (
                              <Ban className="h-3.5 w-3.5 mr-1" />
                            )}
                            Cancel Application
                          </Button>
                        )}
                      </div>

                      {/* Statement snippet */}
                      {app.statement && (
                        <div className="p-2.5 bg-muted/20 border rounded text-xs text-muted-foreground">
                          <span className="font-medium text-foreground">Statement of Purpose: </span>
                          "{app.statement}"
                        </div>
                      )}
                    </CardContent>
                  </Card>
                );
              })}
            </div>
          )}
        </TabsContent>

        {/* TAB 2: Workspace (Weekly Tasks, Submissions, Documents) */}
        {hasWorkspace && activeInternship && (
          <TabsContent value="workspace" className="space-y-6">
            {/* Overview Card */}
            <Card className="shadow-card">
              <CardHeader>
                <div className="flex items-center justify-between">
                  <CardTitle className="flex items-center gap-2">
                    <Briefcase className="h-5 w-5" />
                    Current Project Assignment
                  </CardTitle>
                  <Badge className="bg-emerald-600 text-white">Active</Badge>
                </div>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid gap-4 md:grid-cols-3">
                  <div className="flex items-center gap-3">
                    <Calendar className="h-5 w-5 text-muted-foreground" />
                    <div>
                      <p className="text-xs text-muted-foreground">Duration</p>
                      <p className="font-medium text-sm">
                        {activeInternship.start_date
                          ? new Date(activeInternship.start_date).toLocaleDateString('en-IN', { month: 'short', day: 'numeric' })
                          : 'Not started'
                        }
                        {' - '}
                        {activeInternship.end_date
                          ? new Date(activeInternship.end_date).toLocaleDateString('en-IN', { month: 'short', day: 'numeric' })
                          : 'Ongoing'
                        }
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-3">
                    <User className="h-5 w-5 text-muted-foreground" />
                    <div>
                      <p className="text-xs text-muted-foreground">Assigned Mentor</p>
                      <p className="font-medium text-sm">{activeInternship.mentor_name || 'Academic Lead Assigned'}</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-3">
                    <CheckCircle className="h-5 w-5 text-muted-foreground" />
                    <div>
                      <p className="text-xs text-muted-foreground">Completion Progress</p>
                      <p className="font-medium text-sm">{calculateProgress(activeInternship.id)}% Complete</p>
                    </div>
                  </div>
                </div>
                <Progress value={calculateProgress(activeInternship.id)} className="h-2" />
              </CardContent>
            </Card>

            {/* Tasks & Submissions */}
            <Card className="shadow-card">
              <CardHeader>
                <CardTitle>Weekly Tasks</CardTitle>
              </CardHeader>
              <CardContent>
                <Tabs defaultValue="pending">
                  <TabsList className="mb-4">
                    <TabsTrigger value="pending">Pending</TabsTrigger>
                    <TabsTrigger value="submitted">Submitted</TabsTrigger>
                    <TabsTrigger value="reviewed">Reviewed</TabsTrigger>
                  </TabsList>

                  <TabsContent value="pending">
                    <div className="space-y-4">
                      {tasks.filter(t => !getTaskSubmission(t.id)).length === 0 ? (
                        <div className="text-center py-8 text-muted-foreground">
                          <CheckCircle className="h-12 w-12 mx-auto mb-4 opacity-50 text-emerald-600" />
                          <p>All active tasks completed!</p>
                        </div>
                      ) : (
                        tasks.filter(t => !getTaskSubmission(t.id)).map(task => (
                          <Card key={task.id} className="border">
                            <CardContent className="pt-4">
                              <div className="flex items-start justify-between mb-4">
                                <div>
                                  <Badge variant="outline" className="mb-2">Week {task.week_number}</Badge>
                                  <h4 className="font-semibold">{task.title}</h4>
                                  <p className="text-sm text-muted-foreground mt-1">{task.description}</p>
                                </div>
                                {task.due_date && (
                                  <div className="text-right text-xs">
                                    <p className="text-muted-foreground">Due</p>
                                    <p className="font-medium">
                                      {new Date(task.due_date).toLocaleDateString('en-IN')}
                                    </p>
                                  </div>
                                )}
                              </div>
                              <div className="space-y-3">
                                <Textarea
                                  placeholder="Add notes about your work and repository links..."
                                  value={submissionNotes[task.id] || ''}
                                  onChange={(e) => setSubmissionNotes(prev => ({
                                    ...prev,
                                    [task.id]: e.target.value
                                  }))}
                                />
                                <div className="flex gap-2">
                                  <Button
                                    onClick={() => handleSubmitTask(task.id)}
                                    disabled={submittingTask === task.id}
                                    size="sm"
                                  >
                                    {submittingTask === task.id ? (
                                      <Loader2 className="h-4 w-4 animate-spin mr-2" />
                                    ) : (
                                      <Send className="h-4 w-4 mr-2" />
                                    )}
                                    Submit Task
                                  </Button>
                                </div>
                              </div>
                            </CardContent>
                          </Card>
                        ))
                      )}
                    </div>
                  </TabsContent>

                  <TabsContent value="submitted">
                    <div className="space-y-4">
                      {submissions.filter(s => !s.mentor_feedback).length === 0 ? (
                        <div className="text-center py-8 text-muted-foreground">
                          <Clock className="h-12 w-12 mx-auto mb-4 opacity-50" />
                          <p>No submissions currently awaiting review</p>
                        </div>
                      ) : (
                        submissions.filter(s => !s.mentor_feedback).map(submission => {
                          const task = tasks.find(t => t.id === submission.task_id);
                          return (
                            <Card key={submission.id} className="border">
                              <CardContent className="pt-4">
                                <div className="flex items-start justify-between">
                                  <div>
                                    <Badge variant="outline" className="mb-2 bg-yellow-50 text-yellow-700">
                                      <Clock className="h-3 w-3 mr-1" />
                                      Pending Mentor Review
                                    </Badge>
                                    <h4 className="font-semibold">{task?.title}</h4>
                                    <p className="text-xs text-muted-foreground mt-1">
                                      Submitted on {new Date(submission.submitted_at).toLocaleDateString('en-IN')}
                                    </p>
                                  </div>
                                </div>
                              </CardContent>
                            </Card>
                          );
                        })
                      )}
                    </div>
                  </TabsContent>

                  <TabsContent value="reviewed">
                    <div className="space-y-4">
                      {submissions.filter(s => s.mentor_feedback).length === 0 ? (
                        <div className="text-center py-8 text-muted-foreground">
                          <FileText className="h-12 w-12 mx-auto mb-4 opacity-50" />
                          <p>No reviewed submissions yet</p>
                        </div>
                      ) : (
                        submissions.filter(s => s.mentor_feedback).map(submission => {
                          const task = tasks.find(t => t.id === submission.task_id);
                          return (
                            <Card key={submission.id} className="border">
                              <CardContent className="pt-4">
                                <div className="flex items-start justify-between mb-3">
                                  <div>
                                    <Badge variant="outline" className="mb-2 bg-green-50 text-green-700">
                                      <CheckCircle className="h-3 w-3 mr-1" />
                                      Reviewed
                                    </Badge>
                                    <h4 className="font-semibold">{task?.title}</h4>
                                  </div>
                                  {submission.grade && (
                                    <Badge className="bg-primary">{submission.grade}</Badge>
                                  )}
                                </div>
                                <div className="p-3 bg-muted rounded-lg">
                                  <p className="text-xs font-semibold mb-1">Mentor Feedback</p>
                                  <p className="text-xs text-muted-foreground">{submission.mentor_feedback}</p>
                                </div>
                              </CardContent>
                            </Card>
                          );
                        })
                      )}
                    </div>
                  </TabsContent>
                </Tabs>
              </CardContent>
            </Card>

            {/* Documents */}
            <div className="grid gap-4 md:grid-cols-2">
              <Card className="shadow-card">
                <CardHeader>
                  <CardTitle className="text-base">Internship Offer Letter</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <FileText className="h-7 w-7 text-primary" />
                      <div>
                        <p className="font-medium text-sm">Official Offer Letter</p>
                        <p className="text-xs text-muted-foreground">Verified enrollment document</p>
                      </div>
                    </div>
                    <Button variant="outline" size="sm">
                      <Download className="h-4 w-4 mr-1.5" />
                      Download
                    </Button>
                  </div>
                </CardContent>
              </Card>

              <Card className="shadow-card">
                <CardHeader>
                  <CardTitle className="text-base">Completion Certificate</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <FileText className="h-7 w-7 text-muted-foreground" />
                      <div>
                        <p className="font-medium text-sm">Verified Certificate</p>
                        <p className="text-xs text-muted-foreground">
                          {activeInternship.status === 'completed'
                            ? 'Available for download'
                            : 'Complete all weekly assignments to unlock'}
                        </p>
                      </div>
                    </div>
                    <Button
                      variant="outline"
                      size="sm"
                      disabled={activeInternship.status !== 'completed'}
                    >
                      <Download className="h-4 w-4 mr-1.5" />
                      Download
                    </Button>
                  </div>
                </CardContent>
              </Card>
            </div>
          </TabsContent>
        )}
      </Tabs>

      {/* Cancellation Confirmation Dialog */}
      <AlertDialog open={Boolean(cancellingApp)} onOpenChange={(open) => !open && setCancellingApp(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Cancel Internship Application?</AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to cancel your application for{' '}
              <strong>{cancellingApp?.internship_programs?.title || 'this track'}</strong> (
              <span className="font-mono">{cancellingApp?.application_code}</span>)?
              This action cannot be undone. You may submit a new application at any time.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={Boolean(cancellingId)}>Keep Application</AlertDialogCancel>
            <AlertDialogAction
              onClick={(e) => {
                e.preventDefault();
                handleCancelApplication();
              }}
              disabled={Boolean(cancellingId)}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              {cancellingId ? (
                <Loader2 className="h-4 w-4 animate-spin mr-1" />
              ) : (
                <Ban className="h-4 w-4 mr-1" />
              )}
              Confirm Cancellation
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
};

export default DashboardInternship;
