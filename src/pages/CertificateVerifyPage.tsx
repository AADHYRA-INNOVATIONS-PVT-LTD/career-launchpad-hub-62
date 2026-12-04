import { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import Navbar from "@/components/layout/Navbar";
import Footer from "@/components/layout/Footer";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Shield, Search, CheckCircle, XCircle, Loader2, Award, QrCode, GraduationCap, Star, Download } from "lucide-react";
import { downloadCertificatePdf } from "@/lib/pdfGenerators";

interface VerifiedCert {
  certificate_id: string;
  certificate_type: string;
  issue_date: string;
  verified: boolean;
  course_title: string;
  holder_name: string;
}

const CertificateVerifyPage = () => {
  const [searchParams] = useSearchParams();
  const initialId = searchParams.get("id") || "";
  const [certId, setCertId] = useState(initialId);
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<VerifiedCert | null>(null);
  const [notFound, setNotFound] = useState(false);
  const [searched, setSearched] = useState(false);

  const runVerification = async (idToVerify: string) => {
    const trimmed = idToVerify.trim();
    if (!trimmed) return;
    setLoading(true);
    setNotFound(false);
    setResult(null);
    setSearched(true);

    try {
      const { data, error } = await supabase
        .from("certificates")
        .select("certificate_id, certificate_type, issue_date, verified, course_id, user_id")
        .eq("certificate_id", trimmed)
        .maybeSingle();

      if (error || !data) {
        setNotFound(true);
        return;
      }

      const [courseRes, profileRes] = await Promise.all([
        supabase.from("courses").select("title").eq("id", data.course_id).maybeSingle(),
        supabase.from("profiles").select("full_name").eq("user_id", data.user_id).maybeSingle(),
      ]);

      setResult({
        certificate_id: data.certificate_id,
        certificate_type: data.certificate_type,
        issue_date: data.issue_date,
        verified: data.verified ?? false,
        course_title: courseRes.data?.title || "Aadhyra Program",
        holder_name: profileRes.data?.full_name || "Verified Participant",
      });
    } catch {
      setNotFound(true);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (initialId) {
      void runVerification(initialId);
    }
  }, [initialId]);

  const getTypeName = (type: string) => {
    switch (type) {
      case "completion":
        return "Course Completion";
      case "internship":
        return "Internship Completion";
      default:
        return "Certificate of Excellence";
    }
  };

  return (
    <div className="min-h-screen bg-background">
      <Navbar />
      <main>
        <section className="gradient-hero text-primary-foreground py-16">
          <div className="container">
            <div className="max-w-2xl mx-auto text-center">
              <div className="inline-flex items-center justify-center h-16 w-16 rounded-full bg-primary-foreground/20 mb-4">
                <Shield className="h-8 w-8" />
              </div>
              <h1 className="font-heading text-3xl md:text-4xl font-bold mb-3">Certificate Verification</h1>
              <p className="text-primary-foreground/80">
                Verify the authenticity of Aadhyra Innovations certificates using the Certificate ID or QR link
              </p>
            </div>
          </div>
        </section>

        <section className="py-12">
          <div className="container max-w-2xl">
            <Card className="shadow-card mb-8">
              <CardContent className="pt-6">
                <div className="flex gap-3">
                  <Input
                    placeholder="Enter Certificate ID (e.g., ADH-CERT-2026-XXXXX)"
                    value={certId}
                    onChange={(e) => setCertId(e.target.value)}
                    onKeyDown={(e) => e.key === "Enter" && runVerification(certId)}
                    className="flex-1"
                  />
                  <Button onClick={() => runVerification(certId)} disabled={loading || !certId.trim()}>
                    {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <><Search className="h-4 w-4 mr-2" /> Verify</>}
                  </Button>
                </div>
              </CardContent>
            </Card>

            {searched && !loading && (
              <>
                {result ? (
                  <Card className="shadow-card overflow-hidden">
                    <div className={`p-6 text-center ${result.verified ? "bg-gradient-to-r from-primary/10 to-primary/5" : "bg-gradient-to-r from-accent/10 to-accent/5"}`}>
                      {result.verified ? (
                        <div className="flex flex-col items-center gap-2">
                          <div className="h-16 w-16 rounded-full bg-primary/20 flex items-center justify-center">
                            <CheckCircle className="h-8 w-8 text-primary" />
                          </div>
                          <Badge className="bg-primary/10 text-primary border-primary/20 text-sm">Verified Certificate</Badge>
                        </div>
                      ) : (
                        <div className="flex flex-col items-center gap-2">
                          <div className="h-16 w-16 rounded-full bg-accent/20 flex items-center justify-center">
                            <Award className="h-8 w-8 text-accent" />
                          </div>
                          <Badge variant="outline" className="text-accent border-accent/30 text-sm">Verification Pending</Badge>
                        </div>
                      )}
                    </div>

                    <div className="p-6 space-y-4">
                      <div className="border-4 border-double border-primary/20 rounded-lg p-6 bg-gradient-to-br from-card to-primary/5 relative">
                        <div className="text-center space-y-3">
                          <div className="flex justify-center gap-1">
                            {[...Array(3)].map((_, i) => <Star key={i} className="h-4 w-4 text-accent fill-accent" />)}
                          </div>
                          <p className="text-xs uppercase tracking-[0.3em] text-muted-foreground">AADHYRA TECH VANTA PRIVATE LIMITED</p>
                          <h2 className="text-xl font-heading font-bold text-foreground">{getTypeName(result.certificate_type)}</h2>
                          <div className="py-2">
                            <p className="text-sm text-muted-foreground">Awarded to</p>
                            <p className="text-xl font-bold text-primary">{result.holder_name}</p>
                          </div>
                          <p className="text-sm text-muted-foreground">
                            for successfully completing <span className="font-medium text-foreground">{result.course_title}</span>
                          </p>
                          <div className="flex justify-center gap-6 pt-3">
                            <div className="text-center">
                              <div className="h-px w-24 bg-border mb-1" />
                              <p className="text-xs text-muted-foreground">Date: {new Date(result.issue_date).toLocaleDateString("en-IN")}</p>
                            </div>
                            <div className="bg-muted p-1.5 rounded"><QrCode className="h-8 w-8 text-muted-foreground" /></div>
                            <div className="text-center">
                              <div className="h-px w-24 bg-border mb-1" />
                              <p className="text-xs text-muted-foreground">Director, Aadhyra Innovations</p>
                            </div>
                          </div>
                          <p className="text-[10px] text-muted-foreground pt-2">Certificate ID: {result.certificate_id}</p>
                        </div>
                      </div>

                      {result.verified && (
                        <div className="flex justify-end">
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() =>
                              downloadCertificatePdf({
                                certificateId: result.certificate_id,
                                holderName: result.holder_name,
                                programTitle: result.course_title,
                                issueDate: result.issue_date,
                                certificateType: result.certificate_type,
                              })
                            }
                          >
                            <Download className="h-4 w-4 mr-2" /> Download Verified PDF
                          </Button>
                        </div>
                      )}
                    </div>
                  </Card>
                ) : notFound ? (
                  <Card className="shadow-card">
                    <CardContent className="py-12 text-center">
                      <div className="h-16 w-16 rounded-full bg-destructive/10 flex items-center justify-center mx-auto mb-4">
                        <XCircle className="h-8 w-8 text-destructive" />
                      </div>
                      <h3 className="text-lg font-semibold mb-2">Certificate Not Found</h3>
                      <p className="text-muted-foreground text-sm max-w-md mx-auto">
                        No certificate found with ID &quot;<span className="font-mono font-medium">{certId}</span>&quot;. Please check the ID and try again.
                      </p>
                    </CardContent>
                  </Card>
                ) : null}
              </>
            )}

            <Card className="mt-8 border-dashed border-primary/30 bg-gradient-to-r from-primary/5 to-transparent">
              <CardContent className="pt-6">
                <div className="flex items-start gap-4">
                  <div className="p-3 rounded-xl bg-primary/10"><GraduationCap className="h-6 w-6 text-primary" /></div>
                  <div>
                    <h4 className="font-semibold mb-1">How to Verify</h4>
                    <ul className="text-sm text-muted-foreground space-y-1">
                      <li>• Enter the Certificate ID printed on the certificate</li>
                      <li>• Or open the QR verification link (/verify?id=...)</li>
                      <li>• Verified certificates display a Verified Certificate badge</li>
                      <li>• For support, contact aadhyrainnovations@gmail.com</li>
                    </ul>
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>
        </section>
      </main>
      <Footer />
    </div>
  );
};

export default CertificateVerifyPage;
