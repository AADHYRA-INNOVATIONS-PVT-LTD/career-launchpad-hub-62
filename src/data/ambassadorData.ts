import {
  Award,
  BookOpen,
  Briefcase,
  Gift,
  GraduationCap,
  IndianRupee,
  Megaphone,
  Share2,
  Star,
  TrendingUp,
  Trophy,
  Users,
  Zap,
  Sparkles,
  Crown,
  Rocket,
  type LucideIcon,
} from "lucide-react";

export const AMBASSADOR_APPLY_URL =
  "https://docs.google.com/forms/d/e/1FAIpQLSfGoZPQsHKNBk-1ZQtPjHO0p7TEa_VWrj_kfWQoOt1eZqgDAQ/viewform?usp=header";

export interface AmbassadorStat {
  value: string;
  label: string;
  icon: LucideIcon;
}

export const ambassadorStats: AmbassadorStat[] = [
  { value: "2,000+", label: "Active Ambassadors", icon: Users },
  { value: "₹50L+", label: "Rewards Distributed", icon: IndianRupee },
  { value: "500+", label: "Colleges Covered", icon: GraduationCap },
  { value: "85%", label: "Get Full-time Offers", icon: Briefcase },
];

export const overviewBullets: string[] = [
  "Lead workshops, challenges, tech sessions & campus-wide activities",
  "Grow your network with AADHYRA mentors, professionals & ambitious peers",
  "Access AADHYRA premium courses with exclusive student benefits & free seats",
  "Collect Gold/Silver/Bronze certificates, cash rewards & priority internship openings",
];

export interface PerkBenefit {
  title: string;
  description: string;
  eyebrow: string;
  icon: LucideIcon;
}

export const perksBenefits: PerkBenefit[] = [
  {
    eyebrow: "Lead with Influence",
    title: "Experience Certificate & Official Title",
    description:
      "Carry the official AADHYRA Student Ambassador Program title with Gold/Silver/Bronze certificates & personalized LoR for top performers.",
    icon: Award,
  },
  {
    eyebrow: "Earn What Matters",
    title: "Incentives & Monthly Rewards",
    description:
      "Earn attractive incentives for every successful referral. Top ambassadors earn ₹5,000 – ₹25,000/month with direct UPI or bank payouts.",
    icon: IndianRupee,
  },
  {
    eyebrow: "Skills in Action",
    title: "Cashback & Milestone Bonuses",
    description:
      "Unlock exclusive cashback on your own course enrollments plus gadgets, surprise gifts & milestone bonuses at 10, 25, 50 & 100 referrals.",
    icon: Gift,
  },
  {
    eyebrow: "Stand Out on Campus",
    title: "Full-Time Opportunity & Career Head Start",
    description:
      "Top-performing ambassadors receive priority consideration for full-time roles at AADHYRA INNOVATIONS with competitive salary packages.",
    icon: Briefcase,
  },
  {
    eyebrow: "Upskill Free",
    title: "Free Premium Course Access",
    description:
      "Get free access to select AADHYRA courses including AI/ML, Python, Digital Marketing, and HR training programs to upgrade your profile.",
    icon: BookOpen,
  },
  {
    eyebrow: "Build Powerful Circles",
    title: "Sponsored Internships & Mentor Circles",
    description:
      "Step into rooms with industry mentors, experts & peers and receive sponsored internship opportunities with AADHYRA's partner companies.",
    icon: GraduationCap,
  },
];

export interface JourneyStep {
  step: string;
  title: string;
  description: string;
  icon: LucideIcon;
}

export const howItWorksSteps: JourneyStep[] = [
  {
    step: "01",
    title: "Get Onboarded & Join Communities",
    description:
      "Apply via the form, finish quick induction, and join our WhatsApp, Telegram & LinkedIn ambassador circles.",
    icon: Users,
  },
  {
    step: "02",
    title: "Spread the Word",
    description:
      "Promote AADHYRA internships, courses & placement drives through college groups, campaigns and social media.",
    icon: Megaphone,
  },
  {
    step: "03",
    title: "Lead the Action & Refer Students",
    description:
      "Host workshops & tech sessions, build campus visibility, and refer peers with real-time referral tracking.",
    icon: Share2,
  },
  {
    step: "04",
    title: "Reap Rewards & Monthly Payouts",
    description:
      "Earn cash payouts via UPI/bank transfer, unlock Gold/Silver/Bronze certificates, course perks & internships.",
    icon: IndianRupee,
  },
];

export interface RewardHighlight {
  title: string;
  description: string;
  valueBadge: string;
  icon: LucideIcon;
}

export const rewardHighlights: RewardHighlight[] = [
  {
    title: "Per Referral Reward",
    description:
      "Earn ₹200 – ₹2,000 for each successful course enrollment through your referral link.",
    valueBadge: "₹200 – ₹2,000",
    icon: Star,
  },
  {
    title: "Monthly Top Performer Bonus",
    description:
      "Top 10 ambassadors receive an extra ₹5,000 bonus every month plus special recognition.",
    valueBadge: "+₹5,000 / mo",
    icon: Zap,
  },
  {
    title: "Milestone Rewards",
    description:
      "Unlock free courses, gadgets, and surprise gifts at 10, 25, 50, and 100 referral milestones.",
    valueBadge: "10 · 25 · 50 · 100",
    icon: Gift,
  },
  {
    title: "Certificates, Badges & LoR",
    description:
      "Verified Bronze, Silver & Gold ambassador certificates, LinkedIn badges, goodies & personalized LoR.",
    valueBadge: "Bronze · Silver · Gold",
    icon: Trophy,
  },
];

export interface EarningTier {
  level: string;
  referrals: string;
  minRef: number;
  maxRef: number;
  earning: string;
  estimatePerRef: number;
  icon: LucideIcon;
}

export const earningTiers: EarningTier[] = [
  {
    level: "Starter",
    referrals: "5 referrals/month",
    minRef: 1,
    maxRef: 9,
    earning: "₹1,000 – ₹5,000",
    estimatePerRef: 500,
    icon: Sparkles,
  },
  {
    level: "Active",
    referrals: "10 referrals/month",
    minRef: 10,
    maxRef: 19,
    earning: "₹5,000 – ₹12,000",
    estimatePerRef: 800,
    icon: Rocket,
  },
  {
    level: "Star",
    referrals: "20 referrals/month",
    minRef: 20,
    maxRef: 29,
    earning: "₹12,000 – ₹25,000",
    estimatePerRef: 950,
    icon: TrendingUp,
  },
  {
    level: "Elite",
    referrals: "30+ referrals/month",
    minRef: 30,
    maxRef: 100,
    earning: "₹25,000+",
    estimatePerRef: 1100,
    icon: Crown,
  },
];

export interface TestimonialItem {
  name: string;
  college: string;
  reward: string;
  quote: string;
  avatar: string;
}

export const ambassadorTestimonials: TestimonialItem[] = [
  {
    name: "Priya Sharma",
    college: "VIT Vellore",
    reward: "₹18,000 earned",
    quote:
      "Being an AADHYRA Ambassador helped me earn while studying. I referred 12 friends and got a free Python course!",
    avatar: "PS",
  },
  {
    name: "Rahul Kumar",
    college: "SRM Chennai",
    reward: "₹25,000 earned",
    quote:
      "The ambassador program gave me real marketing experience. I was offered a full-time role after 3 months!",
    avatar: "RK",
  },
  {
    name: "Ananya Reddy",
    college: "RVCE Bangalore",
    reward: "₹15,000 earned",
    quote:
      "I earned incentives, got a free HR course, and now I'm working as a campus coordinator for AADHYRA.",
    avatar: "AR",
  },
];

export const eligibilityCriteria: string[] = [
  "Currently enrolled in any college/university (1st to final year, tech or non-tech)",
  "Active on social media (WhatsApp, Instagram, LinkedIn)",
  "Good communication & community-building skills",
  "Passionate about helping peers grow & discover careers",
  "Self-motivated, creative and goal-oriented",
  "Flexible commitment of 3–5 hours/week around classes",
];

export interface FAQItem {
  question: string;
  answer: string;
}

export interface FAQCategory {
  id: string;
  label: string;
  items: FAQItem[];
}

export const faqCategories: FAQCategory[] = [
  {
    id: "placement",
    label: "Placement",
    items: [
      {
        question: "Will being in the AADHYRA Student Ambassador Program help me in placements?",
        answer:
          "Yes! It highlights leadership, event management, communication skills, and verified AADHYRA INNOVATIONS certifications on your resume and LinkedIn profile — giving recruiters real proof of initiative.",
      },
      {
        question: "Do top-performing ambassadors get an internship at AADHYRA INNOVATIONS?",
        answer:
          "Yes! High-performing ambassadors receive priority consideration for sponsored internships, live industry projects, and full-time roles with competitive salary packages at AADHYRA and partner companies.",
      },
      {
        question: "Can I showcase my ambassador experience on LinkedIn and my resume?",
        answer:
          "Absolutely. You receive a verified Gold/Silver/Bronze certificate and digital badges, plus a personalized Letter of Recommendation (LoR) from AADHYRA mentors for top performers.",
      },
      {
        question: "Can this help me get a job faster?",
        answer:
          "Yes — combining campus leadership and real outreach results alongside technical skills makes you stand out clearly during campus placements and HR interviews. 85% of active top ambassadors receive full-time opportunities.",
      },
    ],
  },
  {
    id: "perks",
    label: "Perks & Incentives",
    items: [
      {
        question: "What rewards do I get as a Campus Ambassador?",
        answer:
          "You earn ₹200 – ₹2,000 per successful referral (top ambassadors earn ₹5,000 – ₹25,000/month), ₹5,000 extra monthly bonus for the Top 10, exclusive cashback, gadgets at milestones (10/25/50/100 referrals), Gold/Silver/Bronze certificates, free course access, goodies, and exclusive event invites.",
      },
      {
        question: "How does the Gold / Silver / Bronze certificate level work?",
        answer:
          "Your certificate tier is awarded based on overall performance across campus events, content creation, verified student referrals, and active community engagement throughout the program.",
      },
      {
        question: "Will I receive a Letter of Recommendation (LoR)?",
        answer:
          "Yes, top-performing ambassadors receive a personalized, mentor-signed Letter of Recommendation (LoR) from AADHYRA INNOVATIONS that strengthens job and higher-studies applications.",
      },
      {
        question: "Are there performance-based rewards or course perks?",
        answer:
          "Yes! High performers unlock free seats in select AADHYRA courses (AI/ML, Python, Digital Marketing, HR training), vouchers, course cashback, gadgets, and priority invites to hackathons and workshops.",
      },
    ],
  },
  {
    id: "mentorship",
    label: "Mentorship & Growth",
    items: [
      {
        question: "Will I get mentorship sessions from AADHYRA experts and industry leaders?",
        answer:
          "Yes! Ambassadors attend monthly masterclasses and skill-boosting mentorship sessions led by AADHYRA mentors and industry professionals covering trending tech, AI, marketing, and career topics.",
      },
      {
        question: "How does this program help improve leadership and communication skills?",
        answer:
          "You gain hands-on experience leading campus tech clubs, organizing hackathons, moderating student communities, pitching opportunities, and hosting interactive sessions.",
      },
      {
        question: "Will I learn event management and community-building skills?",
        answer:
          "Yes — you'll plan and run AADHYRA Campus Days, AI workshops, career webinars, seminars, and peer-learning circles directly inside your college.",
      },
      {
        question: "Are there tasks or challenges to boost my skills?",
        answer:
          "Every month brings exciting mini-challenges including content creation, event management, quizzes, and referral campaigns — all designed to fit comfortably around your college schedule.",
      },
    ],
  },
  {
    id: "general",
    label: "General",
    items: [
      {
        question: "Who can apply?",
        answer:
          "Any student currently enrolled in a college or university from any year (1st to final year) and any stream — both tech and non-tech students with leadership passion are welcome.",
      },
      {
        question: "What is the duration of the program?",
        answer:
          "The AADHYRA Student Ambassador Program tenure runs for 1 year with flexible, self-paced monthly activities that work smoothly alongside exams and semester breaks.",
      },
      {
        question: "How much time commitment is required?",
        answer:
          "Around 3–5 hours per week. Most tasks can be completed directly from your phone or laptop between classes.",
      },
      {
        question: "What is the selection process?",
        answer:
          "It's a simple 3-step journey: (1) Fill out the Google application form, (2) Shortlisting followed by a quick Zoom/Google Meet intro interview, and (3) Receive your official onboarding kit and start leading on campus.",
      },
      {
        question: "Can students from non-technical backgrounds apply?",
        answer:
          "Absolutely! Leadership, communication, creativity, marketing, and event management skills are valued equally alongside technical knowledge.",
      },
    ],
  },
];
