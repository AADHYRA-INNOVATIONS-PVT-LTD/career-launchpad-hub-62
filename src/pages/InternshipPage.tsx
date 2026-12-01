import Navbar from "@/components/layout/Navbar";
import Footer from "@/components/layout/Footer";
import { Button } from "@/components/ui/button";
import { Link } from "react-router-dom";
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
  TrendingUp,
  Building2,
  Award,
  CheckCircle2,
  Code2,
  UserCheck,
  ShieldAlert,
  FileText,
  CreditCard,
} from "lucide-react";
import { useState } from "react";
import DemoVideoSection from "@/components/shared/DemoVideoSection";
import { INTERNSHIP_CATALOG, SOFTWARE_INTERNSHIP_COURSES } from "@/types/internship";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

import thumbInternship from "@/assets/demo-thumb-internship.jpg";
import thumbJava from "@/assets/demo-thumb-java.jpg";
import thumbHR from "@/assets/demo-thumb-hr.jpg";
import thumbMarketing from "@/assets/demo-thumb-marketing.jpg";
import thumbDesign from "@/assets/demo-thumb-design.jpg";
import thumbNursing from "@/assets/demo-thumb-nursing.jpg";
import thumbDataAnalytics from "@/assets/demo-thumb-data-analytics.jpg";
import thumbCloud from "@/assets/demo-thumb-cloud.jpg";
import thumbCyber from "@/assets/demo-thumb-cybersecurity.jpg";
import thumbPayroll from "@/assets/demo-thumb-payroll.jpg";
import thumbSEO from "@/assets/demo-thumb-seo.jpg";
import thumbMobileDev from "@/assets/demo-thumb-mobile-dev.jpg";

const internshipDemoVideos = [
  { title: "How Internships Work at Aadhyra Innovations", description: "Complete walkthrough of the internship program, tasks, and mentorship", duration: "4:00", category: "Overview", thumbnail: thumbInternship, gradient: "bg-gradient-to-br from-blue-500 to-indigo-700" },
  { title: "IT Internship - Real Project Demo", description: "See how interns build real applications with Java, Python, and React", duration: "5:20", category: "IT Internship", thumbnail: thumbJava, gradient: "bg-gradient-to-br from-emerald-500 to-green-700" },
  { title: "Data Analytics Internship", description: "Work on real datasets, build dashboards and generate business insights", duration: "4:45", category: "IT Internship", thumbnail: thumbDataAnalytics, gradient: "bg-gradient-to-br from-cyan-500 to-blue-700" },
  { title: "Cloud & DevOps Internship", description: "Deploy applications on AWS, manage CI/CD pipelines and containers", duration: "5:10", category: "IT Internship", thumbnail: thumbCloud, gradient: "bg-gradient-to-br from-amber-500 to-orange-700" },
  { title: "Cyber Security Internship", description: "Perform vulnerability assessments and penetration testing on live systems", duration: "4:55", category: "IT Internship", thumbnail: thumbCyber, gradient: "bg-gradient-to-br from-green-700 to-emerald-900" },
  { title: "Mobile App Dev Internship", description: "Build and publish real mobile apps for Android and iOS platforms", duration: "5:15", category: "IT Internship", thumbnail: thumbMobileDev, gradient: "bg-gradient-to-br from-violet-600 to-purple-800" },
  { title: "HR Internship Experience", description: "Learn recruitment, ATS systems, and talent sourcing hands-on", duration: "3:45", category: "HR Internship", thumbnail: thumbHR, gradient: "bg-gradient-to-br from-orange-500 to-amber-700" },
  { title: "Payroll & Compliance Internship", description: "Process real payroll, handle PF/ESI and statutory compliance", duration: "4:10", category: "HR Internship", thumbnail: thumbPayroll, gradient: "bg-gradient-to-br from-rose-500 to-pink-700" },
  { title: "Digital Marketing Internship", description: "Run live campaigns on Google Ads and social media platforms", duration: "4:30", category: "Marketing Internship", thumbnail: thumbMarketing, gradient: "bg-gradient-to-br from-pink-500 to-rose-700" },
  { title: "SEO & Content Internship", description: "Optimize real websites for search engines and create content strategies", duration: "4:00", category: "Marketing Internship", thumbnail: thumbSEO, gradient: "bg-gradient-to-br from-green-500 to-teal-700" },
  { title: "Design Internship Portfolio", description: "Create professional design portfolios during your internship", duration: "3:50", category: "Design Internship", thumbnail: thumbDesign, gradient: "bg-gradient-to-br from-violet-500 to-purple-700" },
  { title: "Nursing Clinical Internship", description: "Hospital-based clinical training and patient care experience", duration: "5:00", category: "Healthcare", thumbnail: thumbNursing, gradient: "bg-gradient-to-br from-cyan-500 to-teal-700" },
];

const categories = ["All", "IT", "Salesforce", "Accounting", "HR", "Digital Marketing", "Graphic Design", "Nursing", "Data Science", "Content Writing"];
const durations = ["All Durations", "1 Month", "2 Months", "3 Months", "6 Months"];

const internships = [
  { title: "Java Full Stack Developer Intern", company: "AADHYRA INNOVATIONS", location: "Work From Home", duration: "6 Months", stipend: "Performance-based up to ₹20,000", category: "IT", skills: ["Java", "Spring Boot", "React", "MySQL"], applicants: 245, isHot: true, type: "Live Online" },
  { title: "Python & AI/ML Intern", company: "AADHYRA INNOVATIONS", location: "Bangalore / Online", duration: "6 Months", stipend: "Performance-based up to ₹20,000", category: "IT", skills: ["Python", "TensorFlow", "Machine Learning"], applicants: 189, isHot: true, type: "Live Online" },
  { title: "MERN Full Stack Developer Intern", company: "AADHYRA INNOVATIONS", location: "Work From Home", duration: "6 Months", stipend: "Performance-based up to ₹20,000", category: "IT", skills: ["MongoDB", "Express.js", "React", "Node.js"], applicants: 214, isHot: true, type: "Live Online" },
  { title: "Software Testing & QA Automation Intern", company: "AADHYRA INNOVATIONS", location: "Work From Home", duration: "6 Months", stipend: "Performance-based up to ₹20,000", category: "IT", skills: ["Selenium", "Cypress", "API Testing", "JUnit"], applicants: 162, isHot: true, type: "Live Online" },
  { title: "Salesforce CRM & Developer Intern", company: "AADHYRA INNOVATIONS", location: "Bangalore / Online", duration: "6 Months", stipend: "Performance-based up to ₹20,000", category: "Salesforce", skills: ["Salesforce Admin", "Apex", "LWC", "Flow"], applicants: 178, isHot: true, type: "Live Online" },
  { title: "Accounting & Tally GST Intern", company: "AADHYRA INNOVATIONS", location: "Work From Home", duration: "3 Months", stipend: "Performance-based", category: "Accounting", skills: ["TallyPrime", "GST Filing", "Financial Reporting", "Excel"], applicants: 205, isHot: true, type: "Live Online" },
  { title: "HR Talent Acquisition Intern", company: "AADHYRA INNOVATIONS", location: "Work From Home", duration: "1 Month", stipend: "Performance-based up to ₹20,000–₹30,000", category: "HR", skills: ["Recruitment", "Candidate Screening", "Talent Acquisition"], applicants: 320, isHot: true, type: "30 Days Cohort" },
  { title: "Digital Marketing Intern", company: "AADHYRA INNOVATIONS", location: "Hybrid", duration: "3 Months", stipend: "Performance-based", category: "Digital Marketing", skills: ["SEO", "Google Ads", "Social Media"], applicants: 410, isHot: true, type: "Part-time" },
  { title: "UI/UX Design Intern", company: "AADHYRA INNOVATIONS", location: "Work From Home", duration: "2 Months", stipend: "Performance-based", category: "Graphic Design", skills: ["Figma", "Adobe XD", "Prototyping"], applicants: 156, isHot: false, type: "Part-time" },
  { title: "Nursing Clinical Intern", company: "AADHYRA HEALTH CONNECT", location: "Bangalore", duration: "6 Months", stipend: "Performance-based", category: "Nursing", skills: ["Patient Care", "ICU", "Emergency Care"], applicants: 98, isHot: false, type: "Full-time" },
  { title: "Data Analytics Intern", company: "AADHYRA INNOVATIONS", location: "Work From Home", duration: "6 Months", stipend: "Performance-based up to ₹20,000", category: "Data Science", skills: ["SQL", "Python", "Tableau", "Power BI"], applicants: 275, isHot: true, type: "Live Online" },
  { title: "Content Writing Intern", company: "AADHYRA INNOVATIONS", location: "Work From Home", duration: "1 Month", stipend: "Performance-based", category: "Content Writing", skills: ["Blog Writing", "SEO Content", "Copywriting"], applicants: 530, isHot: false, type: "Part-time" },
];

const InternshipPage = () => {
  const [selectedCategory, setSelectedCategory] = useState("All");
  const [selectedDuration, setSelectedDuration] = useState("All Durations");
  const [selectedSoftwareCourse, setSelectedSoftwareCourse] = useState<string>(SOFTWARE_INTERNSHIP_COURSES[0].label);

  const filtered = internships.filter((i) => {
    const catMatch = selectedCategory === "All" || i.category === selectedCategory;
    const durMatch = selectedDuration === "All Durations" || i.duration === selectedDuration;
    return catMatch && durMatch;
  });

  const hrProgram = INTERNSHIP_CATALOG.hr;
  const swProgram = INTERNSHIP_CATALOG.software;

  return (
    <div className="min-h-screen bg-background">
      <Navbar />
      <main>
        {/* Hero */}
        <section className="gradient-hero text-primary-foreground py-12 lg:py-16">
          <div className="container">
            <div className="max-w-3xl mx-auto text-center">
              <Badge className="bg-accent/20 text-accent-foreground border-accent/30 mb-4">
                Structured HR & Software Internship Tracks
              </Badge>
              <h1 className="font-heading text-3xl md:text-4xl lg:text-5xl font-bold mb-4">
                Internships That Build Your Career
              </h1>
              <p className="text-lg text-primary-foreground/85">
                Structured 1–6 months HR &amp; Software internship programs for students and recent graduates. Gain real execution experience, Offer Letter, ID Card, and Verified Certificate.
              </p>
              <div className="flex flex-wrap justify-center gap-4 mt-6">
                <Link to="/internships/enroll?program=hr">
                  <Button variant="accent" size="lg" className="rounded-full gap-2">
                    Enroll HR Internship <ArrowRight className="h-4 w-4" />
                  </Button>
                </Link>
                <Link to="/internships/enroll?program=software">
                  <Button variant="outline" size="lg" className="rounded-full border-2 border-primary-foreground bg-transparent text-primary-foreground hover:bg-primary-foreground/10 gap-2">
                    Enroll Software Internship <ArrowRight className="h-4 w-4" />
                  </Button>
                </Link>
              </div>
            </div>
          </div>
        </section>

        {/* Stats Bar */}
        <section className="border-b bg-card">
          <div className="container py-4">
            <div className="flex flex-wrap justify-center gap-8 text-sm">
              <div className="flex items-center gap-2"><TrendingUp className="h-4 w-4 text-primary" /><span className="font-semibold text-foreground">10,000+</span><span className="text-muted-foreground">applications</span></div>
              <div className="flex items-center gap-2"><Building2 className="h-4 w-4 text-primary" /><span className="font-semibold text-foreground">500+</span><span className="text-muted-foreground">companies hiring</span></div>
              <div className="flex items-center gap-2"><Star className="h-4 w-4 text-accent" /><span className="font-semibold text-foreground">Official Docs</span><span className="text-muted-foreground">Offer Letter · ID Card · Certificate</span></div>
            </div>
          </div>
        </section>

        {/* Official Two-Track Program Cards */}
        <section className="py-12 lg:py-16 bg-muted/20 border-b">
          <div className="container space-y-8">
            <div className="text-center max-w-2xl mx-auto">
              <Badge variant="outline" className="mb-3 text-primary border-primary/30 bg-primary/5">Official Programs</Badge>
              <h2 className="font-heading text-3xl md:text-4xl font-bold">Choose Your Internship Track</h2>
              <p className="text-muted-foreground mt-2">
                Separate dedicated dashboards, server-verified enrollment, and official credentials for both tracks.
              </p>
            </div>

            <div className="grid lg:grid-cols-2 gap-8">
              {/* HR Internship Card */}
              <div className="bg-card border-2 border-primary/20 rounded-2xl p-6 md:p-8 shadow-card flex flex-col justify-between relative overflow-hidden">
                <div>
                  <div className="flex items-center justify-between gap-3 flex-wrap mb-4">
                    <Badge className="bg-hr/15 text-hr border-hr/30 gap-1.5">
                      <UserCheck className="h-3.5 w-3.5" /> {hrProgram.durationLabel}
                    </Badge>
                    <Badge variant="outline" className="text-xs">Cohort-Based</Badge>
                  </div>

                  <h3 className="font-heading text-2xl font-bold mb-2">{hrProgram.title}</h3>
                  <p className="text-muted-foreground text-sm mb-6">{hrProgram.subtitle}</p>

                  <div className="space-y-3 mb-6">
                    <p className="text-xs font-bold uppercase tracking-wider text-primary">What You Learn & Do</p>
                    <ul className="space-y-2 text-sm">
                      {hrProgram.highlights.map((item) => (
                        <li key={item} className="flex items-start gap-2">
                          <CheckCircle2 className="h-4 w-4 text-healthcare mt-0.5 shrink-0" />
                          <span>{item}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  <div className="rounded-xl bg-muted/50 border p-4 space-y-2 mb-6 text-sm">
                    <p className="font-semibold flex items-center gap-2 text-foreground">
                      <TrendingUp className="h-4 w-4 text-accent" /> Performance-Based Opportunities
                    </p>
                    <p className="text-foreground font-medium">• {hrProgram.stipendSummary}</p>
                    <p className="text-foreground font-medium">• {hrProgram.fteSummary}</p>
                    <p className="text-xs text-muted-foreground flex items-start gap-1.5 pt-1">
                      <ShieldAlert className="h-3.5 w-3.5 text-amber-600 shrink-0 mt-0.5" />
                      <span>{hrProgram.disclaimer}</span>
                    </p>
                  </div>

                  <div className="flex flex-wrap gap-2 mb-6">
                    {hrProgram.deliverables.map((d) => (
                      <Badge key={d} variant="secondary" className="gap-1">
                        <Award className="h-3 w-3 text-primary" /> {d}
                      </Badge>
                    ))}
                  </div>
                </div>

                <div className="flex flex-wrap gap-3 pt-2 border-t">
                  <Link to="/internships/enroll?program=hr" className="flex-1">
                    <Button variant="accent" size="lg" className="w-full gap-2">
                      <CreditCard className="h-4 w-4" /> Enroll HR Track
                    </Button>
                  </Link>
                </div>
              </div>

              {/* Software Internship Card */}
              <div className="bg-card border-2 border-accent/30 rounded-2xl p-6 md:p-8 shadow-card flex flex-col justify-between relative overflow-hidden">
                <div>
                  <div className="flex items-center justify-between gap-3 flex-wrap mb-4">
                    <Badge className="bg-tech/15 text-tech border-tech/30 gap-1.5">
                      <Code2 className="h-3.5 w-3.5" /> {swProgram.durationLabel} · Live Online
                    </Badge>
                    <Badge variant="outline" className="text-xs">Mentor-Led</Badge>
                  </div>

                  <h3 className="font-heading text-2xl font-bold mb-2">{swProgram.title}</h3>
                  <p className="text-muted-foreground text-sm mb-6">{swProgram.subtitle}</p>

                  <div className="space-y-3 mb-6">
                    <p className="text-xs font-bold uppercase tracking-wider text-primary">Training & Engineering Delivery</p>
                    <ul className="space-y-2 text-sm">
                      {swProgram.highlights.map((item) => (
                        <li key={item} className="flex items-start gap-2">
                          <CheckCircle2 className="h-4 w-4 text-healthcare mt-0.5 shrink-0" />
                          <span>{item}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  <div className="rounded-xl bg-muted/50 border p-4 space-y-2 mb-6 text-sm">
                    <p className="font-semibold flex items-center gap-2 text-foreground">
                      <TrendingUp className="h-4 w-4 text-accent" /> Performance-Based Opportunities
                    </p>
                    <p className="text-foreground font-medium">• {swProgram.stipendSummary}</p>
                    <p className="text-foreground font-medium">• {swProgram.fteSummary}</p>
                    <p className="text-xs text-muted-foreground flex items-start gap-1.5 pt-1">
                      <ShieldAlert className="h-3.5 w-3.5 text-amber-600 shrink-0 mt-0.5" />
                      <span>{swProgram.disclaimer}</span>
                    </p>
                  </div>

                  <div className="mb-5 space-y-2">
                    <label className="text-xs font-bold uppercase tracking-wider text-primary block">
                      Select Course Specialization
                    </label>
                    <Select value={selectedSoftwareCourse} onValueChange={setSelectedSoftwareCourse}>
                      <SelectTrigger className="bg-background">
                        <SelectValue placeholder="Choose a course" />
                      </SelectTrigger>
                      <SelectContent>
                        {SOFTWARE_INTERNSHIP_COURSES.map((course) => (
                          <SelectItem key={course.id} value={course.label}>
                            {course.label} ({course.duration})
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <p className="text-[11px] text-muted-foreground">
                      Skills:{" "}
                      {SOFTWARE_INTERNSHIP_COURSES.find((c) => c.label === selectedSoftwareCourse)?.skills ||
                        "Java, Python, Full Stack & Domain Tracks"}
                    </p>
                  </div>

                  <div className="flex flex-wrap gap-2 mb-6">
                    {swProgram.deliverables.map((d) => (
                      <Badge key={d} variant="secondary" className="gap-1">
                        <FileText className="h-3 w-3 text-primary" /> {d}
                      </Badge>
                    ))}
                  </div>
                </div>

                <div className="flex flex-wrap gap-3 pt-2 border-t">
                  <Link
                    to={`/internships/enroll?program=software&course=${encodeURIComponent(selectedSoftwareCourse)}`}
                    className="flex-1"
                  >
                    <Button size="lg" className="w-full gap-2">
                      <CreditCard className="h-4 w-4" /> Enroll Software Track
                    </Button>
                  </Link>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Demo Videos */}
        <DemoVideoSection
          title="Internship Program Previews"
          subtitle="See what our interns learn and build during their programs"
          videos={internshipDemoVideos}
        />

        {/* Filters + Listings */}
        <section className="py-8 lg:py-12">
          <div className="container">
            <div className="grid lg:grid-cols-[280px_1fr] gap-8">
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
                            className={`px-3 py-1.5 text-xs rounded-full border transition-colors ${
                              selectedCategory === cat
                                ? "bg-primary text-primary-foreground border-primary"
                                : "bg-card text-muted-foreground border-border hover:border-primary"
                            }`}
                          >
                            {cat}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div>
                      <label className="text-sm font-medium text-foreground mb-2 block">Duration</label>
                      <div className="flex flex-wrap gap-2">
                        {durations.map((dur) => (
                          <button
                            key={dur}
                            onClick={() => setSelectedDuration(dur)}
                            className={`px-3 py-1.5 text-xs rounded-full border transition-colors ${
                              selectedDuration === dur
                                ? "bg-primary text-primary-foreground border-primary"
                                : "bg-card text-muted-foreground border-border hover:border-primary"
                            }`}
                          >
                            {dur}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>
                </div>
              </aside>

              <div>
                <div className="flex items-center justify-between mb-6">
                  <p className="text-sm text-muted-foreground">{filtered.length} internships found</p>
                </div>

                <div className="space-y-4">
                  {filtered.map((intern, idx) => (
                    <div key={idx} className="bg-card rounded-xl border shadow-card hover:shadow-card-hover transition-all p-5 group">
                      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
                        <div className="flex-1">
                          <div className="flex items-center gap-2 flex-wrap mb-1">
                            <h3 className="font-heading font-semibold text-foreground group-hover:text-primary transition-colors">{intern.title}</h3>
                            {intern.isHot && <Badge className="bg-destructive/10 text-destructive text-xs">Actively hiring</Badge>}
                          </div>
                          <p className="text-sm text-muted-foreground mb-3">{intern.company}</p>

                          <div className="flex flex-wrap items-center gap-4 text-sm text-muted-foreground mb-3">
                            <span className="flex items-center gap-1"><MapPin className="h-3.5 w-3.5" />{intern.location}</span>
                            <span className="flex items-center gap-1"><Clock className="h-3.5 w-3.5" />{intern.duration}</span>
                            <span className="flex items-center gap-1"><IndianRupee className="h-3.5 w-3.5" />{intern.stipend}</span>
                            <span className="flex items-center gap-1"><Briefcase className="h-3.5 w-3.5" />{intern.type}</span>
                          </div>

                          <div className="flex flex-wrap gap-2">
                            {intern.skills.map((s) => (
                              <span key={s} className="px-2 py-0.5 text-xs rounded-md bg-primary/10 text-primary">{s}</span>
                            ))}
                          </div>
                        </div>

                        <div className="flex flex-col items-end gap-2">
                          <span className="text-xs text-muted-foreground flex items-center gap-1"><Users className="h-3 w-3" />{intern.applicants} applicants</span>
                          <Link
                            to={
                              intern.category === "HR"
                                ? "/internships/enroll?program=hr"
                                : `/internships/enroll?program=software&course=${encodeURIComponent(intern.title.replace(/ Intern$/, ""))}`
                            }
                          >
                            <Button size="sm" className="group/btn">
                              Apply Now <ArrowRight className="h-3 w-3 transition-transform group-hover/btn:translate-x-1" />
                            </Button>
                          </Link>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </section>
      </main>
      <Footer />
    </div>
  );
};

export default InternshipPage;
