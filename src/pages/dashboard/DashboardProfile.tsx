import { useState, useEffect } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Badge } from '@/components/ui/badge';
import { useToast } from '@/hooks/use-toast';
import {
  User,
  Mail,
  Phone,
  GraduationCap,
  Loader2,
  Save,
  BookOpen,
  CheckCircle,
  AlertCircle,
  Building,
  Calendar,
  Sparkles,
  Award
} from 'lucide-react';
import { z } from 'zod';

const personalSchema = z.object({
  full_name: z.string().min(2, 'Name must be at least 2 characters').max(100),
  mobile: z.string().optional(),
  qualification: z.string().optional(),
});

const academicSchema = z.object({
  college: z.string().min(2, 'College name must be at least 2 characters').max(200),
  degree: z.string().min(2, 'Degree must be at least 2 characters').max(100),
  branch: z.string().max(100).optional(),
  academic_year: z.coerce.number().min(1, 'Select a valid academic year').max(6, 'Select a valid academic year'),
  graduation_year: z.coerce.number().min(2000).max(2035).optional().nullable(),
  skills: z.string().optional(),
});

const DashboardProfile = () => {
  const [searchParams] = useSearchParams();
  const { user, profile, studentProfile, refreshProfile, isStudent } = useAuth();
  const { toast } = useToast();

  const isOnboarding = searchParams.get('onboarding') === '1';

  // Personal form state
  const [personalLoading, setPersonalLoading] = useState(false);
  const [personalData, setPersonalData] = useState({
    full_name: profile?.full_name || '',
    mobile: profile?.mobile || '',
    qualification: profile?.qualification || '',
  });
  const [personalErrors, setPersonalErrors] = useState<Record<string, string>>({});

  // Academic form state
  const [academicLoading, setAcademicLoading] = useState(false);
  const [academicData, setAcademicData] = useState({
    college: studentProfile?.college || '',
    degree: studentProfile?.degree || '',
    branch: studentProfile?.branch || '',
    academic_year: studentProfile?.academic_year ? String(studentProfile?.academic_year) : '',
    graduation_year: studentProfile?.graduation_year ? String(studentProfile?.graduation_year) : '',
    skills: Array.isArray(studentProfile?.skills) ? studentProfile.skills.join(', ') : '',
  });
  const [academicErrors, setAcademicErrors] = useState<Record<string, string>>({});

  // Synchronize state when auth profiles change
  useEffect(() => {
    if (profile) {
      setPersonalData({
        full_name: profile.full_name || '',
        mobile: profile.mobile || '',
        qualification: profile.qualification || '',
      });
    }
  }, [profile]);

  useEffect(() => {
    if (studentProfile) {
      setAcademicData({
        college: studentProfile.college || '',
        degree: studentProfile.degree || '',
        branch: studentProfile.branch || '',
        academic_year: studentProfile.academic_year ? String(studentProfile.academic_year) : '',
        graduation_year: studentProfile.graduation_year ? String(studentProfile.graduation_year) : '',
        skills: Array.isArray(studentProfile.skills) ? studentProfile.skills.join(', ') : '',
      });
    } else if (user) {
      // Fallback query if studentProfile state is not populated yet
      supabase
        .from('student_profiles')
        .select('*')
        .eq('user_id', user.id)
        .maybeSingle()
        .then(({ data }) => {
          if (data) {
            setAcademicData({
              college: data.college || '',
              degree: data.degree || '',
              branch: data.branch || '',
              academic_year: data.academic_year ? String(data.academic_year) : '',
              graduation_year: data.graduation_year ? String(data.graduation_year) : '',
              skills: Array.isArray(data.skills) ? data.skills.join(', ') : '',
            });
          }
        });
    }
  }, [studentProfile, user]);

  const handlePersonalChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setPersonalData(prev => ({
      ...prev,
      [e.target.name]: e.target.value,
    }));
  };

  const handleAcademicChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setAcademicData(prev => ({
      ...prev,
      [e.target.name]: e.target.value,
    }));
  };

  const handlePersonalSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setPersonalErrors({});

    try {
      personalSchema.parse(personalData);
    } catch (error) {
      if (error instanceof z.ZodError) {
        const newErrors: Record<string, string> = {};
        error.errors.forEach((err) => {
          if (err.path[0]) {
            newErrors[err.path[0] as string] = err.message;
          }
        });
        setPersonalErrors(newErrors);
        return;
      }
    }

    setPersonalLoading(true);

    try {
      const { error } = await supabase
        .from('profiles')
        .update({
          full_name: personalData.full_name.trim(),
          mobile: personalData.mobile?.trim() || null,
          qualification: personalData.qualification?.trim() || null,
        })
        .eq('user_id', user?.id);

      if (error) throw error;

      await refreshProfile();

      toast({
        title: 'Profile Updated',
        description: 'Your personal information has been successfully updated.',
      });
    } catch (error: any) {
      console.error('Error updating profile:', error);
      toast({
        title: 'Update Failed',
        description: error.message || 'Failed to update personal information.',
        variant: 'destructive',
      });
    } finally {
      setPersonalLoading(false);
    }
  };

  const handleAcademicSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAcademicErrors({});

    const parsedGradYear = academicData.graduation_year ? parseInt(academicData.graduation_year, 10) : null;
    const parsedAcademicYear = academicData.academic_year ? parseInt(academicData.academic_year, 10) : NaN;

    try {
      academicSchema.parse({
        college: academicData.college.trim(),
        degree: academicData.degree.trim(),
        branch: academicData.branch.trim() || undefined,
        academic_year: parsedAcademicYear,
        graduation_year: parsedGradYear,
        skills: academicData.skills.trim() || undefined,
      });
    } catch (error) {
      if (error instanceof z.ZodError) {
        const newErrors: Record<string, string> = {};
        error.errors.forEach((err) => {
          if (err.path[0]) {
            newErrors[err.path[0] as string] = err.message;
          }
        });
        setAcademicErrors(newErrors);
        return;
      }
    }

    setAcademicLoading(true);

    try {
      const skillsArray = academicData.skills
        .split(',')
        .map(s => s.trim())
        .filter(Boolean)
        .slice(0, 30); // DB limit max 30 skills

      const updatePayload = {
        college: academicData.college.trim(),
        degree: academicData.degree.trim(),
        branch: academicData.branch.trim() || null,
        academic_year: parsedAcademicYear,
        graduation_year: parsedGradYear,
        skills: skillsArray,
      };

      // Chaining .select('user_id') allows checking exact affected rows count
      let updateRes = await supabase
        .from('student_profiles')
        .update(updatePayload)
        .eq('user_id', user?.id)
        .select('user_id');

      if (updateRes.error) {
        throw updateRes.error;
      }

      // Detection: If 0 rows were updated, the student_profiles row was never created
      if (!updateRes.data || updateRes.data.length === 0) {
        console.warn(
          '[DashboardProfile] Update affected 0 rows. Attempting recovery via ensure_student_profile RPC...'
        );

        // Recovery path: Execute the approved SECURITY DEFINER RPC
        const { error: rpcError } = await (supabase.rpc as unknown as (
          fn: string
        ) => Promise<{ data: unknown; error: { message?: string } | null }>)(
          'ensure_student_profile'
        );

        if (rpcError) {
          throw new Error(
            'Unable to initialize your student profile record. Please refresh the page and try again.'
          );
        }

        // Retry the update after record creation
        updateRes = await supabase
          .from('student_profiles')
          .update(updatePayload)
          .eq('user_id', user?.id)
          .select('user_id');

        if (updateRes.error) {
          throw updateRes.error;
        }

        if (!updateRes.data || updateRes.data.length === 0) {
          throw new Error(
            'Failed to save academic profile: Record could not be confirmed in the database.'
          );
        }
      }

      await refreshProfile();

      toast({
        title: 'Academic Details Saved',
        description: 'Your education profile has been updated and verified.',
      });
    } catch (error: any) {
      console.error('Error updating academic profile:', error);
      toast({
        title: 'Update Failed',
        description: error.message || 'Failed to update academic profile.',
        variant: 'destructive',
      });
    } finally {
      setAcademicLoading(false);
    }
  };

  const isEducationComplete = Boolean(studentProfile?.education_completed);

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h2 className="text-2xl font-heading font-bold">Profile Settings</h2>
          <p className="text-muted-foreground">Manage your personal and academic credentials</p>
        </div>
        <div className="flex items-center gap-2">
          {studentProfile?.student_code && (
            <Badge variant="outline" className="font-mono text-xs">
              ID: {studentProfile.student_code}
            </Badge>
          )}
          {isEducationComplete ? (
            <Badge className="bg-emerald-500/10 text-emerald-600 border-emerald-500/20 flex items-center gap-1">
              <CheckCircle className="h-3 w-3" /> Education Verified
            </Badge>
          ) : (
            <Badge variant="outline" className="bg-amber-500/10 text-amber-600 border-amber-500/30 flex items-center gap-1">
              <AlertCircle className="h-3 w-3" /> Incomplete Academic Profile
            </Badge>
          )}
        </div>
      </div>

      {/* Onboarding Notice */}
      {(isOnboarding || (!isEducationComplete && isStudent)) && (
        <Card className="border-amber-500/40 bg-amber-500/5">
          <CardContent className="pt-6">
            <div className="flex items-start gap-3">
              <AlertCircle className="h-5 w-5 text-amber-600 shrink-0 mt-0.5" />
              <div className="space-y-1">
                <h4 className="font-semibold text-amber-900 dark:text-amber-200">
                  {isOnboarding ? 'Complete Your Onboarding Profile' : 'Academic Profile Incomplete'}
                </h4>
                <p className="text-sm text-amber-800 dark:text-amber-300">
                  To apply for industry internships and access verified credentials, please complete your
                  College, Degree, and Academic Year below and save your academic details.
                </p>
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Personal Information Card */}
      <Card className="shadow-card">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <User className="h-5 w-5 text-primary" />
            Personal Information
          </CardTitle>
          <CardDescription>Update your contact and identification details</CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handlePersonalSubmit} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="email">Email Address</Label>
              <div className="relative">
                <Mail className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <Input
                  id="email"
                  type="email"
                  value={user?.email || ''}
                  disabled
                  className="pl-10 bg-muted"
                />
              </div>
              <p className="text-xs text-muted-foreground">
                Email address is managed via your secure account credentials
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="full_name">Full Name *</Label>
                <div className="relative">
                  <User className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                  <Input
                    id="full_name"
                    name="full_name"
                    type="text"
                    value={personalData.full_name}
                    onChange={handlePersonalChange}
                    placeholder="John Doe"
                    className="pl-10"
                  />
                </div>
                {personalErrors.full_name && (
                  <p className="text-xs text-destructive">{personalErrors.full_name}</p>
                )}
              </div>

              <div className="space-y-2">
                <Label htmlFor="mobile">Mobile Number</Label>
                <div className="relative">
                  <Phone className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                  <Input
                    id="mobile"
                    name="mobile"
                    type="tel"
                    value={personalData.mobile}
                    onChange={handlePersonalChange}
                    placeholder="+91 9876543210"
                    className="pl-10"
                  />
                </div>
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="qualification">General Qualification</Label>
              <div className="relative">
                <GraduationCap className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <Input
                  id="qualification"
                  name="qualification"
                  type="text"
                  value={personalData.qualification}
                  onChange={handlePersonalChange}
                  placeholder="e.g. B.Tech Computer Science / Undergraduate"
                  className="pl-10"
                />
              </div>
            </div>

            <Button type="submit" className="gap-2" disabled={personalLoading}>
              {personalLoading ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Save className="h-4 w-4" />
              )}
              Save Personal Information
            </Button>
          </form>
        </CardContent>
      </Card>

      {/* Academic Details Card (Required for Internship Eligibility) */}
      <Card className="shadow-card border-primary/20">
        <CardHeader>
          <div className="flex items-center justify-between">
            <CardTitle className="flex items-center gap-2">
              <BookOpen className="h-5 w-5 text-primary" />
              Academic & Education Details
            </CardTitle>
            {isEducationComplete && (
              <Badge variant="secondary" className="text-xs font-normal">
                Requirement Met
              </Badge>
            )}
          </div>
          <CardDescription>
            Required to submit internship applications. College, Degree, and Academic Year are mandatory.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleAcademicSubmit} className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="college">College / University Name *</Label>
                <div className="relative">
                  <Building className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                  <Input
                    id="college"
                    name="college"
                    type="text"
                    value={academicData.college}
                    onChange={handleAcademicChange}
                    placeholder="e.g. National Institute of Technology"
                    className="pl-10"
                  />
                </div>
                {academicErrors.college && (
                  <p className="text-xs text-destructive">{academicErrors.college}</p>
                )}
              </div>

              <div className="space-y-2">
                <Label htmlFor="degree">Degree / Program *</Label>
                <div className="relative">
                  <GraduationCap className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                  <Input
                    id="degree"
                    name="degree"
                    type="text"
                    value={academicData.degree}
                    onChange={handleAcademicChange}
                    placeholder="e.g. B.Tech / BCA / MCA / B.Sc"
                    className="pl-10"
                  />
                </div>
                {academicErrors.degree && (
                  <p className="text-xs text-destructive">{academicErrors.degree}</p>
                )}
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="space-y-2">
                <Label htmlFor="branch">Branch / Specialization</Label>
                <Input
                  id="branch"
                  name="branch"
                  type="text"
                  value={academicData.branch}
                  onChange={handleAcademicChange}
                  placeholder="e.g. CSE / IT / ECE"
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="academic_year">Current Academic Year *</Label>
                <Select
                  value={academicData.academic_year}
                  onValueChange={(val) => setAcademicData(prev => ({ ...prev, academic_year: val }))}
                >
                  <SelectTrigger id="academic_year">
                    <SelectValue placeholder="Select year (1-6)" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="1">1st Year</SelectItem>
                    <SelectItem value="2">2nd Year</SelectItem>
                    <SelectItem value="3">3rd Year</SelectItem>
                    <SelectItem value="4">4th Year</SelectItem>
                    <SelectItem value="5">5th Year (Dual Degree)</SelectItem>
                    <SelectItem value="6">6th Year</SelectItem>
                  </SelectContent>
                </Select>
                {academicErrors.academic_year && (
                  <p className="text-xs text-destructive">{academicErrors.academic_year}</p>
                )}
              </div>

              <div className="space-y-2">
                <Label htmlFor="graduation_year">Expected Graduation Year</Label>
                <div className="relative">
                  <Calendar className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                  <Input
                    id="graduation_year"
                    name="graduation_year"
                    type="number"
                    min="2020"
                    max="2035"
                    value={academicData.graduation_year}
                    onChange={handleAcademicChange}
                    placeholder="2026"
                    className="pl-10"
                  />
                </div>
                {academicErrors.graduation_year && (
                  <p className="text-xs text-destructive">{academicErrors.graduation_year}</p>
                )}
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="skills">Technical Skills (Comma separated, max 30)</Label>
              <div className="relative">
                <Sparkles className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <Input
                  id="skills"
                  name="skills"
                  type="text"
                  value={academicData.skills}
                  onChange={handleAcademicChange}
                  placeholder="e.g. React, TypeScript, Python, Java, SQL, Git"
                  className="pl-10"
                />
              </div>
              <p className="text-xs text-muted-foreground">
                Highlight skills relevant to IT and software development tracks
              </p>
            </div>

            <Button type="submit" className="gap-2" disabled={academicLoading}>
              {academicLoading ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Save className="h-4 w-4" />
              )}
              Save Academic Details
            </Button>
          </form>
        </CardContent>
      </Card>

      {/* Account Statistics Card */}
      <Card className="shadow-card">
        <CardHeader>
          <CardTitle>Account Credentials</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="p-4 bg-muted rounded-lg">
              <p className="text-xs text-muted-foreground">Member Since</p>
              <p className="text-base font-semibold">
                {profile?.created_at
                  ? new Date(profile.created_at).toLocaleDateString('en-IN', {
                      month: 'short',
                      year: 'numeric',
                    })
                  : 'N/A'
                }
              </p>
            </div>
            <div className="p-4 bg-muted rounded-lg">
              <p className="text-xs text-muted-foreground">Student ID Code</p>
              <p className="text-base font-semibold font-mono">
                {studentProfile?.student_code || 'Pending'}
              </p>
            </div>
            <div className="p-4 bg-muted rounded-lg">
              <p className="text-xs text-muted-foreground">Application Eligibility</p>
              <p className={`text-base font-semibold ${isEducationComplete ? 'text-emerald-600' : 'text-amber-600'}`}>
                {isEducationComplete ? 'Eligible for Internships' : 'Action Required'}
              </p>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
};

export default DashboardProfile;
