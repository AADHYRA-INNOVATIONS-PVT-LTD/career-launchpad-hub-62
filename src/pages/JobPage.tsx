import Navbar from "@/components/layout/Navbar";
import Footer from "@/components/layout/Footer";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Clock,
  MapPin,
  Briefcase,
  IndianRupee,
  Users,
  ArrowRight,
  Filter,
  Star,
  Building2,
  TrendingUp,
  CheckCircle2,
  FileText,
  CreditCard,
  Code,
  Calendar,
  Loader2,
} from "lucide-react";
import { useState, useEffect } from "react";
import DemoVideoSection from "@/components/shared/DemoVideoSection";
import ApplyDialog from "@/components/career/ApplyDialog";
import { supabase } from "@/integrations/supabase/client";
import { CareerRole, FALLBACK_CAREER_ROLES } from "@/types/career";

import thumbCulture from "@/assets/demo-thumb-company-culture.jpg";
import thumbHiring from "@/assets/demo-thumb-hiring-process.jpg";
import thumbInternship from "@/assets/demo-thumb-internship.jpg";

const careerDemoVideos = [
  { title: "Life at AADHYRA INNOVATIONS", description: "Explore our work culture, team, and growth opportunities", duration: "4:15", category: "Company Culture", thumbnail: thumbCulture, gradient: "bg-gradient-to-br from-blue-600 to-primary" },
  { title: "Our Hiring Process Explained", description: "Step-by-step guide to Registration, MCQ, Coding, HR, and Evaluation rounds", duration: "5:30", category: "Hiring Process", thumbnail: thumbHiring, gradient: "bg-gradient-to-br from-emerald-500 to-teal-700" },
  { title: "Partner Company Placements", description: "How students get placed at TCS, Infosys, and other partner companies", duration: "4:00", category: "Placements", thumbnail: thumbInternship, gradient: "bg-gradient-to-br from-orange-500 to-red-600" },
];

const categories = ["All", "IT", "HR", "Digital Marketing", "Graphic Design", "Nursing", "Data Science", "Business"];
const jobTypes = ["All Types", "Full-time", "Part-time", "Contract", "Freelance"];

const getHiringSteps = (requiresCoding: boolean) => [
  { step: 1, title: "Select Role", description: "Browse jobs, select a role and review the full job description", icon: Briefcase, color: "bg-primary/10 text-primary" },
  { step: 2, title: "Registration Form", description: "Submit personal, academic & resume details stored in your profile", icon: FileText, color: "bg-primary/10 text-primary" },
  { step: 3, title: "MCQ Round (Proctored)", description: "Role-specific randomized MCQs with timer, camera, mic & tab lock", icon: CheckCircle2, color: "bg-primary/10 text-primary" },
  {
    step: 4,
    title: requiresCoding ? "Coding Round (Proctored)" : "Coding Round (Skipped for Non-IT)",
    description: requiresCoding
      ? "Live coding environment with sandboxed execution & AI proctoring"
      : "Non-IT roles skip coding and move directly to HR Interview",
    icon: Code,
    color: requiresCoding ? "bg-primary/10 text-primary" : "bg-muted text-muted-foreground",
  },
  { step: 5, title: "HR Interview Round", description: "Schedule a Zoom meeting or face-to-face office interview", icon: Calendar, color: "bg-primary/10 text-primary" },
  { step: 6, title: "Pay Evaluation Fee", description: "Fresher: ₹300 | Experienced: ₹700 via Razorpay after assessments", icon: CreditCard, color: "bg-accent/10 text-accent-foreground" },
];

const JobPage = () => {
  const [roles, setRoles] = useState<CareerRole[]>(FALLBACK_CAREER_ROLES);
  const [loading, setLoading] = useState(true);
  const [selectedCategory, setSelectedCategory] = useState("All");
  const [selectedType, setSelectedType] = useState("All Types");
  const [selectedJob, setSelectedJob] = useState<CareerRole | null>(null);
  const [applyJob, setApplyJob] = useState<CareerRole | null>(null);

  useEffect(() => {
    const fetchCareerRoles = async () => {
      try {
        const { data, error } = await (supabase as any)
          .from("career_roles")
          .select("*")
          .eq("is_active", true)
          .order("sort_order", { ascending: true });

        if (!error && Array.isArray(data) && data.length > 0) {
          setRoles(
            data.map((r: any) => ({
              ...r,
              skills: Array.isArray(r.skills) ? r.skills : [],
            })),
          );
        }
      } catch (err) {
        console.warn("Falling back to default career roles:", err);
      } finally {
        setLoading(false);
      }
    };

    fetchCareerRoles();
  }, []);

  const filtered = roles.filter((j) => {
    const catMatch = selectedCategory === "All" || j.category === selectedCategory;
    const typeMatch = selectedType === "All Types" || j.job_type === selectedType;
    return catMatch && typeMatch;
  });

  return (
    <div className="min-h-screen bg-background">
      <Navbar />
      <main>
        {/* Hero */}
        <section className="gradient-hero text-primary-foreground py-12 lg:py-16">
          <div className="container">
            <div className="max-w-3xl mx-auto text-center">
              <Badge className="bg-accent/20 text-accent-foreground border-accent/30 mb-4">💼 Aadhyra Innovations Careers</Badge>
              <h1 className="font-heading text-3xl md:text-4xl lg:text-5xl font-bold mb-4">
                Career at Aadhyra Innovations
              </h1>
              <p className="text-lg text-primary-foreground/80">
                Join our team or get placed with our partner companies. Register, complete proctored skill assessments, and track everything live in your dashboard.
              </p>
            </div>
          </div>
        </section>

        {/* Stats */}
        <section className="border-b bg-card">
          <div className="container py-4">
            <div className="flex flex-wrap justify-center gap-8 text-sm">
              <div className="flex items-center gap-2"><TrendingUp className="h-4 w-4 text-primary" /><span className="font-semibold text-foreground">5,000+</span><span className="text-muted-foreground">placements done</span></div>
              <div className="flex items-center gap-2"><Building2 className="h-4 w-4 text-primary" /><span className="font-semibold text-foreground">500+</span><span className="text-muted-foreground">hiring partners</span></div>
              <div className="flex items-center gap-2"><Star className="h-4 w-4 text-accent" /><span className="font-semibold text-foreground">₹8 LPA</span><span className="text-muted-foreground">avg. salary</span></div>
            </div>
          </div>
        </section>

        {/* Demo Videos */}
        <DemoVideoSection
          title="Career at Aadhyra Innovations"
          subtitle="Watch videos about our team, hiring process, and partner placements"
          videos={careerDemoVideos}
        />

        {/* Filters + Jobs */}
        <section className="py-8 lg:py-12">
          <div className="container">
            <div className="grid lg:grid-cols-[280px_1fr] gap-8">
              {/* Sidebar */}
              <aside className="space-y-6">
                <div className="bg-card rounded-xl border p-5">
                  <div className="flex items-center gap-2 mb-4">
                    <Filter className="h-4 w-4 text-primary" />
                    <h3 className="font-heading font-semibold text-foreground">Filters</h3>
                  </div>
                  <div className="space-y-4">
                    <div>
                      <label className="text-sm font-medium text-foreground mb-2 block">Category</label>
                      <div className="flex flex-wrap gap-2">
                        {categories.map((cat) => (
                          <button
                            key={cat}
                            onClick={() => setSelectedCategory(cat)}
                            className={`px-3 py-1.5 text-xs rounded-full border transition-colors ${selectedCategory === cat ? "bg-primary text-primary-foreground border-primary" : "bg-card text-muted-foreground border-border hover:border-primary"}`}
                          >
                            {cat}
                          </button>
                        ))}
                      </div>
                    </div>
                    <div>
                      <label className="text-sm font-medium text-foreground mb-2 block">Job Type</label>
                      <div className="flex flex-wrap gap-2">
                        {jobTypes.map((t) => (
                          <button
                            key={t}
                            onClick={() => setSelectedType(t)}
                            className={`px-3 py-1.5 text-xs rounded-full border transition-colors ${selectedType === t ? "bg-primary text-primary-foreground border-primary" : "bg-card text-muted-foreground border-border hover:border-primary"}`}
                          >
                            {t}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>
                </div>
              </aside>

              {/* Job Cards */}
              <div>
                <div className="flex items-center justify-between mb-6">
                  <p className="text-sm text-muted-foreground">
                    {loading ? "Loading openings..." : `${filtered.length} jobs found`}
                  </p>
                </div>

                {loading && roles.length === 0 ? (
                  <div className="flex justify-center py-12">
                    <Loader2 className="h-8 w-8 animate-spin text-primary" />
                  </div>
                ) : (
                  <div className="space-y-4">
                    {filtered.map((job) => {
                      const isExpanded = selectedJob?.slug === job.slug;
                      const steps = getHiringSteps(job.requires_coding);

                      return (
                        <div
                          key={job.slug}
                          className={`bg-card rounded-xl border shadow-card hover:shadow-card-hover transition-all overflow-hidden ${isExpanded ? "border-primary ring-1 ring-primary/20" : ""}`}
                        >
                          <div className="p-5">
                            <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
                              <div className="flex-1">
                                <div className="flex items-center gap-2 flex-wrap mb-1">
                                  <h3 className="font-heading font-semibold text-foreground">{job.title}</h3>
                                  {job.is_hot && <Badge className="bg-destructive/10 text-destructive text-xs">🔥 Hot</Badge>}
                                  <Badge variant="outline" className="text-[11px]">{job.category}</Badge>
                                </div>
                                <p className="text-sm text-muted-foreground mb-3">{job.company}</p>
                                <div className="flex flex-wrap items-center gap-4 text-sm text-muted-foreground mb-3">
                                  <span className="flex items-center gap-1"><MapPin className="h-3.5 w-3.5" />{job.location}</span>
                                  <span className="flex items-center gap-1"><IndianRupee className="h-3.5 w-3.5" />{job.salary_display}</span>
                                  <span className="flex items-center gap-1"><Briefcase className="h-3.5 w-3.5" />{job.experience_display}</span>
                                  <span className="flex items-center gap-1"><Clock className="h-3.5 w-3.5" />{job.job_type}</span>
                                </div>
                                <div className="flex flex-wrap gap-2">
                                  {job.skills.map((s) => (
                                    <span key={s} className="px-2 py-0.5 text-xs rounded-md bg-primary/10 text-primary">{s}</span>
                                  ))}
                                </div>
                              </div>
                              <div className="flex flex-col items-start sm:items-end gap-2 w-full sm:w-auto mt-3 sm:mt-0">
                                <span className="text-xs text-muted-foreground flex items-center gap-1">
                                  <Users className="h-3 w-3" />{job.applicants_count} applicants
                                </span>
                                <Button
                                  size="sm"
                                  variant="outline"
                                  className="w-full sm:w-auto"
                                  onClick={() => setSelectedJob(isExpanded ? null : job)}
                                >
                                  {isExpanded ? "Hide Details" : "View Details"}
                                </Button>
                              </div>
                            </div>
                          </div>

                          {/* Expanded Job Details */}
                          {isExpanded && (
                            <div className="border-t bg-muted/20 p-5 space-y-4">
                              <div>
                                <h4 className="font-semibold text-sm text-foreground mb-2">Job Description</h4>
                                <p className="text-sm text-muted-foreground whitespace-pre-line">{job.description}</p>
                              </div>

                              <div className="bg-card rounded-lg border p-4">
                                <h4 className="font-semibold text-sm text-foreground mb-3">6-Step Application &amp; Assessment Process</h4>
                                <div className="grid sm:grid-cols-2 gap-3">
                                  {steps.map((s) => (
                                    <div key={s.step} className="flex items-start gap-3">
                                      <div className={`h-7 w-7 rounded-full ${s.color} flex items-center justify-center flex-shrink-0 text-xs font-bold`}>
                                        {s.step}
                                      </div>
                                      <div>
                                        <p className="text-sm font-medium text-foreground">{s.title}</p>
                                        <p className="text-xs text-muted-foreground">{s.description}</p>
                                      </div>
                                    </div>
                                  ))}
                                </div>
                              </div>

                              <div>
                                <h4 className="font-semibold text-sm text-foreground mb-1">Merit-First Evaluation Fee (Step 6)</h4>
                                <p className="text-xs text-muted-foreground">
                                  Apply and complete your registration and assessments first with zero upfront fee. The one-time evaluation fee (Fresher: ₹300 | Experienced: ₹700) is completed at Step 6 via Razorpay.
                                </p>
                              </div>

                              <div className="flex flex-col sm:flex-row flex-wrap gap-3">
                                <Button className="w-full sm:w-auto gap-2" onClick={() => setApplyJob(job)}>
                                  Apply Now <ArrowRight className="h-4 w-4" />
                                </Button>
                              </div>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          </div>
        </section>
      </main>
      <Footer />

      {applyJob && (
        <ApplyDialog
          job={applyJob}
          open={!!applyJob}
          onClose={() => setApplyJob(null)}
        />
      )}
    </div>
  );
};

export default JobPage;
