import { useState, useEffect, useRef } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { 
  Award, Download, QrCode, Loader2, CheckCircle, Clock, 
  ExternalLink, GraduationCap, Briefcase, Eye, Shield, Star
} from 'lucide-react';
import { downloadCertificatePdf } from '@/lib/pdfGenerators';
import { CertificatePreview } from '@/components/internship/CertificatePreview';
import { fetchUserInternships } from '@/lib/internshipDb';
import { hasCompletedOneMonthDuration } from '@/lib/certificateTemplate';

interface Certificate {
  id: string;
  certificate_id: string;
  certificate_type: string;
  issue_date: string;
  verified: boolean;
  certificate_url: string | null;
  qr_code_url: string | null;
  course_id: string;
  programTitle?: string;
  startDate?: string | null;
  endDate?: string | null;
}

const DashboardCertificates = () => {
  const { user, profile } = useAuth();
  const [certificates, setCertificates] = useState<Certificate[]>([]);
  const [loading, setLoading] = useState(true);
  const [previewCert, setPreviewCert] = useState<Certificate | null>(null);

  useEffect(() => { if (user) fetchCertificates(); }, [user]);

  const fetchCertificates = async () => {
    try {
      const [{ data, error }, internships] = await Promise.all([
        supabase.from('certificates').select('*').eq('user_id', user?.id).order('issue_date', { ascending: false }),
        user?.id ? fetchUserInternships(user.id) : Promise.resolve([]),
      ]);
      if (error) throw error;
      const existing = (data || []) as Certificate[];
      const existingIds = new Set(existing.map((c) => c.certificate_id));

      const unlockedInternCerts: Certificate[] = internships
        .filter((intern) => (intern.status === 'active' || intern.status === 'completed') && hasCompletedOneMonthDuration(intern))
        .map((intern) => {
          const code = intern.intern_code || (intern.program_type === 'hr' ? 'ADH-HR-2026' : 'ADH-SW-2026');
          return {
            id: `intern-unlock-${intern.id}`,
            certificate_id: `ADH-CERT-${code}`,
            certificate_type: 'internship',
            issue_date: intern.end_date || new Date().toISOString().slice(0, 10),
            verified: true,
            certificate_url: null,
            qr_code_url: null,
            course_id: intern.course_id || '',
            programTitle: (() => {
              const months = Math.min(6, Math.max(1, Number(intern.duration_months) || (intern.program_type === 'hr' ? 1 : 6)));
              const label = `${months} ${months === 1 ? 'Month' : 'Months'}`;
              return intern.program_type === 'hr'
                ? `HR Internship Program (${label})`
                : `Software Internship Program (${label})`;
            })(),
            startDate: intern.start_date || intern.created_at,
            endDate: intern.end_date || new Date().toISOString().slice(0, 10),
          };
        })
        .filter((virtualCert) => !existingIds.has(virtualCert.certificate_id) && !existing.some((c) => c.certificate_type === 'internship'));

      setCertificates([...existing, ...unlockedInternCerts]);
    } catch (error) { console.error('Error fetching certificates:', error); }
    finally { setLoading(false); }
  };

  const getCertificateIcon = (type: string) => {
    switch (type) {
      case 'completion': return <GraduationCap className="h-6 w-6" />;
      case 'internship': return <Briefcase className="h-6 w-6" />;
      default: return <Award className="h-6 w-6" />;
    }
  };

  const getCertificateTypeName = (type: string) => {
    switch (type) {
      case 'completion': return 'Course Completion';
      case 'internship': return 'Internship Completion';
      default: return 'Certificate of Excellence';
    }
  };

  const getGradient = (type: string) => {
    switch (type) {
      case 'completion': return 'from-primary via-primary/80 to-tech';
      case 'internship': return 'from-healthcare via-healthcare/80 to-primary';
      default: return 'from-accent via-marketing to-design';
    }
  };

  if (loading) return <div className="flex items-center justify-center h-64"><Loader2 className="h-8 w-8 animate-spin text-primary" /></div>;

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-heading font-bold">My Certificates</h2>
        <p className="text-muted-foreground">View, download, and verify your earned certificates</p>
      </div>

      {/* Summary Stats */}
      <div className="grid gap-4 md:grid-cols-3">
        <Card className="shadow-card bg-gradient-to-br from-primary/10 to-primary/5 border-primary/20">
          <CardContent className="pt-6">
            <div className="flex items-center gap-4">
              <div className="p-3 rounded-xl bg-primary/20"><Award className="h-6 w-6 text-primary" /></div>
              <div><p className="text-sm text-muted-foreground">Total Certificates</p><p className="text-3xl font-bold">{certificates.length}</p></div>
            </div>
          </CardContent>
        </Card>
        <Card className="shadow-card bg-gradient-to-br from-healthcare/10 to-healthcare/5 border-healthcare/20">
          <CardContent className="pt-6">
            <div className="flex items-center gap-4">
              <div className="p-3 rounded-xl bg-healthcare/20"><CheckCircle className="h-6 w-6 text-healthcare" /></div>
              <div><p className="text-sm text-muted-foreground">Verified</p><p className="text-3xl font-bold">{certificates.filter(c => c.verified).length}</p></div>
            </div>
          </CardContent>
        </Card>
        <Card className="shadow-card bg-gradient-to-br from-accent/10 to-accent/5 border-accent/20">
          <CardContent className="pt-6">
            <div className="flex items-center gap-4">
              <div className="p-3 rounded-xl bg-accent/20"><Clock className="h-6 w-6 text-accent" /></div>
              <div><p className="text-sm text-muted-foreground">Pending</p><p className="text-3xl font-bold">{certificates.filter(c => !c.verified).length}</p></div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Certificates */}
      {certificates.length === 0 ? (
        <Card className="shadow-card">
          <CardContent className="py-16 text-center">
            <div className="relative mx-auto w-24 h-24 mb-6">
              <div className="absolute inset-0 bg-gradient-to-br from-primary/20 to-accent/20 rounded-full animate-pulse" />
              <div className="absolute inset-2 bg-card rounded-full flex items-center justify-center">
                <Award className="h-10 w-10 text-muted-foreground/50" />
              </div>
            </div>
            <h3 className="text-lg font-semibold mb-2">No Certificates Yet</h3>
            <p className="text-muted-foreground mb-4 max-w-md mx-auto">Complete your courses and internships to earn professionally verified certificates</p>
            <Button asChild><a href="/dashboard/courses">View My Courses</a></Button>
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-6 md:grid-cols-2">
          {certificates.map(cert => (
            <Card key={cert.id} className="shadow-card hover:shadow-card-hover transition-all duration-300 overflow-hidden group">
              {/* Certificate Visual Card */}
              <div className={`relative h-48 bg-gradient-to-br ${getGradient(cert.certificate_type)} p-6 text-white overflow-hidden`}>
                {/* Decorative elements */}
                <div className="absolute top-0 right-0 w-32 h-32 bg-white/10 rounded-full -translate-y-1/2 translate-x-1/2" />
                <div className="absolute bottom-0 left-0 w-20 h-20 bg-white/10 rounded-full translate-y-1/2 -translate-x-1/2" />
                <div className="absolute top-3 right-3 opacity-20"><Star className="h-8 w-8" /></div>
                
                {/* Certificate content */}
                <div className="relative z-10 h-full flex flex-col justify-between">
                  <div>
                    <div className="flex items-center gap-2 mb-1">
                      <Shield className="h-4 w-4" />
                      <span className="text-xs font-medium uppercase tracking-wider opacity-90">Aadhyra Innovations Certified</span>
                    </div>
                    <h3 className="text-xl font-bold">{getCertificateTypeName(cert.certificate_type)}</h3>
                  </div>
                  <div className="flex items-end justify-between">
                    <div>
                      <p className="text-sm opacity-80">Awarded to</p>
                      <p className="text-lg font-semibold">{profile?.full_name || 'Student'}</p>
                    </div>
                    <div className="bg-white/20 backdrop-blur-sm rounded-lg p-2">
                      <QrCode className="h-8 w-8" />
                    </div>
                  </div>
                </div>

                {/* Hover overlay */}
                <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                  <Button variant="secondary" size="sm" onClick={() => setPreviewCert(cert)}>
                    <Eye className="h-4 w-4 mr-2" /> View Certificate
                  </Button>
                </div>
              </div>

              <CardContent className="p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-mono text-muted-foreground bg-muted px-2 py-0.5 rounded">
                      {cert.certificate_id}
                    </span>
                    {cert.verified ? (
                      <Badge className="bg-healthcare/10 text-healthcare border-healthcare/20 text-xs"><CheckCircle className="h-3 w-3 mr-1" /> Verified</Badge>
                    ) : (
                      <Badge variant="outline" className="text-accent border-accent/30 text-xs"><Clock className="h-3 w-3 mr-1" /> Pending</Badge>
                    )}
                  </div>
                  <span className="text-xs text-muted-foreground">
                    {new Date(cert.issue_date).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}
                  </span>
                </div>

                <div className="flex gap-2">
                  <Button
                    className="flex-1"
                    size="sm"
                    onClick={() =>
                      void downloadCertificatePdf({
                        certificateId: cert.certificate_id,
                        holderName: profile?.full_name || 'Student',
                        programTitle: cert.programTitle || getCertificateTypeName(cert.certificate_type),
                        issueDate: cert.issue_date,
                        certificateType: cert.certificate_type,
                        startDate: cert.startDate,
                        endDate: cert.endDate,
                      })
                    }
                  >
                    <Download className="h-4 w-4 mr-2" /> Download PDF
                  </Button>
                  <Button variant="outline" size="sm" onClick={() => setPreviewCert(cert)}>
                    <Eye className="h-4 w-4" />
                  </Button>
                  {cert.qr_code_url && (
                    <Button variant="outline" size="sm" asChild>
                      <a href={cert.qr_code_url} target="_blank" rel="noopener noreferrer"><QrCode className="h-4 w-4" /></a>
                    </Button>
                  )}
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {/* Verification Info */}
      <Card className="border-dashed border-primary/30 bg-gradient-to-r from-primary/5 to-transparent">
        <CardContent className="pt-6">
          <div className="flex items-start gap-4">
            <div className="p-3 rounded-xl bg-primary/10"><Shield className="h-6 w-6 text-primary" /></div>
            <div>
              <h4 className="font-semibold mb-1">Certificate Verification</h4>
              <p className="text-sm text-muted-foreground">
                All certificates include a unique QR code and Certificate ID for employer verification. 
                Scan the QR code or visit <span className="text-primary font-medium">Aadhyra Innovations.com/verify</span> to authenticate.
              </p>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Certificate Preview Dialog */}
      <Dialog open={!!previewCert} onOpenChange={(o) => !o && setPreviewCert(null)}>
        <DialogContent className="max-w-4xl">
          <DialogHeader><DialogTitle>Certificate Preview</DialogTitle></DialogHeader>
          {previewCert && (
            <div className="space-y-4">
              <CertificatePreview
                params={{
                  certificateId: previewCert.certificate_id,
                  holderName: profile?.full_name || 'Student Name',
                  programTitle: previewCert.programTitle || getCertificateTypeName(previewCert.certificate_type),
                  issueDate: previewCert.issue_date,
                  certificateType: previewCert.certificate_type,
                  startDate: previewCert.startDate,
                  endDate: previewCert.endDate,
                }}
              />
              <div className="flex justify-end">
                <Button
                  onClick={() =>
                    void downloadCertificatePdf({
                      certificateId: previewCert.certificate_id,
                      holderName: profile?.full_name || 'Student Name',
                      programTitle: previewCert.programTitle || getCertificateTypeName(previewCert.certificate_type),
                      issueDate: previewCert.issue_date,
                      certificateType: previewCert.certificate_type,
                      startDate: previewCert.startDate,
                      endDate: previewCert.endDate,
                    })
                  }
                >
                  <Download className="h-4 w-4 mr-2" /> Download Certificate PDF
                </Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default DashboardCertificates;
