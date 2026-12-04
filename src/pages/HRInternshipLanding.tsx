import Navbar from "@/components/layout/Navbar";
import Footer from "@/components/layout/Footer";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Link } from "react-router-dom";
import {
  Briefcase,
  CheckCircle2,
  Users,
  Target,
  ArrowRight,
  GraduationCap,
  Award,
  ShieldAlert,
  IndianRupee,
  Lock,
} from "lucide-react";

const HRInternshipLanding = () => {
  return (
    <div className="min-h-screen bg-background">
      <Navbar />
      <main>
        {/* Hero Section */}
        <section className="relative gradient-hero text-primary-foreground py-20 lg:py-28 overflow-hidden">
          <div className="container relative z-10 text-center max-w-4xl mx-auto">
            <Badge className="mb-4 bg-white/20 text-white border-white/30 backdrop-blur">
              AADHYRA INNOVATIONS · Structured Cohort · 30 Days
            </Badge>
            <h1 className="font-heading text-4xl md:text-6xl font-bold mb-6 leading-tight">
              30 Days HR Internship Program
            </h1>
            <p className="text-xl text-primary-foreground/90 mb-8 leading-relaxed max-w-2xl mx-auto">
              Master HR training, recruitment fundamentals, candidate screening, and talent acquisition with practical HR exposure. Performance-based stipend opportunity up to ₹20,000–₹30,000 &amp; merit-evaluated FTE conversion opportunity.
            </p>
            <div className="flex flex-wrap gap-4 justify-center">
              <Link to="/internships/enroll?program=hr">
                <Button size="lg" variant="accent" className="gap-2 text-lg px-8 h-14 rounded-full">
                  Enroll Now <ArrowRight className="h-5 w-5" />
                </Button>
              </Link>
              <Link to="/internships">
                <Button
                  size="lg"
                  variant="outline"
                  className="gap-2 text-lg px-8 h-14 rounded-full border-2 border-primary-foreground bg-transparent text-primary-foreground hover:bg-primary-foreground/10"
                >
                  Back to Internships
                </Button>
              </Link>
            </div>
          </div>
        </section>

        {/* Program Breakdown */}
        <section className="py-16 bg-muted/30">
          <div className="container">
            <div className="text-center mb-12">
              <Badge variant="outline" className="mb-3 text-primary border-primary/30 bg-primary/5">30-Day Journey</Badge>
              <h2 className="font-heading text-3xl md:text-4xl font-bold">Program Structure &amp; Exposure</h2>
            </div>

            <div className="grid md:grid-cols-4 gap-6">
              {[
                { phase: 1, days: "Orientation", title: "HR Training & Recruitment Fundamentals", icon: GraduationCap },
                { phase: 2, days: "Milestone 1", title: "Live Execution & Candidate Screening", icon: Target },
                { phase: 3, days: "Milestone 2", title: "Progressive Talent Acquisition (Unlockable)", icon: Users },
                { phase: 4, days: "Milestone 3", title: "Final Specialization & Evaluation (Unlockable)", icon: Award },
              ].map((step) => {
                const Icon = step.icon;
                return (
                  <div key={step.phase} className="bg-card border rounded-2xl p-6 text-center shadow-card">
                    <div className="w-14 h-14 mx-auto rounded-full gradient-primary text-white flex items-center justify-center mb-4">
                      <Icon className="h-6 w-6" />
                    </div>
                    <Badge variant="secondary" className="mb-3">Phase {step.phase} • {step.days}</Badge>
                    <h3 className="font-bold text-base">{step.title}</h3>
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        {/* Non-Disclosed Progressive Milestones */}
        <section className="py-16">
          <div className="container max-w-4xl">
            <div className="text-center mb-10">
              <h2 className="font-heading text-3xl md:text-4xl font-bold mb-3">3 Progressive Execution Milestones</h2>
              <p className="text-muted-foreground max-w-2xl mx-auto">
                Each task unlocks sequentially inside your HR Intern Dashboard once the previous milestone is verified and approved. Task details are disclosed inside your portal as you progress.
              </p>
            </div>

            <div className="grid md:grid-cols-3 gap-6">
              {[
                { num: "01", title: "Milestone 1", desc: "Unlocked on enrollment inside your HR Live Tasks dashboard." },
                { num: "02", title: "Milestone 2", desc: "Confidential until Milestone 1 is verified and approved." },
                { num: "03", title: "Milestone 3", desc: "Final specialization options revealed after Milestone 2." },
              ].map((m, idx) => (
                <div key={m.num} className="bg-card border rounded-2xl p-6 text-center shadow-card space-y-3">
                  <div className="w-12 h-12 rounded-full bg-primary/10 text-primary font-heading font-bold flex items-center justify-center mx-auto">
                    {idx === 0 ? m.num : <Lock className="h-5 w-5" />}
                  </div>
                  <h3 className="font-bold text-lg">{m.title}</h3>
                  <p className="text-xs text-muted-foreground">{m.desc}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Benefits & Disclaimer */}
        <section className="py-16 bg-primary/5 border-t">
          <div className="container max-w-4xl">
            <h2 className="font-heading text-3xl font-bold mb-6 flex items-center gap-3">
              <Briefcase className="h-7 w-7 text-primary" /> Deliverables &amp; Performance Opportunities
            </h2>
            <div className="grid sm:grid-cols-3 gap-4 mb-6">
              {["Official Offer Letter", "Official ID Card", "Verified Completion Certificate"].map((benefit) => (
                <div key={benefit} className="bg-card border p-4 rounded-xl flex items-center gap-3 shadow-sm">
                  <CheckCircle2 className="h-5 w-5 text-healthcare shrink-0" />
                  <span className="font-medium text-sm">{benefit}</span>
                </div>
              ))}
            </div>
            <div className="bg-card border border-amber-300/60 rounded-xl p-5 flex items-start gap-3">
              <ShieldAlert className="h-5 w-5 text-amber-600 shrink-0 mt-0.5" />
              <div className="text-sm space-y-1">
                <p className="font-semibold flex items-center gap-1.5">
                  <IndianRupee className="h-4 w-4 text-primary" /> Performance-Based Stipend (Up to ₹20,000–₹30,000) &amp; FTE Conversion
                </p>
                <p className="text-muted-foreground">
                  Both the stipend opportunity and Full-Time Employment (FTE) conversion opportunity are strictly performance-based and awarded upon verified milestone completion and admin approval.
                </p>
              </div>
            </div>
          </div>
        </section>
      </main>
      <Footer />
    </div>
  );
};

export default HRInternshipLanding;
