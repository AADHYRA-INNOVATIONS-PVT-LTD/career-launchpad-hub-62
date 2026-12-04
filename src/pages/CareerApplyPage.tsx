import { useState, useEffect, useCallback } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import Navbar from '@/components/layout/Navbar';
import Footer from '@/components/layout/Footer';
import { useAuth } from '@/contexts/AuthContext';
import { supabase } from '@/integrations/supabase/client';
import { ensureFreshSession, extractFunctionError } from '@/lib/supabaseFunctions';
import { useToast } from '@/hooks/use-toast';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Badge } from '@/components/ui/badge';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import MCQTest, { MCQQuestionItem, MCQDetailedAnswer } from '@/components/interview/MCQTest';
import CodingTest, { CodingProblemItem } from '@/components/interview/CodingTest';
import PaymentModal from '@/components/shared/PaymentModal';
import CareerHRScheduleCard from '@/components/career/CareerHRScheduleCard';
import { ProctoringViolationType } from '@/hooks/useWebcamProctoring';
import {
  CareerApplication,
  CareerHRInterview,
  CareerRole,
  CareerRoundAttemptSummary,
  CAREER_STATUS_LABELS,
  FALLBACK_CAREER_ROLES,
  getRoundRetakeStatus,
} from '@/types/career';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Briefcase,
  Calendar,
  CheckCircle2,
  Code,
  CreditCard,
  FileText,
  IndianRupee,
  Loader2,
  MapPin,
  ShieldAlert,
  Upload,
  Video,
  Building2,
  Clock,
  Award,
} from 'lucide-react';

const CareerApplyPage = () => {
  const { roleSlug } = useParams<{ roleSlug: string }>();
  const navigate = useNavigate();
  const { user, profile, studentProfile } = useAuth();
  const { toast } = useToast();

  const [loading, setLoading] = useState(true);
  const [role, setRole] = useState<CareerRole | null>(null);
  const [backendPending, setBackendPending] = useState(false);
  const [application, setApplication] = useState<CareerApplication | null>(null);
  const [hrInterview, setHrInterview] = useState<CareerHRInterview | null>(null);
  const [attemptsByRound, setAttemptsByRound] = useState<Partial<Record<'mcq' | 'coding', CareerRoundAttemptSummary>>>({});

  // Step 2 Registration form state
  const [submittingReg, setSubmittingReg] = useState(false);
  const [resumeFile, setResumeFile] = useState<File | null>(null);
  const [regForm, setRegForm] = useState({
    fullName: '',
    email: '',
    mobile: '',
    experienceLevel: 'fresher' as 'fresher' | 'experienced',
    yearsOfExperience: '0',
    highestQualification: '',
    collegeOrCompany: '',
    city: '',
    skills: '',
    coverNote: '',
  });

  // Active MCQ / Coding session state
  const [startingRound, setStartingRound] = useState(false);
  const [activeMcqSession, setActiveMcqSession] = useState<{
    attemptId: string;
    expiresAt: string;
    timeLimit: number;
    questions: MCQQuestionItem[];
  } | null>(null);

  const [activeCodingSession, setActiveCodingSession] = useState<{
    attemptId: string;
    expiresAt: string;
    timeLimit: number;
    problems: CodingProblemItem[];
  } | null>(null);

  // Step 5 HR Scheduling state
  const [hrMode, setHrMode] = useState<'zoom' | 'in_office'>('zoom');
  const [preferredSlot1, setPreferredSlot1] = useState('');
  const [preferredSlot2, setPreferredSlot2] = useState('');
  const [candidateNotes, setCandidateNotes] = useState('');
  const [savingHr, setSavingHr] = useState(false);

  // Step 6 Payment modal
  const [showPaymentModal, setShowPaymentModal] = useState(false);

  // Pre-fill profile fields when loaded
  useEffect(() => {
    setRegForm((prev) => ({
      ...prev,
      fullName: prev.fullName || profile?.full_name || '',
      email: prev.email || user?.email || '',
      mobile: prev.mobile || profile?.mobile || '',
      highestQualification: prev.highestQualification || profile?.qualification || studentProfile?.degree || '',
      collegeOrCompany: prev.collegeOrCompany || studentProfile?.college || '',
      skills:
        prev.skills ||
        (Array.isArray(studentProfile?.skills) ? studentProfile.skills.join(', ') : ''),
    }));
  }, [profile, studentProfile, user]);

  const loadData = useCallback(async () => {
    if (!roleSlug || !user) return;
    try {
      const { data: roleData, error: roleErr } = await (supabase as any)
        .from('career_roles')
        .select('*')
        .eq('slug', roleSlug)
        .eq('is_active', true)
        .maybeSingle();

      if (roleErr) {
        const fallback = FALLBACK_CAREER_ROLES.find((r) => r.slug === roleSlug) || null;
        if (fallback) {
          setBackendPending(true);
          setRole(fallback);
          setApplication(null);
          setHrInterview(null);
          setLoading(false);
          return;
        }
        setRole(null);
        setLoading(false);
        return;
      }

      if (!roleData) {
        setRole(null);
        setLoading(false);
        return;
      }

      setBackendPending(false);

      const normalizedRole: CareerRole = {
        ...roleData,
        skills: Array.isArray(roleData.skills) ? roleData.skills : [],
      };
      setRole(normalizedRole);

      const { data: appData } = await (supabase as any)
        .from('career_applications')
        .select('*')
        .eq('user_id', user.id)
        .eq('career_role_id', normalizedRole.id)
        .order('created_at', { ascending: false })
        .limit(1)
        .maybeSingle();

      if (appData) {
        setApplication(appData as CareerApplication);

        const [{ data: hrData }, { data: attemptRows }] = await Promise.all([
          (supabase as any)
            .from('career_hr_interviews')
            .select('*')
            .eq('application_id', appData.id)
            .maybeSingle(),
          (supabase as any)
            .from('career_round_attempts')
            .select('round, status, passed, completed_at, started_at')
            .eq('application_id', appData.id),
        ]);

        if (hrData) {
          setHrInterview(hrData as CareerHRInterview);
          setHrMode(hrData.interview_mode || 'zoom');
          if (hrData.candidate_notes) setCandidateNotes(hrData.candidate_notes);
        }

        const nextAttempts: Partial<Record<'mcq' | 'coding', CareerRoundAttemptSummary>> = {};
        if (Array.isArray(attemptRows)) {
          for (const row of attemptRows) {
            if (row?.round === 'mcq' || row?.round === 'coding') {
              nextAttempts[row.round] = row as CareerRoundAttemptSummary;
            }
          }
        }
        setAttemptsByRound(nextAttempts);
      } else {
        setApplication(null);
        setHrInterview(null);
        setAttemptsByRound({});
      }
    } catch (err) {
      console.error('Failed loading career application flow:', err);
    } finally {
      setLoading(false);
    }
  }, [roleSlug, user]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  // Realtime sync while on page
  useEffect(() => {
    if (!user || !application?.id) return;

    const channel = supabase
      .channel(`career-app-${application.id}`)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'career_applications',
          filter: `id=eq.${application.id}`,
        },
        () => {
          loadData();
        },
      )
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'career_hr_interviews',
          filter: `application_id=eq.${application.id}`,
        },
        () => {
          loadData();
        },
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [user, application?.id, loadData]);

  // Step 2: Submit registration & resume
  const handleRegistrationSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !role) return;

    if (backendPending) {
      toast({
        title: 'Supabase Migrations Pending',
        description: 'Please run 20260606000000_career_assessment_pipeline.sql and 20260607000000_seed_career_roles_and_questions.sql in your Supabase SQL Editor to enable saving.',
        variant: 'destructive',
      });
      return;
    }

    if (!regForm.fullName.trim() || !regForm.email.trim() || !regForm.mobile.trim() || !regForm.highestQualification.trim()) {
      toast({
        title: 'Missing Required Details',
        description: 'Please fill in your full name, email, mobile number, and highest qualification.',
        variant: 'destructive',
      });
      return;
    }

    setSubmittingReg(true);
    try {
      let resumePath: string | null = studentProfile?.resume_path || null;

      if (resumeFile) {
        const cleanName = resumeFile.name.replace(/[^a-zA-Z0-9._-]/g, '_');
        const path = `${user.id}/career-${role.slug}-${Date.now()}-${cleanName}`;
        const { error: uploadErr } = await supabase.storage
          .from('student-resumes')
          .upload(path, resumeFile, { upsert: true });

        if (uploadErr) {
          throw new Error(`Resume upload failed: ${uploadErr.message}`);
        }
        resumePath = path;
      }

      const skillsArray = regForm.skills
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);

      const { data, error } = await (supabase as any).rpc('register_career_application', {
        p_role_slug: role.slug,
        p_full_name: regForm.fullName.trim(),
        p_email: regForm.email.trim(),
        p_mobile: regForm.mobile.trim(),
        p_experience_level: regForm.experienceLevel,
        p_years_of_experience: Number(regForm.yearsOfExperience) || 0,
        p_highest_qualification: regForm.highestQualification.trim(),
        p_college_or_company: regForm.collegeOrCompany.trim() || null,
        p_city: regForm.city.trim() || null,
        p_skills: skillsArray,
        p_resume_path: resumePath,
        p_cover_note: regForm.coverNote.trim() || null,
      });

      if (error) {
        if (error.message?.includes('email_not_verified')) {
          throw new Error('Please verify your email address before submitting a career application.');
        }
        if (error.message?.includes('reapply_cooldown_active')) {
          throw new Error('You must complete the 30-day cooldown period before re-applying for this role.');
        }
        if (error.message?.includes('duplicate_application')) {
          await loadData();
          return;
        }
        throw new Error(error.message || 'Registration failed');
      }

      setApplication(data as CareerApplication);
      toast({
        title: 'Registration Saved!',
        description: `Application ${data.application_code} created. Proceed to Step 3: MCQ Round.`,
      });
    } catch (err) {
      toast({
        title: 'Registration Failed',
        description: err instanceof Error ? err.message : 'Unable to save registration',
        variant: 'destructive',
      });
    } finally {
      setSubmittingReg(false);
    }
  };

  // Step 3: Start MCQ Round
  const handleStartMCQ = async () => {
    if (!application) return;
    setStartingRound(true);
    try {
      await ensureFreshSession();
      const { data, error } = await supabase.functions.invoke('career-start-round', {
        body: { application_id: application.id, round: 'mcq' },
      });

      if (error || data?.error) {
        throw new Error(await extractFunctionError(data, error, 'Could not start MCQ round'));
      }

      setActiveMcqSession({
        attemptId: data.attempt_id,
        expiresAt: data.expires_at,
        timeLimit: data.time_limit_minutes,
        questions: data.questions || [],
      });
      await loadData();
    } catch (err) {
      toast({
        title: 'Cannot Start MCQ Round',
        description: err instanceof Error ? err.message : 'Please try again',
        variant: 'destructive',
      });
    } finally {
      setStartingRound(false);
    }
  };

  const handleProctoringWarning = async (
    attemptId: string,
    type: ProctoringViolationType,
    warningNumber: number,
    details?: Record<string, unknown>,
  ) => {
    try {
      await supabase.functions.invoke('career-terminate-attempt', {
        body: {
          attempt_id: attemptId,
          event_type: type,
          action: 'warning',
          warning_number: warningNumber,
          details: details || {},
        },
      });
    } catch (err) {
      console.warn('Failed logging warning:', err);
    }
  };

  const handleProctoringTerminate = async (attemptId: string, reason?: ProctoringViolationType) => {
    try {
      await supabase.functions.invoke('career-terminate-attempt', {
        body: {
          attempt_id: attemptId,
          event_type: reason || 'tab_switch',
          action: 'terminate',
        },
      });
    } catch (err) {
      console.error('Failed terminating attempt:', err);
    } finally {
      setActiveMcqSession(null);
      setActiveCodingSession(null);
      await loadData();
    }
  };

  const handleMCQComplete = async (
    _answers: Record<string, string>,
    _score: number,
    detailedAnswers?: Record<string, MCQDetailedAnswer>,
  ) => {
    if (!activeMcqSession) return;
    try {
      await ensureFreshSession();
      const { data, error } = await supabase.functions.invoke('career-submit-mcq', {
        body: {
          attempt_id: activeMcqSession.attemptId,
          answers: detailedAnswers || {},
        },
      });

      if (error || data?.error) {
        throw new Error(await extractFunctionError(data, error, 'Failed submitting MCQ answers'));
      }

      setActiveMcqSession(null);
      await loadData();

      toast({
        title: data.passed ? 'MCQ Round Passed!' : 'MCQ Round Completed',
        description: `Score: ${data.score}/${data.maxScore} (${data.percentage}%).`,
        variant: data.passed ? 'default' : 'destructive',
      });
    } catch (err) {
      toast({
        title: 'Submission Error',
        description: err instanceof Error ? err.message : 'Failed to grade MCQ',
        variant: 'destructive',
      });
    }
  };

  // Step 4: Start Coding Round
  const handleStartCoding = async () => {
    if (!application) return;
    setStartingRound(true);
    try {
      await ensureFreshSession();
      const { data, error } = await supabase.functions.invoke('career-start-round', {
        body: { application_id: application.id, round: 'coding' },
      });

      if (error || data?.error) {
        throw new Error(await extractFunctionError(data, error, 'Could not start Coding round'));
      }

      setActiveCodingSession({
        attemptId: data.attempt_id,
        expiresAt: data.expires_at,
        timeLimit: data.time_limit_minutes,
        problems: data.problems || [],
      });
      await loadData();
    } catch (err) {
      toast({
        title: 'Cannot Start Coding Round',
        description: err instanceof Error ? err.message : 'Please try again',
        variant: 'destructive',
      });
    } finally {
      setStartingRound(false);
    }
  };

  const handleRunSampleCode = async (problemId: string, language: string, code: string) => {
    if (!activeCodingSession) {
      throw new Error('No active coding session');
    }
    await ensureFreshSession();
    const { data, error } = await supabase.functions.invoke('career-run-code', {
      body: {
        attempt_id: activeCodingSession.attemptId,
        mode: 'sample',
        problem_id: problemId,
        language,
        code,
      },
    });
    if (error || data?.error) {
      throw new Error(await extractFunctionError(data, error, 'Code execution failed'));
    }
    return {
      passedCases: data.passedCases,
      totalCases: data.totalCases,
      results: data.results || [],
    };
  };

  const handleCodingComplete = async (solutions: Record<string, { code: string; language: string; passed: boolean }>) => {
    if (!activeCodingSession) return;
    try {
      await ensureFreshSession();
      const { data, error } = await supabase.functions.invoke('career-run-code', {
        body: {
          attempt_id: activeCodingSession.attemptId,
          mode: 'submit',
          solutions,
        },
      });

      if (error || data?.error) {
        throw new Error(await extractFunctionError(data, error, 'Coding submission failed'));
      }

      setActiveCodingSession(null);
      await loadData();

      toast({
        title: data.passed ? 'Coding Round Passed!' : 'Coding Round Completed',
        description: `Passed ${data.score}/${data.maxScore} test cases (${data.percentage}%).`,
        variant: data.passed ? 'default' : 'destructive',
      });
    } catch (err) {
      toast({
        title: 'Submission Error',
        description: err instanceof Error ? err.message : 'Failed submitting code',
        variant: 'destructive',
      });
    }
  };

  // Step 5: HR Interview Slot Preference
  const handleHRSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!application) return;

    setSavingHr(true);
    try {
      const { data, error } = await (supabase as any).rpc('request_hr_interview_slot', {
        p_application_id: application.id,
        p_interview_mode: hrMode,
        p_preferred_slot_1: preferredSlot1 ? new Date(preferredSlot1).toISOString() : null,
        p_preferred_slot_2: preferredSlot2 ? new Date(preferredSlot2).toISOString() : null,
        p_candidate_notes: candidateNotes.trim() || null,
      });

      if (error) {
        throw new Error(error.message || 'Failed to save HR interview preference');
      }

      setHrInterview(data as CareerHRInterview);
      await loadData();
      toast({
        title: 'HR Interview Preference Saved',
        description: 'Step 6 (Evaluation Fee Payment) is now unlocked.',
      });
    } catch (err) {
      toast({
        title: 'Could Not Save Preference',
        description: err instanceof Error ? err.message : 'Please try again',
        variant: 'destructive',
      });
    } finally {
      setSavingHr(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-background flex flex-col">
        <Navbar />
        <div className="flex-1 flex items-center justify-center">
          <Loader2 className="h-8 w-8 animate-spin text-primary" />
        </div>
        <Footer />
      </div>
    );
  }

  if (!role) {
    return (
      <div className="min-h-screen bg-background flex flex-col">
        <Navbar />
        <div className="flex-1 container py-16 text-center max-w-xl">
          <h1 className="text-2xl font-bold mb-3">Career Role Not Found</h1>
          <p className="text-muted-foreground mb-6">
            This role may no longer be active or the database migration has not been applied yet.
          </p>
          <Link to="/career">
            <Button>Back to Careers</Button>
          </Link>
        </div>
        <Footer />
      </div>
    );
  }

  // Active full-width test view when MCQ or Coding is underway
  if (activeMcqSession) {
    return (
      <div className="min-h-screen bg-background py-6">
        <div className="container max-w-6xl space-y-4">
          <div className="flex items-center justify-between border-b pb-3">
            <div>
              <Badge variant="outline" className="mb-1">{role.title}</Badge>
              <h1 className="text-xl font-heading font-bold">Step 3: AI-Proctored MCQ Assessment</h1>
            </div>
            <Badge variant="destructive">Tab Switching = Instant Termination</Badge>
          </div>
          <MCQTest
            questions={activeMcqSession.questions}
            timeLimit={activeMcqSession.timeLimit}
            expiresAt={activeMcqSession.expiresAt}
            onComplete={handleMCQComplete}
            onDisqualify={(reason) => handleProctoringTerminate(activeMcqSession.attemptId, reason)}
            onProctoringWarning={(type, warnNum, details) =>
              handleProctoringWarning(activeMcqSession.attemptId, type, warnNum, details)
            }
          />
        </div>
      </div>
    );
  }

  if (activeCodingSession) {
    return (
      <div className="min-h-screen bg-background py-6">
        <div className="container max-w-7xl space-y-4">
          <div className="flex items-center justify-between border-b pb-3">
            <div>
              <Badge variant="outline" className="mb-1">{role.title}</Badge>
              <h1 className="text-xl font-heading font-bold">Step 4: AI-Proctored Coding Round</h1>
            </div>
            <Badge variant="destructive">Tab Switching = Instant Termination</Badge>
          </div>
          <CodingTest
            problems={activeCodingSession.problems}
            timeLimit={activeCodingSession.timeLimit}
            expiresAt={activeCodingSession.expiresAt}
            onRunCode={handleRunSampleCode}
            onComplete={handleCodingComplete}
            onDisqualify={(reason) => handleProctoringTerminate(activeCodingSession.attemptId, reason)}
            onProctoringWarning={(type, warnNum, details) =>
              handleProctoringWarning(activeCodingSession.attemptId, type, warnNum, details)
            }
          />
        </div>
      </div>
    );
  }

  const currentStep = application ? application.current_step : 2;
  const isDisqualified = application?.overall_status === 'disqualified';
  const isRejected = application?.overall_status === 'rejected';
  const isMcqFailed = application?.overall_status === 'mcq_failed';
  const isCodingFailed = application?.overall_status === 'coding_failed';
  const isPaid = application?.payment_status === 'paid' || application?.overall_status === 'paid';
  const failedRound: 'mcq' | 'coding' | null = isMcqFailed ? 'mcq' : isCodingFailed ? 'coding' : null;
  const failedAttempt = failedRound ? attemptsByRound[failedRound] : undefined;
  const retakeStatus = getRoundRetakeStatus(failedAttempt?.completed_at || application?.updated_at);
  const rejectionRetakeStatus = getRoundRetakeStatus(application?.rejected_at || application?.updated_at);

  const stepperItems = [
    { id: 1, title: 'Select Role', icon: Briefcase },
    { id: 2, title: 'Registration', icon: FileText },
    { id: 3, title: 'MCQ Round', icon: CheckCircle2 },
    { id: 4, title: role.requires_coding ? 'Coding Round' : 'Coding (Skipped)', icon: Code },
    { id: 5, title: 'HR Interview', icon: Calendar },
    { id: 6, title: 'Evaluation Fee', icon: CreditCard },
  ];

  return (
    <div className="min-h-screen bg-background flex flex-col">
      <Navbar />
      <main className="flex-1 container py-8 max-w-4xl space-y-6">
        <div className="flex items-center justify-between flex-wrap gap-3">
          <Link to="/career">
            <Button variant="ghost" size="sm" className="gap-2">
              <ArrowLeft className="h-4 w-4" /> Back to Careers
            </Button>
          </Link>
          <div className="flex items-center gap-2">
            {application && (
              <Badge variant="outline" className="font-mono">
                {application.application_code}
              </Badge>
            )}
            <Link to="/dashboard">
              <Button variant="outline" size="sm">View in Dashboard</Button>
            </Link>
          </div>
        </div>

        {/* Role Header Card */}
        <Card className="gradient-hero text-primary-foreground border-0 shadow-card">
          <CardContent className="p-6">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div>
                <Badge className="bg-white/20 text-white border-white/30 mb-2">{role.category}</Badge>
                <h1 className="font-heading text-2xl md:text-3xl font-bold">{role.title}</h1>
                <p className="text-sm text-white/80 mt-1">
                  {role.company} • {role.location} • {role.salary_display}
                </p>
              </div>
              {application && (
                <Badge className="bg-white text-primary font-semibold self-start md:self-center">
                  {CAREER_STATUS_LABELS[application.overall_status] || application.overall_status}
                </Badge>
              )}
            </div>
          </CardContent>
        </Card>

        {/* 6-Step Stepper */}
        <Card>
          <CardContent className="p-4">
            <div className="grid grid-cols-3 md:grid-cols-6 gap-2">
              {stepperItems.map((item) => {
                const isSkipped = item.id === 4 && !role.requires_coding;
                const isDone =
                  item.id === 1 ||
                  (application && currentStep > item.id) ||
                  (item.id === 6 && isPaid);
                const isCurrent = !isPaid && !isDisqualified && !isRejected && currentStep === item.id;

                return (
                  <div
                    key={item.id}
                    className={`flex flex-col items-center text-center p-2 rounded-lg border text-xs ${
                      isSkipped
                        ? 'opacity-50 bg-muted/40'
                        : isDone
                          ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-700 dark:text-emerald-300'
                          : isCurrent
                            ? 'bg-primary/10 border-primary text-primary font-semibold'
                            : 'bg-card text-muted-foreground'
                    }`}
                  >
                    <item.icon className="h-4 w-4 mb-1" />
                    <span>{item.id}. {item.title}</span>
                  </div>
                );
              })}
            </div>
          </CardContent>
        </Card>

        {/* Terminated / Failed Banner */}
        {isDisqualified && (
          <Card className="border-destructive bg-destructive/5">
            <CardContent className="p-6 flex items-start gap-4">
              <ShieldAlert className="h-8 w-8 text-destructive flex-shrink-0 mt-0.5" />
              <div className="space-y-1">
                <h3 className="text-lg font-bold text-destructive">Application Terminated</h3>
                <p className="text-sm text-muted-foreground">
                  Your assessment during the <strong>{application?.disqualified_stage?.toUpperCase()}</strong> round was terminated due to:{' '}
                  <strong className="text-foreground capitalize">
                    {(application?.disqualification_reason || 'proctoring_violation').replace(/_/g, ' ')}
                  </strong>.
                </p>
                <p className="text-xs text-muted-foreground">
                  Contact AADHYRA support or your coordinator if you believe this was an error.
                </p>
              </div>
            </CardContent>
          </Card>
        )}

        {isRejected && !isDisqualified && (
          <Card className="border-destructive/40 bg-destructive/5">
            <CardContent className="p-6 space-y-4">
              <div>
                <h3 className="text-lg font-bold text-destructive mb-1">Application Not Selected</h3>
                <p className="text-sm text-muted-foreground">
                  Your application <strong className="text-foreground">{application?.application_code}</strong> for{' '}
                  <strong className="text-foreground">{role.title}</strong> was not selected at this stage.
                </p>
                {hrInterview?.hr_notes && (
                  <p className="text-xs text-muted-foreground mt-2">
                    <strong className="text-foreground">HR Note:</strong> {hrInterview.hr_notes}
                  </p>
                )}
              </div>

              {rejectionRetakeStatus.canRetake ? (
                <div className="space-y-3 pt-2 border-t border-destructive/20">
                  <p className="text-sm text-foreground font-medium">
                    Your 30-day cooldown period is complete. You can now submit a new application and attend the MCQ round again.
                  </p>
                  <Button
                    onClick={() => {
                      setApplication(null);
                      setHrInterview(null);
                      setAttemptsByRound({});
                    }}
                    className="gap-2"
                  >
                    Re-Apply for This Role
                    <ArrowRight className="h-4 w-4" />
                  </Button>
                </div>
              ) : (
                <p className="text-xs text-muted-foreground pt-2 border-t border-destructive/20">
                  You can re-apply for this role and attend the MCQ round again after a 30-day cooldown —{' '}
                  <strong className="text-foreground">{rejectionRetakeStatus.daysRemaining} day(s) remaining</strong>
                  {rejectionRetakeStatus.unlockDate
                    ? ` (unlocks on ${rejectionRetakeStatus.unlockDate.toLocaleDateString()})`
                    : ''}.
                </p>
              )}
            </CardContent>
          </Card>
        )}

        {(isMcqFailed || isCodingFailed) && !isDisqualified && (
          <Card className="border-amber-500/50 bg-amber-500/5">
            <CardContent className="p-6 space-y-4">
              <div>
                <h3 className="text-lg font-bold text-amber-700 dark:text-amber-300 mb-1">
                  {isMcqFailed ? 'MCQ Round Score Below Passing Threshold' : 'Coding Round Score Below Passing Threshold'}
                </h3>
                <p className="text-sm text-muted-foreground">
                  {isMcqFailed
                    ? `You scored ${application?.mcq_score}/${application?.mcq_max_score}. Minimum 60% is required to unlock the next round.`
                    : `You passed ${application?.coding_score}/${application?.coding_max_score} test cases. Minimum 50% is required to unlock HR Interview.`}
                </p>
              </div>

              {retakeStatus.canRetake ? (
                <div className="space-y-3 pt-2 border-t border-amber-500/20">
                  <p className="text-sm text-foreground font-medium">
                    Your 30-day cooldown period is complete. You can now retake the{' '}
                    {isMcqFailed ? 'MCQ Round' : 'Coding Round'}.
                  </p>
                  <Button
                    onClick={isMcqFailed ? handleStartMCQ : handleStartCoding}
                    disabled={startingRound}
                    className="gap-2"
                  >
                    {startingRound && <Loader2 className="h-4 w-4 animate-spin" />}
                    {isMcqFailed ? 'Retake Proctored MCQ Round' : 'Retake Proctored Coding Round'}
                    <ArrowRight className="h-4 w-4" />
                  </Button>
                </div>
              ) : (
                <p className="text-xs text-muted-foreground pt-2 border-t border-amber-500/20">
                  You can retake the {isMcqFailed ? 'MCQ Round' : 'Coding Round'} after a 30-day cooldown —{' '}
                  <strong className="text-foreground">{retakeStatus.daysRemaining} day(s) remaining</strong>
                  {retakeStatus.unlockDate ? ` (unlocks on ${retakeStatus.unlockDate.toLocaleDateString()})` : ''}.
                </p>
              )}
            </CardContent>
          </Card>
        )}

        {/* Backend Migration Pending Notice */}
        {backendPending && (
          <Card className="border-amber-500/50 bg-amber-500/10">
            <CardContent className="p-4 flex items-start gap-3 text-sm">
              <AlertTriangle className="h-5 w-5 text-amber-600 flex-shrink-0 mt-0.5" />
              <div className="space-y-1">
                <p className="font-semibold text-amber-900 dark:text-amber-200">
                  UI Preview Mode — Supabase Career Tables Not Found Yet
                </p>
                <p className="text-xs text-amber-800 dark:text-amber-300">
                  The <code>career_roles</code> table is not in your connected Supabase database yet. Run{' '}
                  <code>20260606000000_career_assessment_pipeline.sql</code> and{' '}
                  <code>20260607000000_seed_career_roles_and_questions.sql</code> in Supabase SQL Editor (AADHYRA-DEV) to enable saving registrations and running Steps 3–6.
                </p>
              </div>
            </CardContent>
          </Card>
        )}

        {/* STEP 2: REGISTRATION FORM */}
        {!application && (
          <Card>
            <CardHeader>
              <CardTitle>Step 2: Candidate Registration Form</CardTitle>
              <CardDescription>
                Fill out your details to create your application record.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleRegistrationSubmit} className="space-y-4">
                <div className="grid md:grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label htmlFor="fullName">Full Name *</Label>
                    <Input
                      id="fullName"
                      required
                      value={regForm.fullName}
                      onChange={(e) => setRegForm({ ...regForm, fullName: e.target.value })}
                      placeholder="Enter your full name"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="email">Email Address *</Label>
                    <Input
                      id="email"
                      type="email"
                      required
                      value={regForm.email}
                      onChange={(e) => setRegForm({ ...regForm, email: e.target.value })}
                      placeholder="you@example.com"
                    />
                  </div>
                </div>

                <div className="grid md:grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label htmlFor="mobile">Mobile Number *</Label>
                    <Input
                      id="mobile"
                      type="tel"
                      required
                      value={regForm.mobile}
                      onChange={(e) => setRegForm({ ...regForm, mobile: e.target.value })}
                      placeholder="+91 9876543210"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label>Experience Level *</Label>
                    <Select
                      value={regForm.experienceLevel}
                      onValueChange={(val: 'fresher' | 'experienced') =>
                        setRegForm({ ...regForm, experienceLevel: val })
                      }
                    >
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="fresher">Fresher (0–1 Year)</SelectItem>
                        <SelectItem value="experienced">Experienced (1+ Years)</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>

                <div className="grid md:grid-cols-3 gap-4">
                  <div className="space-y-2">
                    <Label htmlFor="qualification">Highest Qualification *</Label>
                    <Input
                      id="qualification"
                      required
                      value={regForm.highestQualification}
                      onChange={(e) => setRegForm({ ...regForm, highestQualification: e.target.value })}
                      placeholder="B.Tech / MCA / MBA / B.Sc Nursing"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="collegeOrCompany">College or Current Company</Label>
                    <Input
                      id="collegeOrCompany"
                      value={regForm.collegeOrCompany}
                      onChange={(e) => setRegForm({ ...regForm, collegeOrCompany: e.target.value })}
                      placeholder="Institution / Employer"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="city">Current City</Label>
                    <Input
                      id="city"
                      value={regForm.city}
                      onChange={(e) => setRegForm({ ...regForm, city: e.target.value })}
                      placeholder="Bengaluru"
                    />
                  </div>
                </div>

                <div className="grid md:grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label htmlFor="yearsExp">Years of Experience</Label>
                    <Input
                      id="yearsExp"
                      type="number"
                      min="0"
                      max="40"
                      step="0.5"
                      value={regForm.yearsOfExperience}
                      onChange={(e) => setRegForm({ ...regForm, yearsOfExperience: e.target.value })}
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="skills">Key Skills (comma-separated)</Label>
                    <Input
                      id="skills"
                      value={regForm.skills}
                      onChange={(e) => setRegForm({ ...regForm, skills: e.target.value })}
                      placeholder="Java, Spring Boot, SQL, React"
                    />
                  </div>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="resume">Upload Resume (PDF / DOC / DOCX, max 5MB)</Label>
                  <div className="flex items-center gap-3">
                    <Input
                      id="resume"
                      type="file"
                      accept=".pdf,.doc,.docx"
                      onChange={(e) => setResumeFile(e.target.files?.[0] || null)}
                    />
                    <Upload className="h-4 w-4 text-muted-foreground flex-shrink-0" />
                  </div>
                  {studentProfile?.resume_path && !resumeFile && (
                    <p className="text-xs text-muted-foreground">
                      Existing profile resume on file will be linked unless you upload a new file.
                    </p>
                  )}
                </div>

                <div className="space-y-2">
                  <Label htmlFor="coverNote">Brief Cover Note (Optional)</Label>
                  <Textarea
                    id="coverNote"
                    rows={3}
                    value={regForm.coverNote}
                    onChange={(e) => setRegForm({ ...regForm, coverNote: e.target.value })}
                    placeholder="Why are you interested in this role?"
                  />
                </div>

                <Button type="submit" size="lg" className="w-full gap-2" disabled={submittingReg}>
                  {submittingReg ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
                  {submittingReg ? 'Saving Registration...' : 'Submit Registration & Unlock Step 3 (MCQ Round)'}
                  <ArrowRight className="h-4 w-4" />
                </Button>
              </form>
            </CardContent>
          </Card>
        )}

        {/* STEP 3: MCQ ROUND GATE */}
        {application && currentStep === 3 && !isDisqualified && !isRejected && !isMcqFailed && (
          <Card>
            <CardHeader>
              <CardTitle>Step 3: Role-Specific MCQ Round</CardTitle>
              <CardDescription>
                Questions are randomly selected and shuffled uniquely for your session.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid sm:grid-cols-3 gap-3 text-sm">
                <div className="p-3 rounded-lg border bg-muted/30">
                  <p className="text-xs text-muted-foreground">Questions</p>
                  <p className="font-bold">{role.mcq_count} Role-Specific MCQs</p>
                </div>
                <div className="p-3 rounded-lg border bg-muted/30">
                  <p className="text-xs text-muted-foreground">Time Limit</p>
                  <p className="font-bold">{role.mcq_time_minutes} Minutes</p>
                </div>
                <div className="p-3 rounded-lg border bg-muted/30">
                  <p className="text-xs text-muted-foreground">Proctoring</p>
                  <p className="font-bold">Camera + Mic + Tab Lock</p>
                </div>
              </div>

              <div className="p-4 rounded-lg border border-amber-500/30 bg-amber-500/5 text-sm space-y-1">
                <p className="font-semibold text-amber-800 dark:text-amber-200">Before You Begin:</p>
                <p className="text-muted-foreground">
                  Switching tabs or minimizing the browser window terminates your assessment immediately. Noise or excessive movement issues up to 3 warnings before termination.
                </p>
              </div>

              <Button onClick={handleStartMCQ} size="lg" className="w-full gap-2" disabled={startingRound}>
                {startingRound && <Loader2 className="h-4 w-4 animate-spin" />}
                Start Proctored MCQ Round
                <ArrowRight className="h-4 w-4" />
              </Button>
            </CardContent>
          </Card>
        )}

        {/* STEP 4: CODING ROUND GATE */}
        {application && currentStep === 4 && role.requires_coding && !isDisqualified && !isRejected && !isCodingFailed && (
          <Card>
            <CardHeader>
              <CardTitle>Step 4: Live Coding Round</CardTitle>
              <CardDescription>
                Congratulations on passing the MCQ round ({application.mcq_score}/{application.mcq_max_score})! Complete the coding round under AI proctoring.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid sm:grid-cols-3 gap-3 text-sm">
                <div className="p-3 rounded-lg border bg-muted/30">
                  <p className="text-xs text-muted-foreground">Problems</p>
                  <p className="font-bold">{role.coding_count} Coding Problems</p>
                </div>
                <div className="p-3 rounded-lg border bg-muted/30">
                  <p className="text-xs text-muted-foreground">Time Limit</p>
                  <p className="font-bold">{role.coding_time_minutes} Minutes</p>
                </div>
                <div className="p-3 rounded-lg border bg-muted/30">
                  <p className="text-xs text-muted-foreground">Languages</p>
                  <p className="font-bold">Python, JS, Java, C++</p>
                </div>
              </div>

              <Button onClick={handleStartCoding} size="lg" className="w-full gap-2" disabled={startingRound}>
                {startingRound && <Loader2 className="h-4 w-4 animate-spin" />}
                Start Proctored Coding Round
                <ArrowRight className="h-4 w-4" />
              </Button>
            </CardContent>
          </Card>
        )}

        {/* STEP 5: HR INTERVIEW SCHEDULING PLACEHOLDER */}
        {application && (currentStep === 5 || (currentStep === 6 && !isPaid)) && !isDisqualified && !isRejected && (
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Calendar className="h-5 w-5 text-primary" />
                Step 5: HR Interview Round (Scheduling)
              </CardTitle>
              <CardDescription>
                Choose your preferred interview mode — Zoom online meeting or Face-to-Face at the AADHYRA office.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-5">
              {hrInterview && <CareerHRScheduleCard hrInterview={hrInterview} />}

              <form onSubmit={handleHRSubmit} className="space-y-4">
                <div className="grid sm:grid-cols-2 gap-4">
                  <button
                    type="button"
                    onClick={() => setHrMode('zoom')}
                    className={`p-4 rounded-xl border-2 text-left transition-all ${
                      hrMode === 'zoom' ? 'border-primary bg-primary/5' : 'border-border hover:border-primary/40'
                    }`}
                  >
                    <Video className="h-5 w-5 text-primary mb-2" />
                    <p className="font-semibold text-sm">Zoom Video Meeting</p>
                    <p className="text-xs text-muted-foreground">Online HR interview via Zoom link</p>
                  </button>

                  <button
                    type="button"
                    onClick={() => setHrMode('in_office')}
                    className={`p-4 rounded-xl border-2 text-left transition-all ${
                      hrMode === 'in_office' ? 'border-primary bg-primary/5' : 'border-border hover:border-primary/40'
                    }`}
                  >
                    <Building2 className="h-5 w-5 text-primary mb-2" />
                    <p className="font-semibold text-sm">Face-to-Face Office Interview</p>
                    <p className="text-xs text-muted-foreground">Visit AADHYRA office in Bengaluru</p>
                  </button>
                </div>

                <div className="grid sm:grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label htmlFor="slot1">Preferred Date &amp; Time (Option 1)</Label>
                    <Input
                      id="slot1"
                      type="datetime-local"
                      value={preferredSlot1}
                      onChange={(e) => setPreferredSlot1(e.target.value)}
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="slot2">Preferred Date &amp; Time (Option 2)</Label>
                    <Input
                      id="slot2"
                      type="datetime-local"
                      value={preferredSlot2}
                      onChange={(e) => setPreferredSlot2(e.target.value)}
                    />
                  </div>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="hrNotes">Availability / Notes for HR (Optional)</Label>
                  <Textarea
                    id="hrNotes"
                    rows={2}
                    value={candidateNotes}
                    onChange={(e) => setCandidateNotes(e.target.value)}
                    placeholder="Preferred timings or questions for HR..."
                  />
                </div>

                <Button type="submit" variant={hrInterview ? 'outline' : 'default'} className="w-full gap-2" disabled={savingHr}>
                  {savingHr && <Loader2 className="h-4 w-4 animate-spin" />}
                  {hrInterview ? 'Update HR Scheduling Preference' : 'Confirm HR Mode & Unlock Step 6'}
                </Button>
              </form>
            </CardContent>
          </Card>
        )}

        {/* STEP 6: RAZORPAY EVALUATION FEE */}
        {application && currentStep === 6 && !isDisqualified && !isRejected && (
          <Card className={isPaid ? 'border-emerald-500/40 bg-emerald-500/5' : 'border-primary/30'}>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                {isPaid ? <Award className="h-6 w-6 text-emerald-600" /> : <CreditCard className="h-5 w-5 text-primary" />}
                Step 6: Evaluation Fee Payment
              </CardTitle>
              <CardDescription>
                {isPaid
                  ? 'Your evaluation fee payment has been verified and recorded.'
                  : 'Complete your one-time evaluation fee via Razorpay to finalize your application.'}
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-5">
              <div className="grid sm:grid-cols-3 gap-3 text-sm">
                <div className="p-3 rounded-lg border bg-card">
                  <p className="text-xs text-muted-foreground">MCQ Score</p>
                  <p className="font-bold">
                    {application.mcq_score ?? 0}/{application.mcq_max_score ?? 0}{' '}
                    <Badge className="ml-1" variant={application.mcq_passed ? 'default' : 'destructive'}>
                      {application.mcq_passed ? 'Passed' : 'Failed'}
                    </Badge>
                  </p>
                </div>
                <div className="p-3 rounded-lg border bg-card">
                  <p className="text-xs text-muted-foreground">Coding Round</p>
                  <p className="font-bold">
                    {role.requires_coding
                      ? `${application.coding_score ?? 0}/${application.coding_max_score ?? 0} cases`
                      : 'Skipped (Non-IT)'}
                  </p>
                </div>
                <div className="p-3 rounded-lg border bg-card">
                  <p className="text-xs text-muted-foreground">Evaluation Fee</p>
                  <p className="font-bold flex items-center text-primary">
                    <IndianRupee className="h-4 w-4" />
                    {application.fee_amount_inr} ({application.experience_level})
                  </p>
                </div>
              </div>

              {isPaid && hrInterview && (
                <div className="space-y-2">
                  <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                    HR Interview Schedule
                  </p>
                  <CareerHRScheduleCard hrInterview={hrInterview} />
                </div>
              )}

              {isPaid ? (
                <div className="flex flex-wrap gap-3">
                  <Link to="/dashboard">
                    <Button className="gap-2">Go to Student Dashboard <ArrowRight className="h-4 w-4" /></Button>
                  </Link>
                  <Link to="/dashboard/payments">
                    <Button variant="outline">View Payment Receipt</Button>
                  </Link>
                </div>
              ) : (
                <Button size="lg" className="w-full gap-2" onClick={() => setShowPaymentModal(true)}>
                  <CreditCard className="h-5 w-5" />
                  Pay ₹{application.fee_amount_inr} Evaluation Fee via Razorpay
                </Button>
              )}
            </CardContent>
          </Card>
        )}
      </main>
      <Footer />

      {application && (
        <PaymentModal
          isOpen={showPaymentModal}
          onClose={() => setShowPaymentModal(false)}
          amount={application.fee_amount_inr}
          title={`${role.title} — Evaluation Fee`}
          description={`Step 6 Evaluation Fee (${application.application_code})`}
          orderPayload={{ purpose: 'career_fee', application_id: application.id }}
          verifyPayload={{ purpose: 'career_fee', application_id: application.id }}
          prefill={{
            name: application.full_name,
            email: application.email,
            contact: application.mobile,
          }}
          onSuccess={async () => {
            toast({
              title: 'Evaluation Fee Paid!',
              description: `Application ${application.application_code} is now complete and synced to your dashboard.`,
            });
            await loadData();
          }}
        />
      )}
    </div>
  );
};

export default CareerApplyPage;
