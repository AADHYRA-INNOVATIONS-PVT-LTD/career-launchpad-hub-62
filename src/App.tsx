import { lazy, Suspense } from "react";
import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { AuthProvider } from "@/contexts/AuthContext";

// Public Pages
import Index from "./pages/Index";
import AboutPage from "./pages/AboutPage";
import CoursesPage from "./pages/CoursesPage";
import PlacementPage from "./pages/PlacementPage";
import ContactPage from "./pages/ContactPage";
import CareersPage from "./pages/CareersPage";
import ApplyPage from "./pages/ApplyPage";
import AuthPage from "./pages/AuthPage";
import ForgotPasswordPage from "./pages/ForgotPasswordPage";
import LoginPage from "./pages/auth/LoginPage";
import SignupPage from "./pages/auth/SignupPage";
import ProjectLoginPage from "./pages/auth/ProjectLoginPage";
import ProjectSignupPage from "./pages/auth/ProjectSignupPage";
import VerifyEmailPage from "./pages/auth/VerifyEmailPage";
import AuthCallback from "./pages/auth/AuthCallback";
import LegacyAuthEntry from "./pages/auth/LegacyAuthEntry";
import ProtectedRoute from "./components/auth/ProtectedRoute";
import PublicOnlyRoute from "./components/auth/PublicOnlyRoute";
import NotFound from "./pages/NotFound";
import HRInternshipLanding from "./pages/HRInternshipLanding";
import InternshipPage from "./pages/InternshipPage";
import JobPage from "./pages/JobPage";
import CareerApplyPage from "./pages/CareerApplyPage";
import AdminAuth from "./pages/admin/AdminAuth";
import CertificateVerifyPage from "./pages/CertificateVerifyPage";
import InternshipEnrollPage from "./pages/InternshipEnrollPage";
import IdCardCreatorPage from "./pages/IdCardCreatorPage";
import CampusDrivePage from "./pages/CampusDrivePage";
import StudentAmbassadorPage from "./pages/StudentAmbassadorPage";
import AmbassadorOnboardingPage from "./pages/ambassador/AmbassadorOnboardingPage";
import AmbassadorDashboardPage from "./pages/ambassador/AmbassadorDashboardPage";
import AssessmentResultsPage from "./pages/AssessmentResultsPage";

// Services Pages
import ServicesPage from "./pages/ServicesPage";
import AIServicesPage from "./pages/services/AIServicesPage";
import CloudServicesPage from "./pages/services/CloudServicesPage";
import DataAnalyticsPage from "./pages/services/DataAnalyticsPage";
import CyberSecurityPage from "./pages/services/CyberSecurityPage";
import WebMobilePage from "./pages/services/WebMobilePage";
import CRMServicesPage from "./pages/services/CRMServicesPage";
import RSuitePage from "./pages/services/RSuitePage";

// Legal Pages
import TermsPage from "./pages/legal/TermsPage";
import PrivacyPage from "./pages/legal/PrivacyPage";
import RefundPage from "./pages/legal/RefundPage";
import CookiesPage from "./pages/legal/CookiesPage";
import DisclaimerPage from "./pages/legal/DisclaimerPage";

// Placement Sub-portals
import TalentConnectPage from "./pages/placement/TalentConnectPage";
import TechPartnerPage from "./pages/placement/TechPartnerPage";
import HealthConnectPage from "./pages/placement/HealthConnectPage";
import AILabPage from "./pages/placement/AILabPage";

// Global Components
import AIChatbot from "./components/shared/AIChatbot";
import ScrollToTop from "./components/shared/ScrollToTop";

// Dashboard Layout & Pages
import DashboardLayout from "./layouts/DashboardLayout";
import DashboardHome from "./pages/dashboard/DashboardHome";
import DashboardCourses from "./pages/dashboard/DashboardCourses";
import DashboardInterview from "./pages/dashboard/DashboardInterview";
import DashboardProfile from "./pages/dashboard/DashboardProfile";
import InterviewRoundPage from "./pages/dashboard/InterviewRoundPage";
import DashboardPayments from "./pages/dashboard/DashboardPayments";
import DashboardCertificates from "./pages/dashboard/DashboardCertificates";
import DashboardInternship from "./pages/dashboard/DashboardInternship";
import DashboardResume from "./pages/dashboard/DashboardResume";
import DashboardPortfolio from "./pages/dashboard/DashboardPortfolio";
import DashboardProjects from "./pages/dashboard/DashboardProjects";
import DashboardPlacement from "./pages/dashboard/DashboardPlacement";
import CourseLearning from "./pages/dashboard/CourseLearning";
import ComingSoon from "./components/dashboard/ComingSoon";
import DashboardProgress from "./pages/dashboard/DashboardProgress";
import HRInternDashboard from "./pages/dashboard/HRInternDashboard";
import HRProjectDashboardPage from "./pages/dashboard/HRProjectDashboardPage";
import HRStudentProjectsPage from "./pages/dashboard/HRStudentProjectsPage";
import HRSoftwareProjectsPage from "./pages/dashboard/HRSoftwareProjectsPage";
import StudentProjectDashboard from "./pages/dashboard/StudentProjectDashboard";
import SoftwareInternDashboard from "./pages/dashboard/SoftwareInternDashboard";
import SoftwareTasksPage from "./pages/dashboard/SoftwareTasksPage";
import SoftwareTaskDetailPage from "./pages/dashboard/SoftwareTaskDetailPage";
import StudentProjectPaymentPage from "./pages/StudentProjectPaymentPage";
import FreelancerDashboard from "./pages/freelancer/FreelancerDashboard";
import PatientDashboardHome from "./pages/dashboard/PatientDashboard";
import DoctorDashboardHome from "./pages/dashboard/DoctorDashboard";
import PatientAppointments from "./pages/health/PatientAppointments";
import DoctorConsultation from "./pages/health/DoctorConsultation";
import FreelancerProjects from "./pages/freelancer/FreelancerProjects";
import FreelancerBids from "./pages/freelancer/FreelancerBids";
import FreelancerEarnings from "./pages/freelancer/FreelancerEarnings";
import FreelancerContracts from "./pages/freelancer/FreelancerContracts";
import FreelancerPortfolio from "./pages/freelancer/FreelancerPortfolio";

// Admin Pages
import AdminDashboard from "./pages/admin/AdminDashboard";
import AdminAnalytics from "./pages/admin/AdminAnalytics";
import AdminStudents from "./pages/admin/AdminStudents";
import AdminCourses from "./pages/admin/AdminCourses";
import AdminProjects from "./pages/admin/AdminProjects";
import AdminProjectDashboard from "./pages/admin/AdminProjectDashboard";
import AdminInterviews from "./pages/admin/AdminInterviews";
import AdminEmployers from "./pages/admin/AdminEmployers";
import AdminCertificates from "./pages/admin/AdminCertificates";
import AdminPayments from "./pages/admin/AdminPayments";
import UpdatePassword from "./pages/UpdatePassword";
import AdminSettings from "./pages/admin/AdminSettings";
import AdminInternshipsPage from "./pages/admin/AdminInternshipsPage";
import AdminRecruitmentPage from "./pages/admin/AdminRecruitmentPage";
import AdminPartnersPage from "./pages/admin/AdminPartnersPage";
import AdminTrainingPage from "./pages/admin/AdminTrainingPage";
const AdminSoftwareTasksPage = lazy(() => import("./pages/admin/AdminSoftwareTasksPage"));
import AdminEmailsPage from "./pages/admin/AdminEmailsPage";
import AdminSheetsSyncPage from "./pages/admin/AdminSheetsSyncPage";
import AdminReportsPage from "./pages/admin/AdminReportsPage";
import AdminAmbassadorsPage from "./pages/admin/AdminAmbassadorsPage";

// Employer Pages
import EmployerLayout from "./layouts/EmployerLayout";
import EmployerAuth from "./pages/employer/EmployerAuth";
import EmployerRegister from "./pages/employer/EmployerRegister";
import EmployerDashboard from "./pages/employer/EmployerDashboard";
import EmployerJobs from "./pages/employer/EmployerJobs";
import EmployerCandidates from "./pages/employer/EmployerCandidates";
import EmployerCompany from "./pages/employer/EmployerCompany";
import EmployerDocuments from "./pages/employer/EmployerDocuments";
import EmployerSettings from "./pages/employer/EmployerSettings";

const queryClient = new QueryClient();

const App = () => (
  <QueryClientProvider client={queryClient}>
    <TooltipProvider>
      <Toaster />
      <Sonner />
      <BrowserRouter basename={import.meta.env.BASE_URL} future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
        <ScrollToTop />
        <AuthProvider>
          <Routes>
            {/* Public Routes */}
            <Route path="/" element={<Index />} />
            <Route path="/about" element={<AboutPage />} />
            <Route path="/courses" element={<CoursesPage />} />
            <Route path="/courses/:category" element={<CoursesPage />} />
            <Route path="/placement" element={<PlacementPage />} />
            <Route path="/contact" element={<ContactPage />} />
            <Route path="/careers" element={<CareersPage />} />
            <Route path="/hr-training" element={<Navigate to="/internships" replace />} />
            <Route path="/hr-internship" element={<HRInternshipLanding />} />
            <Route path="/internships" element={<InternshipPage />} />
            <Route path="/internships/enroll" element={<InternshipEnrollPage />} />
            <Route path="/internships/id-card" element={<IdCardCreatorPage />} />
            <Route path="/career" element={<JobPage />} />
            <Route path="/career/apply/:roleSlug" element={<ProtectedRoute roles={['student', 'admin']}><CareerApplyPage /></ProtectedRoute>} />
            <Route path="/campus-drive" element={<CampusDrivePage />} />
            <Route path="/student-ambassador" element={<StudentAmbassadorPage />} />
            <Route path="/campus-ambassador" element={<Navigate to="/student-ambassador" replace />} />
            <Route path="/ambassador/onboarding" element={<AmbassadorOnboardingPage />} />
            <Route path="/ambassador/dashboard" element={<AmbassadorDashboardPage />} />
            <Route path="/student-project-payment" element={<StudentProjectPaymentPage />} />
            <Route path="/career/results" element={<AssessmentResultsPage />} />
            <Route path="/placement/talent-connect" element={<TalentConnectPage />} />
            <Route path="/placement/tech-partner" element={<TechPartnerPage />} />
            <Route path="/placement/health-connect" element={<HealthConnectPage />} />
            <Route path="/placement/ai-lab" element={<AILabPage />} />
            <Route path="/apply" element={<ApplyPage />} />
            <Route path="/verify" element={<CertificateVerifyPage />} />
            <Route path="/verify" element={<CertificateVerifyPage />} />
            <Route path="/verify-certificate" element={<CertificateVerifyPage />} />
            <Route path="/auth" element={<LegacyAuthEntry />} />
            <Route path="/login" element={<PublicOnlyRoute><LoginPage /></PublicOnlyRoute>} />
            <Route path="/signup" element={<PublicOnlyRoute><SignupPage /></PublicOnlyRoute>} />
            <Route path="/project-login" element={<PublicOnlyRoute><ProjectLoginPage /></PublicOnlyRoute>} />
            <Route path="/project-signup" element={<PublicOnlyRoute><ProjectSignupPage /></PublicOnlyRoute>} />
            <Route path="/verify-email" element={<PublicOnlyRoute><VerifyEmailPage /></PublicOnlyRoute>} />
            <Route path="/auth/callback" element={<AuthCallback />} />
            <Route path="/forgot-password" element={<PublicOnlyRoute><ForgotPasswordPage /></PublicOnlyRoute>} />
            <Route path="/admin/login" element={<AdminAuth />} />
            <Route path="/update-password" element={<UpdatePassword />} />

            {/* Services */}
            <Route path="/services" element={<ServicesPage />} />
            <Route path="/services/ai" element={<AIServicesPage />} />
            <Route path="/services/cloud" element={<CloudServicesPage />} />
            <Route path="/services/data-analytics" element={<DataAnalyticsPage />} />
            <Route path="/services/cyber-security" element={<CyberSecurityPage />} />
            <Route path="/services/web-mobile" element={<WebMobilePage />} />
            <Route path="/services/crm" element={<CRMServicesPage />} />
            <Route path="/services/r-suite" element={<RSuitePage />} />

            {/* Legal */}
            <Route path="/terms" element={<TermsPage />} />
            <Route path="/privacy" element={<PrivacyPage />} />
            <Route path="/refund" element={<RefundPage />} />
            <Route path="/cookies" element={<CookiesPage />} />
            <Route path="/disclaimer" element={<DisclaimerPage />} />

            {/* Employer Auth Routes */}
            <Route path="/employer/auth" element={<EmployerAuth />} />
            <Route path="/employer/register" element={<EmployerRegister />} />

            {/* Employer Dashboard Routes */}
            <Route path="/employer/dashboard/*" element={<Navigate to="/employer" replace />} />
            <Route path="/employer" element={<EmployerLayout />}>
              <Route index element={<EmployerDashboard />} />
              <Route path="jobs" element={<EmployerJobs />} />
              <Route path="candidates" element={<EmployerCandidates />} />
              <Route path="company" element={<EmployerCompany />} />
              <Route path="documents" element={<EmployerDocuments />} />
              <Route path="settings" element={<EmployerSettings />} />
            </Route>

            {/* Isolated HR Intern Dashboard */}
            <Route path="/dashboard/hr" element={<ProtectedRoute roles={['student', 'admin']}><DashboardLayout role="hr_intern" /></ProtectedRoute>}>
              <Route index element={<HRInternDashboard />} />
              <Route path="project-dashboard" element={<HRProjectDashboardPage />} />
              <Route path="student-projects" element={<HRStudentProjectsPage />} />
              <Route path="assigned-projects" element={<HRSoftwareProjectsPage />} />
            </Route>

            {/* Isolated Software Intern Dashboard (zero HR recruitment tasks) */}
            <Route path="/dashboard/software" element={<ProtectedRoute roles={['student', 'admin']}><DashboardLayout role="software_intern" /></ProtectedRoute>}>
              <Route index element={<SoftwareInternDashboard />} />
            </Route>
            <Route path="/dashboard/software-tasks" element={<ProtectedRoute roles={['student', 'admin']}><DashboardLayout role="software_intern" /></ProtectedRoute>}>
              <Route index element={<SoftwareTasksPage />} />
              <Route path=":taskNumber" element={<SoftwareTaskDetailPage />} />
            </Route>

            {/* Student Project Portal */}
            <Route path="/project-dashboard" element={<ProtectedRoute roles={['student', 'admin']}><DashboardLayout role="student_project" /></ProtectedRoute>}>
              <Route index element={<StudentProjectDashboard />} />
            </Route>

            {/* Student / Employee Dashboard Routes */}
            <Route path="/dashboard" element={<ProtectedRoute roles={['student', 'admin']}><DashboardLayout /></ProtectedRoute>}>
              <Route index element={<DashboardHome />} />
              <Route path="courses" element={<DashboardCourses />} />
              <Route path="courses/:courseId/learn" element={<CourseLearning />} />
              <Route path="interview" element={<DashboardInterview />} />
              <Route path="interview/:categoryId/:round" element={<InterviewRoundPage />} />
              <Route path="payments" element={<DashboardPayments />} />
              <Route path="certificates" element={<DashboardCertificates />} />
              <Route path="internship" element={<DashboardInternship />} />
              <Route path="applications" element={<DashboardInternship />} />
              <Route path="hr-tasks" element={<HRInternDashboard defaultTab="tasks" />} />
              <Route path="id-card" element={<IdCardCreatorPage embedded />} />
              <Route path="resume" element={<DashboardResume />} />
              <Route path="portfolio" element={<DashboardPortfolio />} />
              <Route path="projects" element={<DashboardProjects />} />
              <Route path="placement" element={<DashboardPlacement />} />
              <Route path="progress" element={<DashboardProgress />} />
              <Route path="profile" element={<DashboardProfile />} />
            </Route>

            {/* Freelancer Dashboard Routes */}
            <Route path="/freelancer-dashboard" element={<DashboardLayout role="freelancer" />}>
              <Route index element={<FreelancerDashboard />} />
              <Route path="projects" element={<FreelancerProjects />} />
              <Route path="bids" element={<FreelancerBids />} />
              <Route path="portfolio" element={<FreelancerPortfolio />} />
              <Route path="earnings" element={<FreelancerEarnings />} />
              <Route path="contracts" element={<FreelancerContracts />} />
            </Route>

            {/* Patient Dashboard Routes */}
            <Route path="/patient-dashboard" element={<DashboardLayout role="patient" />}>
              <Route index element={<PatientDashboardHome />} />
              <Route path="appointments" element={<PatientAppointments />} />
              <Route path="records" element={<ComingSoon title="Medical Records" />} />
              <Route path="prescriptions" element={<ComingSoon title="Prescriptions" />} />
            </Route>
            {/* Doctor Dashboard Routes */}
            <Route path="/doctor-dashboard" element={<DashboardLayout role="doctor" />}>
              <Route index element={<DoctorDashboardHome />} />
              <Route path="consult/:id" element={<DoctorConsultation />} />
              <Route path="appointments" element={<ComingSoon title="Appointments" />} />
            </Route>

            {/* Centralized Admin Dashboard Routes */}
            <Route path="/admin" element={<ProtectedRoute roles={['admin']}><DashboardLayout isAdmin /></ProtectedRoute>}>
              <Route index element={<AdminDashboard />} />
              <Route path="analytics" element={<AdminAnalytics />} />
              <Route path="ambassadors" element={<AdminAmbassadorsPage />} />
              <Route path="hr" element={<AdminInternshipsPage programType="hr" />} />
              <Route path="software" element={<AdminInternshipsPage programType="software" />} />
              <Route
                path="software-tasks"
                element={
                  <Suspense fallback={<div className="p-8 text-sm text-muted-foreground">Loading evaluator workspace...</div>}>
                    <AdminSoftwareTasksPage />
                  </Suspense>
                }
              />
              <Route path="recruitment" element={<AdminRecruitmentPage />} />
              <Route path="partners" element={<AdminPartnersPage />} />
              <Route path="training" element={<AdminTrainingPage />} />
              <Route path="students" element={<AdminStudents />} />
              <Route path="courses" element={<AdminCourses />} />
              <Route path="project-dashboard" element={<AdminProjectDashboard />} />
              <Route path="projects" element={<AdminProjects />} />
              <Route path="interviews" element={<AdminInterviews />} />
              <Route path="employers" element={<AdminEmployers />} />
              <Route path="certificates" element={<AdminCertificates />} />
              <Route path="payments" element={<AdminPayments />} />
              <Route path="emails" element={<AdminEmailsPage />} />
              <Route path="sheets" element={<AdminSheetsSyncPage />} />
              <Route path="reports" element={<AdminReportsPage />} />
              <Route path="settings" element={<AdminSettings />} />
            </Route>

            {/* Catch-all */}
            <Route path="*" element={<NotFound />} />
          </Routes>
          <AIChatbot />
        </AuthProvider>
      </BrowserRouter>
    </TooltipProvider>
  </QueryClientProvider>
);

export default App;
