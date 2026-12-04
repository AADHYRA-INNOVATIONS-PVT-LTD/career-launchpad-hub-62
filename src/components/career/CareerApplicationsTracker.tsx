import { Link } from 'react-router-dom';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Progress } from '@/components/ui/progress';
import { useCareerApplications } from '@/hooks/useCareerApplications';
import CareerHRScheduleCard from '@/components/career/CareerHRScheduleCard';
import { CAREER_STATUS_LABELS } from '@/types/career';
import {
  ArrowRight,
  Briefcase,
  CheckCircle2,
  CreditCard,
  Loader2,
  ShieldAlert,
  Video,
  Building2,
} from 'lucide-react';

const CareerApplicationsTracker = () => {
  const { applications, loading } = useCareerApplications();

  if (loading) {
    return (
      <Card className="shadow-card">
        <CardContent className="p-6 flex items-center justify-center">
          <Loader2 className="h-6 w-6 animate-spin text-primary" />
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className="shadow-card">
      <CardHeader className="flex flex-row items-center justify-between gap-4">
        <div>
          <CardTitle className="font-heading flex items-center gap-2">
            <Briefcase className="h-5 w-5 text-primary" />
            My Career Applications &amp; Assessments
          </CardTitle>
          <p className="text-xs text-muted-foreground mt-1">
            Live progress across Registration, MCQ, Coding, HR Interview &amp; Evaluation Fee
          </p>
        </div>
        <Link to="/career">
          <Button variant="outline" size="sm" className="gap-1">
            Browse Jobs <ArrowRight className="h-3.5 w-3.5" />
          </Button>
        </Link>
      </CardHeader>

      <CardContent>
        {applications.length === 0 ? (
          <div className="text-center py-8 bg-muted/20 rounded-xl border border-dashed">
            <Briefcase className="h-10 w-10 mx-auto text-muted-foreground mb-2" />
            <p className="font-medium text-sm mb-1">No Career Applications Yet</p>
            <p className="text-xs text-muted-foreground mb-4">
              Explore open roles on the Careers page and complete assessments to apply.
            </p>
            <Link to="/career">
              <Button size="sm">Explore Career Openings</Button>
            </Link>
          </div>
        ) : (
          <div className="space-y-4">
            {applications.map((app) => {
              const role = app.career_roles;
              const isPaid = app.payment_status === 'paid' || app.overall_status === 'paid';
              const isTerminated = app.overall_status === 'disqualified';
              const progressPct = isPaid ? 100 : Math.min(100, Math.round((app.current_step / 6) * 100));

              return (
                <div key={app.id} className="p-4 rounded-xl border bg-card space-y-3">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-2 flex-wrap">
                        <h4 className="font-semibold text-foreground">{role?.title || 'Career Role'}</h4>
                        <Badge variant="outline" className="font-mono text-[11px]">{app.application_code}</Badge>
                      </div>
                      <p className="text-xs text-muted-foreground">
                        {role?.category} • {app.experience_level === 'experienced' ? 'Experienced' : 'Fresher'} (Step 6 Fee: ₹{app.fee_amount_inr})
                      </p>
                    </div>

                    <Badge
                      variant={
                        isTerminated || app.overall_status.includes('failed')
                          ? 'destructive'
                          : isPaid || app.overall_status === 'shortlisted'
                            ? 'default'
                            : 'secondary'
                      }
                    >
                      {CAREER_STATUS_LABELS[app.overall_status] || app.overall_status}
                    </Badge>
                  </div>

                  <div className="space-y-1">
                    <div className="flex justify-between text-xs text-muted-foreground">
                      <span>Step {app.current_step} of 6</span>
                      <span>{progressPct}%</span>
                    </div>
                    <Progress value={progressPct} className="h-1.5" />
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
                    <div className="p-2 rounded bg-muted/40">
                      <span className="text-muted-foreground block">MCQ Round</span>
                      <span className="font-semibold">
                        {app.mcq_score !== null ? `${app.mcq_score}/${app.mcq_max_score}` : 'Pending'}
                      </span>
                    </div>
                    <div className="p-2 rounded bg-muted/40">
                      <span className="text-muted-foreground block">Coding Round</span>
                      <span className="font-semibold">
                        {!role?.requires_coding
                          ? 'Skipped (Non-IT)'
                          : app.coding_score !== null
                            ? `${app.coding_score}/${app.coding_max_score} cases`
                            : 'Pending'}
                      </span>
                    </div>
                    <div className="p-2 rounded bg-muted/40">
                      <span className="text-muted-foreground block">HR Interview</span>
                      <span className="font-semibold flex items-center gap-1 capitalize">
                        {app.hr_interview ? (
                          <>
                            {app.hr_interview.interview_mode === 'zoom' ? (
                              <Video className="h-3 w-3 text-primary" />
                            ) : (
                              <Building2 className="h-3 w-3 text-primary" />
                            )}
                            {app.hr_interview.status}
                          </>
                        ) : (
                          'Locked'
                        )}
                      </span>
                    </div>
                    <div className="p-2 rounded bg-muted/40">
                      <span className="text-muted-foreground block">Evaluation Fee</span>
                      <span className="font-semibold flex items-center gap-1">
                        {isPaid ? (
                          <>
                            <CheckCircle2 className="h-3 w-3 text-emerald-600" /> Paid ₹{app.fee_amount_inr}
                          </>
                        ) : (
                          <>
                            <CreditCard className="h-3 w-3" /> Unpaid
                          </>
                        )}
                      </span>
                    </div>
                  </div>

                  {app.hr_interview && (
                    <CareerHRScheduleCard hrInterview={app.hr_interview} compact />
                  )}

                  {isTerminated && app.disqualification_reason && (
                    <div className="flex items-center gap-2 text-xs text-destructive bg-destructive/10 p-2 rounded">
                      <ShieldAlert className="h-4 w-4 flex-shrink-0" />
                      <span>
                        Terminated in {app.disqualified_stage?.toUpperCase()}: {app.disqualification_reason.replace(/_/g, ' ')}
                      </span>
                    </div>
                  )}

                  {role?.slug && (
                    <div className="flex justify-end">
                      <Link to={`/career/apply/${role.slug}`}>
                        <Button size="sm" variant={isPaid || app.overall_status === 'rejected' ? 'outline' : 'default'} className="gap-1.5">
                          {isPaid || isTerminated || app.overall_status === 'rejected' ? 'View Details' : `Continue Step ${app.current_step}`}
                          <ArrowRight className="h-3.5 w-3.5" />
                        </Button>
                      </Link>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </CardContent>
    </Card>
  );
};

export default CareerApplicationsTracker;
