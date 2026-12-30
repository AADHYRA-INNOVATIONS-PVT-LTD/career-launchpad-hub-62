import { useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import Navbar from "@/components/layout/Navbar";
import Footer from "@/components/layout/Footer";
import { Button } from "@/components/ui/button";
import { Slider } from "@/components/ui/slider";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import {
  ArrowRight,
  Award,
  Briefcase,
  CheckCircle2,
  ChevronDown,
  Gift,
  Medal,
  Star,
  Trophy,
  Users,
} from "lucide-react";

import heroGirlImg from "@/assets/ambassador-hero-girl.jpg";
import overviewGirlImg from "@/assets/ambassador-overview-girl.jpg";
import bannerGirlImg from "@/assets/ambassador-banner-girl.jpg";
import workshopGirlImg from "@/assets/ambassador-workshop-girl.jpg";
import aboutTeamImg from "@/assets/about-team.jpg";
import aboutGraduationImg from "@/assets/about-graduation.jpg";
import homeStudentsImg from "@/assets/home-students-learning.jpg";
import aboutSuccessImg from "@/assets/about-success.jpg";
import homeHiringImg from "@/assets/home-hiring-partners.jpg";

import {
  AMBASSADOR_APPLY_URL,
  ambassadorStats,
  overviewBullets,
  perksBenefits,
  howItWorksSteps,
  rewardHighlights,
  earningTiers,
  ambassadorTestimonials,
  eligibilityCriteria,
  faqCategories,
} from "@/data/ambassadorData";
import { AMBASSADOR_LEADER_QUOTE } from "@/lib/ambassadorStore";

gsap.registerPlugin(ScrollTrigger);

const campusGalleryItems = [
  {
    src: workshopGirlImg,
    title: "AI & Tech Workshops Led by Ambassadors",
    subtitle: "Hands-on campus sessions sparking innovation across India",
    badge: "Flagship Event",
    className: "md:col-span-2 md:row-span-2 min-h-[290px] md:min-h-[420px]",
  },
  {
    src: overviewGirlImg,
    title: "Campus Leadership Circles",
    subtitle: "500+ colleges empowered by student leaders",
    badge: "500+ Colleges",
    className: "min-h-[200px]",
  },
  {
    src: homeStudentsImg,
    title: "Peer Learning Bootcamps",
    subtitle: "Interactive coding, AI & career readiness drives",
    badge: "1,000+ Learners",
    className: "min-h-[200px]",
  },
  {
    src: aboutGraduationImg,
    title: "Career Readiness & Certification Days",
    subtitle: "Gold, Silver & Bronze awards celebrated on stage",
    badge: "Verified Awards",
    className: "min-h-[200px]",
  },
  {
    src: aboutSuccessImg,
    title: "Placement Success Stories",
    subtitle: "From student ambassadors to full-time professionals",
    badge: "85% Offers",
    className: "min-h-[200px]",
  },
  {
    src: homeHiringImg,
    title: "Industry Connect & Hiring Drives",
    subtitle: "Direct mentorship from corporate & hiring partners",
    badge: "Partner Network",
    className: "md:col-span-2 min-h-[210px]",
  },
];

const formatINR = (amount: number) => `₹${amount.toLocaleString("en-IN")}`;

const GUVI_CTA_CLASS =
  "rounded-[10px] bg-gradient-to-b from-[#3B82F6] to-[#2563EB] hover:from-[#2563EB] hover:to-[#1D4ED8] text-white font-semibold border border-[#1D4ED8] shadow-[0_8px_20px_rgba(37,99,235,0.35)] hover:shadow-[0_10px_24px_rgba(37,99,235,0.45)] transition-all gap-2";

const ApplyLinkButton = ({
  children,
  className = "",
  size = "lg",
}: {
  children: React.ReactNode;
  className?: string;
  size?: "default" | "sm" | "lg" | "icon";
}) => (
  <Link to="/ambassador/onboarding" className="inline-flex">
    <Button size={size} className={`${GUVI_CTA_CLASS} ${className}`}>
      {children}
    </Button>
  </Link>
);

const StudentAmbassadorPage = () => {
  const pageRef = useRef<HTMLDivElement>(null);
  const progressBarRef = useRef<HTMLDivElement>(null);
  const statRefs = useRef<Array<HTMLDivElement | null>>([]);
  const [referrals, setReferrals] = useState<number>(12);
  const [activeFaqTab, setActiveFaqTab] = useState<string>(faqCategories[0].id);

  const activeTier = useMemo(() => {
    return (
      earningTiers.find(
        (t) => referrals >= t.minRef && referrals <= t.maxRef
      ) ?? earningTiers[earningTiers.length - 1]
    );
  }, [referrals]);

  const estimatedEarnings = useMemo(() => {
    const baseMin = referrals * 200;
    const baseMax = Math.min(referrals * 2000, 80000);
    const likely = referrals * activeTier.estimatePerRef;
    const bonus = referrals >= 20 ? 5000 : 0;
    return { baseMin, baseMax, likely, bonus };
  }, [referrals, activeTier]);

  const currentFaqCategory = useMemo(
    () =>
      faqCategories.find((cat) => cat.id === activeFaqTab) ?? faqCategories[0],
    [activeFaqTab]
  );

  // Subtle, editorial GSAP animations with StrictMode cleanup & reduced-motion support
  useEffect(() => {
    const prefersReduced =
      typeof window !== "undefined" &&
      window.matchMedia &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    if (prefersReduced || !pageRef.current) return;

    const ctx = gsap.context(() => {
      // Hairline scroll progress bar
      if (progressBarRef.current) {
        gsap.fromTo(
          progressBarRef.current,
          { scaleX: 0 },
          {
            scaleX: 1,
            ease: "none",
            transformOrigin: "left center",
            scrollTrigger: {
              trigger: pageRef.current,
              start: "top top",
              end: "bottom bottom",
              scrub: 0.25,
            },
          }
        );
      }

      // Hero clean entrance
      gsap.fromTo(
        ".hero-stagger",
        { y: 20, opacity: 0 },
        {
          y: 0,
          opacity: 1,
          duration: 0.7,
          stagger: 0.08,
          ease: "power3.out",
          clearProps: "transform",
        }
      );

      gsap.fromTo(
        ".hero-visual",
        { y: 20, opacity: 0 },
        {
          y: 0,
          opacity: 1,
          duration: 0.85,
          delay: 0.12,
          ease: "power3.out",
          clearProps: "transform",
        }
      );

      // Multi-layer floating ambient orbs + hero buoyancy
      gsap.to(".hero-orb-1", {
        y: -18,
        x: 12,
        duration: 5.2,
        repeat: -1,
        yoyo: true,
        ease: "sine.inOut",
      });
      gsap.to(".hero-orb-2", {
        y: 18,
        x: -12,
        duration: 6,
        repeat: -1,
        yoyo: true,
        ease: "sine.inOut",
        delay: 0.5,
      });
      gsap.to(".hero-orb-parallax", {
        y: -60,
        ease: "none",
        scrollTrigger: {
          trigger: ".hero-section",
          start: "top top",
          end: "bottom top",
          scrub: true,
        },
      });
      gsap.to(".hero-portrait-float", {
        y: -8,
        duration: 4.2,
        repeat: -1,
        yoyo: true,
        ease: "sine.inOut",
      });

      // Pronounced counter-phase floating on hero micro-cards
      gsap.to(".hero-float-1", {
        y: -12,
        rotation: -1.8,
        duration: 2.9,
        repeat: -1,
        yoyo: true,
        ease: "sine.inOut",
      });
      gsap.to(".hero-float-2", {
        y: 11,
        rotation: 1.8,
        duration: 3.3,
        repeat: -1,
        yoyo: true,
        ease: "sine.inOut",
        delay: 0.35,
      });
      gsap.to(".hero-float-3", {
        y: -10,
        rotation: 1.4,
        duration: 3.1,
        repeat: -1,
        yoyo: true,
        ease: "sine.inOut",
        delay: 0.7,
      });

      // Ambient scroll-down cue (traveling dot + pulsing chevron)
      gsap.fromTo(
        ".scroll-dot",
        { y: 0, opacity: 1 },
        {
          y: 12,
          opacity: 0.15,
          duration: 1.25,
          repeat: -1,
          ease: "power2.inOut",
        }
      );
      gsap.to(".scroll-chevron", {
        y: 4,
        opacity: 0.45,
        duration: 1,
        repeat: -1,
        yoyo: true,
        ease: "sine.inOut",
      });

      // Continuous subtle ambient floats across the page
      gsap.to(".overview-float-badge", {
        y: -7,
        duration: 3.2,
        repeat: -1,
        yoyo: true,
        ease: "sine.inOut",
      });
      gsap.to(".perk-icon", {
        y: -4,
        duration: 2.6,
        stagger: { each: 0.25, repeat: -1, yoyo: true },
        ease: "sine.inOut",
      });
      gsap.to(".bento-cert-float", {
        y: -5,
        duration: 3.4,
        repeat: -1,
        yoyo: true,
        ease: "sine.inOut",
      });
      gsap.to(".journey-step-badge", {
        y: -4,
        duration: 2.8,
        stagger: { each: 0.3, repeat: -1, yoyo: true },
        ease: "sine.inOut",
      });
      gsap.to(".promo-girl-float", {
        y: -6,
        duration: 3.8,
        repeat: -1,
        yoyo: true,
        ease: "sine.inOut",
      });

      // Alternating Float Up ↔ Bold Join from Left & Right scroll choreography
      // (scrub: 0.8 for silky inertial response scrolling down AND scrolling back up)

      // 1. Stats Bar — Pronounced Float Up + Live Counter Roll-Up
      gsap.fromTo(
        ".stats-bar-card",
        { y: 80, scale: 0.93, opacity: 0 },
        {
          y: 0,
          scale: 1,
          opacity: 1,
          ease: "power2.out",
          scrollTrigger: {
            trigger: ".stats-bar",
            start: "top 95%",
            end: "top 60%",
            scrub: 0.8,
          },
        }
      );

      const counterConfigs = [
        { target: 2000, format: (v: number) => `${Math.round(v).toLocaleString("en-IN")}+` },
        { target: 50, format: (v: number) => `₹${Math.round(v)}L+` },
        { target: 500, format: (v: number) => `${Math.round(v)}+` },
        { target: 85, format: (v: number) => `${Math.round(v)}%` },
      ];
      counterConfigs.forEach((cfg, i) => {
        const el = statRefs.current[i];
        if (!el) return;
        const counter = { val: 0 };
        gsap.to(counter, {
          val: cfg.target,
          duration: 1.4,
          ease: "power2.out",
          onUpdate: () => {
            el.textContent = cfg.format(counter.val);
          },
          scrollTrigger: {
            trigger: ".stats-bar",
            start: "top 88%",
            once: true,
          },
        });
      });

      // 2. Program Overview — Bold Join from Left & Right
      gsap.fromTo(
        ".overview-left",
        { x: -140, rotate: -2, opacity: 0 },
        {
          x: 0,
          rotate: 0,
          opacity: 1,
          ease: "power2.out",
          scrollTrigger: {
            trigger: "#program-overview",
            start: "top 92%",
            end: "top 48%",
            scrub: 0.8,
          },
        }
      );
      gsap.fromTo(
        ".overview-right",
        { x: 140, rotate: 2, opacity: 0 },
        {
          x: 0,
          rotate: 0,
          opacity: 1,
          ease: "power2.out",
          scrollTrigger: {
            trigger: "#program-overview",
            start: "top 92%",
            end: "top 48%",
            scrub: 0.8,
          },
        }
      );

      // 3. Perks & Benefits — Buoyant 3D Wave Float Up
      gsap.fromTo(
        ".perk-card",
        { y: 90, scale: 0.92, rotateX: 10, opacity: 0, transformPerspective: 1000 },
        {
          y: 0,
          scale: 1,
          rotateX: 0,
          opacity: 1,
          stagger: 0.1,
          ease: "power2.out",
          scrollTrigger: {
            trigger: ".perks-grid",
            start: "top 92%",
            end: "top 46%",
            scrub: 0.8,
          },
        }
      );

      // 4. Why Join Bento Grid — Bold Left & Right Split Join + Animated Growth Bars
      gsap.fromTo(
        ".bento-left",
        { x: -130, y: 24, opacity: 0 },
        {
          x: 0,
          y: 0,
          opacity: 1,
          stagger: 0.1,
          ease: "power2.out",
          scrollTrigger: {
            trigger: ".bento-grid",
            start: "top 92%",
            end: "top 46%",
            scrub: 0.8,
          },
        }
      );
      gsap.fromTo(
        ".bento-right",
        { x: 130, y: 24, opacity: 0 },
        {
          x: 0,
          y: 0,
          opacity: 1,
          stagger: 0.1,
          ease: "power2.out",
          scrollTrigger: {
            trigger: ".bento-grid",
            start: "top 92%",
            end: "top 46%",
            scrub: 0.8,
          },
        }
      );
      gsap.fromTo(
        ".bento-growth-bar",
        { scaleY: 0, transformOrigin: "bottom center" },
        {
          scaleY: 1,
          stagger: 0.12,
          ease: "power2.out",
          scrollTrigger: {
            trigger: ".bento-grid",
            start: "top 88%",
            end: "top 46%",
            scrub: 0.8,
          },
        }
      );

      // 5. How It Works — Wave Float Up + Scrubbed Indigo Line
      gsap.fromTo(
        ".journey-step",
        { y: 85, scale: 0.93, opacity: 0 },
        {
          y: 0,
          scale: 1,
          opacity: 1,
          stagger: 0.12,
          ease: "power2.out",
          scrollTrigger: {
            trigger: ".journey-grid",
            start: "top 92%",
            end: "top 48%",
            scrub: 0.8,
          },
        }
      );
      gsap.fromTo(
        ".journey-line-fill",
        { scaleX: 0 },
        {
          scaleX: 1,
          ease: "none",
          transformOrigin: "left center",
          scrollTrigger: {
            trigger: ".journey-grid",
            start: "top 84%",
            end: "bottom 56%",
            scrub: 0.4,
          },
        }
      );

      // 6. Rewards & Earning Potential — Dramatic Left & Right Join
      gsap.fromTo(
        ".reward-item-left",
        { x: -120, opacity: 0 },
        {
          x: 0,
          opacity: 1,
          stagger: 0.1,
          ease: "power2.out",
          scrollTrigger: {
            trigger: "#rewards",
            start: "top 92%",
            end: "top 46%",
            scrub: 0.8,
          },
        }
      );
      gsap.fromTo(
        ".rewards-right",
        { x: 140, scale: 0.95, opacity: 0 },
        {
          x: 0,
          scale: 1,
          opacity: 1,
          ease: "power2.out",
          scrollTrigger: {
            trigger: "#rewards",
            start: "top 92%",
            end: "top 46%",
            scrub: 0.8,
          },
        }
      );

      // 7. Campus Innovation Gallery — Buoyant Float Up + Inner Parallax Images
      gsap.fromTo(
        ".gallery-tile",
        { y: 82, scale: 0.91, opacity: 0 },
        {
          y: 0,
          scale: 1,
          opacity: 1,
          stagger: 0.08,
          ease: "power2.out",
          scrollTrigger: {
            trigger: ".gallery-grid",
            start: "top 92%",
            end: "top 48%",
            scrub: 0.8,
          },
        }
      );
      gsap.fromTo(
        ".gallery-parallax-img",
        { yPercent: -6, scale: 1.12 },
        {
          yPercent: 6,
          scale: 1.12,
          ease: "none",
          scrollTrigger: {
            trigger: ".gallery-grid",
            start: "top bottom",
            end: "bottom top",
            scrub: true,
          },
        }
      );

      // 8. Testimonials — 3-Way Convergence (Left + Float Center + Right)
      gsap.fromTo(
        ".testimonial-left",
        { x: -130, rotate: -2, opacity: 0 },
        {
          x: 0,
          rotate: 0,
          opacity: 1,
          ease: "power2.out",
          scrollTrigger: {
            trigger: ".testimonials-grid",
            start: "top 92%",
            end: "top 50%",
            scrub: 0.8,
          },
        }
      );
      gsap.fromTo(
        ".testimonial-center",
        { y: 90, scale: 0.93, opacity: 0 },
        {
          y: 0,
          scale: 1,
          opacity: 1,
          ease: "power2.out",
          scrollTrigger: {
            trigger: ".testimonials-grid",
            start: "top 92%",
            end: "top 50%",
            scrub: 0.8,
          },
        }
      );
      gsap.fromTo(
        ".testimonial-right",
        { x: 130, rotate: 2, opacity: 0 },
        {
          x: 0,
          rotate: 0,
          opacity: 1,
          ease: "power2.out",
          scrollTrigger: {
            trigger: ".testimonials-grid",
            start: "top 92%",
            end: "top 50%",
            scrub: 0.8,
          },
        }
      );

      // 9. Eligibility — Zipper Left & Right Join
      gsap.fromTo(
        ".eligibility-left",
        { x: -110, opacity: 0 },
        {
          x: 0,
          opacity: 1,
          stagger: 0.08,
          ease: "power2.out",
          scrollTrigger: {
            trigger: ".eligibility-grid",
            start: "top 92%",
            end: "top 52%",
            scrub: 0.8,
          },
        }
      );
      gsap.fromTo(
        ".eligibility-right",
        { x: 110, opacity: 0 },
        {
          x: 0,
          opacity: 1,
          stagger: 0.08,
          ease: "power2.out",
          scrollTrigger: {
            trigger: ".eligibility-grid",
            start: "top 92%",
            end: "top 52%",
            scrub: 0.8,
          },
        }
      );

      // 10. Promo Banner — Float Up + Inner Split Left/Right Join
      gsap.fromTo(
        ".promo-banner-box",
        { y: 85, scale: 0.94, opacity: 0 },
        {
          y: 0,
          scale: 1,
          opacity: 1,
          ease: "power2.out",
          scrollTrigger: {
            trigger: ".promo-section",
            start: "top 92%",
            end: "top 52%",
            scrub: 0.8,
          },
        }
      );
      gsap.fromTo(
        ".promo-left",
        { x: -90, opacity: 0 },
        {
          x: 0,
          opacity: 1,
          ease: "power2.out",
          scrollTrigger: {
            trigger: ".promo-section",
            start: "top 92%",
            end: "top 52%",
            scrub: 0.8,
          },
        }
      );
      gsap.fromTo(
        ".promo-right",
        { x: 90, opacity: 0 },
        {
          x: 0,
          opacity: 1,
          ease: "power2.out",
          scrollTrigger: {
            trigger: ".promo-section",
            start: "top 92%",
            end: "top 52%",
            scrub: 0.8,
          },
        }
      );

      // 11. FAQ & Closing CTA (bottom-safe play/reverse triggers)
      gsap.fromTo(
        ".faq-float",
        { y: 56, opacity: 0 },
        {
          y: 0,
          opacity: 1,
          duration: 0.7,
          ease: "power3.out",
          scrollTrigger: {
            trigger: ".faq-section",
            start: "top 90%",
            toggleActions: "play none none reverse",
          },
        }
      );
      gsap.fromTo(
        ".closing-float",
        { y: 52, scale: 0.97, opacity: 0 },
        {
          y: 0,
          scale: 1,
          opacity: 1,
          duration: 0.7,
          ease: "power3.out",
          scrollTrigger: {
            trigger: ".closing-section",
            start: "top 92%",
            toggleActions: "play none none reverse",
          },
        }
      );
    }, pageRef);

    return () => ctx.revert();
  }, []);

  const handleScrollExplore = () => {
    const el = document.getElementById("program-overview");
    if (el) {
      el.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  };

  return (
    <div ref={pageRef} className="min-h-screen bg-white relative overflow-x-clip">
      <Navbar />

      {/* Minimal Scroll Progress Indicator */}
      <div className="fixed top-16 left-0 right-0 h-[3px] z-40 bg-slate-100/80 pointer-events-none">
        <div
          ref={progressBarRef}
          className="h-full w-full bg-gradient-to-r from-indigo-600 to-blue-500 origin-left scale-x-0"
        />
      </div>

      <main>
        {/* ── 1. HERO SECTION (GUVI-Inspired Executive Circular Portrait Layout) ── */}
        <section className="hero-section relative pt-14 pb-16 lg:pt-20 lg:pb-20 bg-gradient-to-b from-[#F6F3FF] via-[#F3EEFF] to-[#EAE0FF] overflow-hidden">
          <div className="container relative z-10">
            <div className="grid lg:grid-cols-12 gap-12 lg:gap-8 items-center">
              {/* Left Copy */}
              <div className="lg:col-span-6 text-center lg:text-left">
                <div className="hero-stagger mb-6">
                  <span className="inline-flex items-center gap-2.5 pl-1.5 pr-4 py-1.5 rounded-full bg-[#EAE2FF]/90 border border-[#DDD2FE] text-sm font-medium text-[#372B6B]">
                    <span className="h-6 w-6 rounded-full bg-[#6C47FF] text-white flex items-center justify-center shrink-0">
                      <CheckCircle2 className="h-3.5 w-3.5" />
                    </span>
                    AADHYRA – Campus to Career
                  </span>
                </div>

                <h1 className="hero-stagger font-heading text-4xl sm:text-5xl lg:text-[3.35rem] font-extrabold text-[#1F2437] leading-[1.12] tracking-tight mb-5">
                  AADHYRA Student Ambassador Program
                </h1>

                <p className="hero-stagger text-base sm:text-[17px] text-[#4B5563] max-w-[500px] mx-auto lg:mx-0 mb-4 leading-relaxed">
                  Build real-world skills, grow your influence &amp; lead initiatives that matter. Every step earns you recognition, monthly rewards &amp; priority access to internships.
                </p>

                <blockquote className="hero-stagger text-xs sm:text-sm italic font-medium text-[#372B6B] border-l-2 border-[#2563EB] pl-3 max-w-[500px] mx-auto lg:mx-0 mb-8 text-left">
                  “{AMBASSADOR_LEADER_QUOTE}”
                </blockquote>

                <div className="hero-stagger flex flex-wrap gap-3 justify-center lg:justify-start items-center">
                  <ApplyLinkButton size="lg" className="h-12 px-7 text-[15px]">
                    Apply Now <ArrowRight className="h-4 w-4" />
                  </ApplyLinkButton>

                  <Link
                    to="/ambassador/dashboard"
                    className="inline-flex items-center h-12 px-5 rounded-[10px] border border-[#C7D2FE] bg-white/80 hover:bg-white text-sm font-semibold text-[#1E3A8A] transition-colors shadow-sm"
                  >
                    Ambassador Portal
                  </Link>

                  <a
                    href="#rewards"
                    className="inline-flex items-center h-12 px-3 text-sm font-semibold text-[#372B6B] hover:text-[#2563EB] transition-colors"
                  >
                    Explore Rewards
                  </a>
                </div>
              </div>

              {/* Right Circular Portrait + Purple Semicircle + 3 Floating White Shadow Boxes */}
              <div className="hero-visual lg:col-span-6 relative flex justify-center py-6">
                {/* Soft faded square grid strictly behind the portrait stage */}
                <div
                  className="pointer-events-none absolute inset-0 m-auto max-w-[460px] max-h-[380px] opacity-60 [mask-image:radial-gradient(circle,black_45%,transparent_75%)]"
                  style={{
                    backgroundImage:
                      "linear-gradient(rgba(108,71,255,0.10) 1px, transparent 1px), linear-gradient(90deg, rgba(108,71,255,0.10) 1px, transparent 1px)",
                    backgroundSize: "34px 34px",
                  }}
                />

                {/* Ambient subtle orbs */}
                <div className="hero-orb-1 hero-orb-parallax pointer-events-none absolute -top-4 -right-2 h-36 w-36 rounded-full bg-[#9E7CF6]/20 blur-2xl" />
                <div className="hero-orb-2 hero-orb-parallax pointer-events-none absolute -bottom-4 -left-2 h-32 w-32 rounded-full bg-[#3B82F6]/15 blur-2xl" />

                <div className="hero-portrait-float relative w-[290px] h-[290px] sm:w-[348px] sm:h-[348px] flex items-center justify-center">
                  {/* Signature purple semicircle bowl behind lower half */}
                  <div className="absolute -bottom-3 -inset-x-3 h-[54%] rounded-b-full bg-gradient-to-b from-[#9E7CF6] to-[#8B5CF6] shadow-[0_20px_40px_rgba(108,71,255,0.22)] z-0" />

                  {/* Circular Female Student Image */}
                  <div className="relative z-10 w-[262px] h-[262px] sm:w-[312px] sm:h-[312px] rounded-full overflow-hidden ring-4 ring-white/95 shadow-[0_18px_45px_rgba(108,71,255,0.18)] bg-white">
                    <img
                      src={heroGirlImg}
                      alt="Smiling Indian female student representing the AADHYRA Student Ambassador Program"
                      className="w-full h-full object-cover object-top"
                    />
                  </div>

                  {/* Floating Soft-Shadow Square Card 1 — Left */}
                  <div className="hero-float-1 z-20 absolute -left-4 sm:-left-12 top-12 bg-white rounded-2xl p-3.5 w-[108px] sm:w-[118px] shadow-[0_16px_36px_rgba(108,71,255,0.16)] border border-white text-left">
                    <Star className="h-5 w-5 text-[#22C55E] fill-[#22C55E]/20" />
                    <p className="text-[11px] sm:text-xs font-semibold text-[#1F2437] leading-snug mt-2">
                      Campus
                      <br />
                      Leadership
                    </p>
                  </div>

                  {/* Floating Soft-Shadow Square Card 2 — Top Right */}
                  <div className="hero-float-2 z-20 absolute -right-4 sm:-right-12 top-2 bg-white rounded-2xl p-3.5 w-[108px] sm:w-[118px] shadow-[0_16px_36px_rgba(108,71,255,0.16)] border border-white text-left">
                    <Users className="h-5 w-5 text-[#22C55E] fill-[#22C55E]/20" />
                    <p className="text-[11px] sm:text-xs font-semibold text-[#1F2437] leading-snug mt-2">
                      Expert
                      <br />
                      Connections
                    </p>
                  </div>

                  {/* Floating Soft-Shadow Square Card 3 — Bottom Right */}
                  <div className="hero-float-3 z-20 absolute -right-3 sm:-right-10 bottom-2 bg-white rounded-2xl p-3.5 w-[108px] sm:w-[118px] shadow-[0_16px_36px_rgba(108,71,255,0.16)] border border-white text-left">
                    <Briefcase className="h-5 w-5 text-[#22C55E] fill-[#22C55E]/20" />
                    <p className="text-[11px] sm:text-xs font-semibold text-[#1F2437] leading-snug mt-2">
                      Internship
                      <br />
                      Access
                    </p>
                  </div>
                </div>
              </div>
            </div>

            {/* Minimal Scroll-Down Cue */}
            <div className="mt-10 lg:mt-12 flex justify-center">
              <button
                type="button"
                onClick={handleScrollExplore}
                className="group inline-flex flex-col items-center gap-2 text-[#5B4D8A] hover:text-[#6C47FF] transition-colors focus:outline-none"
                aria-label="Scroll down to explore the program"
              >
                <span className="text-[11px] font-medium uppercase tracking-[0.18em]">
                  Scroll to explore
                </span>
                <div className="relative h-10 w-6 rounded-full border border-[#A78BFA] bg-white/50 group-hover:border-[#6C47FF] flex justify-center pt-2 transition-colors">
                  <span className="scroll-dot h-2 w-2 rounded-full bg-[#6C47FF]" />
                </div>
                <ChevronDown className="scroll-chevron h-4 w-4 -mt-1" />
              </button>
            </div>
          </div>
        </section>

        {/* ── 2. CLEAN STATS BAR ── */}
        <section className="stats-bar pb-10 bg-white overflow-x-clip">
          <div className="container">
            <div className="stats-bar-card max-w-5xl mx-auto bg-white rounded-2xl border border-slate-200/80 shadow-sm grid grid-cols-2 lg:grid-cols-4 divide-y lg:divide-y-0 lg:divide-x divide-slate-200/70">
              {ambassadorStats.map((stat, idx) => {
                const Icon = stat.icon;
                return (
                  <div
                    key={stat.label}
                    className="stat-item px-6 py-6 flex flex-col items-center text-center"
                  >
                    <Icon className="h-5 w-5 text-indigo-600 mb-2" />
                    <div
                      ref={(el) => {
                        statRefs.current[idx] = el;
                      }}
                      className="font-heading text-2xl sm:text-3xl font-bold text-slate-900 tracking-tight"
                    >
                      {stat.value}
                    </div>
                    <div className="text-xs sm:text-sm text-slate-500 mt-0.5">
                      {stat.label}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        {/* ── 3. PROGRAM OVERVIEW (2-Column Split) ── */}
        <section id="program-overview" className="py-20 lg:py-24 bg-white overflow-x-clip">
          <div className="container">
            <div className="grid lg:grid-cols-12 gap-12 lg:gap-16 items-center">
              <div className="overview-left lg:col-span-6 relative">
                <div className="rounded-3xl overflow-hidden shadow-lg shadow-slate-200/70 border border-slate-200/60 aspect-[4/3]">
                  <img
                    src={overviewGirlImg}
                    alt="Indian female university student holding books and laptop on campus"
                    className="w-full h-full object-cover"
                  />
                </div>
                <div className="overview-float-badge sm:absolute sm:-bottom-5 sm:right-6 mt-4 sm:mt-0 inline-flex items-center gap-3 bg-white rounded-xl border border-emerald-200 px-4 py-3 shadow-md">
                  <div className="h-9 w-9 rounded-lg bg-emerald-50 text-emerald-600 flex items-center justify-center shrink-0">
                    <Medal className="h-5 w-5" />
                  </div>
                  <div>
                    <p className="text-sm font-semibold text-slate-900">
                      Lead today, be remembered tomorrow
                    </p>
                    <p className="text-xs text-slate-500">
                      AADHYRA – Campus to Career
                    </p>
                  </div>
                </div>
              </div>

              <div className="overview-right lg:col-span-6">
                <p className="text-xs font-semibold uppercase tracking-[0.16em] text-indigo-600 mb-3">
                  Program Overview
                </p>
                <h2 className="font-heading text-3xl sm:text-4xl font-bold text-slate-900 tracking-tight mb-4 leading-tight">
                  What is the AADHYRA Student Ambassador Program?
                </h2>
                <p className="text-slate-600 text-base leading-relaxed mb-7">
                  The AADHYRA Student Ambassador Program empowers ambitious students to lead innovation and career readiness on campus. You'll organize workshops, connect peers to internships and courses, grow your professional network, and earn consistent monthly rewards.
                </p>

                <ul className="space-y-3.5 mb-8">
                  {overviewBullets.map((item, idx) => (
                    <li key={idx} className="flex items-start gap-3">
                      <CheckCircle2 className="h-5 w-5 text-emerald-600 shrink-0 mt-0.5" />
                      <span className="text-sm sm:text-base text-slate-700 leading-relaxed">
                        {item}
                      </span>
                    </li>
                  ))}
                </ul>

                <ApplyLinkButton size="lg" className="h-12 px-7 text-[15px]">
                  Apply Now <ArrowRight className="h-4 w-4" />
                </ApplyLinkButton>
              </div>
            </div>
          </div>
        </section>

        {/* ── 4. PERKS & BENEFITS ── */}
        <section className="py-20 lg:py-24 bg-[#F8F7FC]">
          <div className="container">
            <div className="text-center max-w-2xl mx-auto mb-14">
              <p className="text-xs font-semibold uppercase tracking-[0.16em] text-indigo-600 mb-3">
                Perks & Benefits
              </p>
              <h2 className="font-heading text-3xl sm:text-4xl font-bold text-slate-900 tracking-tight mb-3">
                Perks & Benefits of Being an Ambassador
              </h2>
              <p className="text-slate-600 text-base">
                More than experience — gain credibility, monthly earnings, mentorship, and a meaningful head start on your career.
              </p>
            </div>

            <div className="perks-grid grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
              {perksBenefits.map((perk) => {
                const Icon = perk.icon;
                return (
                  <div
                    key={perk.title}
                    className="perk-card bg-white rounded-2xl border border-slate-200/80 p-7 hover:border-indigo-200 hover:shadow-lg hover:shadow-slate-200/60 transition-all duration-300"
                  >
                    <div className="perk-icon h-11 w-11 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center mb-5">
                      <Icon className="h-5 w-5" />
                    </div>
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 mb-1.5">
                      {perk.eyebrow}
                    </p>
                    <h3 className="font-heading text-lg font-bold text-slate-900 mb-2">
                      {perk.title}
                    </h3>
                    <p className="text-sm text-slate-600 leading-relaxed">
                      {perk.description}
                    </p>
                  </div>
                );
              })}
            </div>

            <div className="mt-12 text-center">
              <ApplyLinkButton size="lg" className="h-12 px-8 text-[15px]">
                Get Started Today <ArrowRight className="h-4 w-4" />
              </ApplyLinkButton>
            </div>
          </div>
        </section>

        {/* ── 5. WHY JOIN (Clean 2-Tone Bento Grid) ── */}
        <section className="py-20 lg:py-24 bg-white overflow-x-clip">
          <div className="container">
            <div className="text-center max-w-2xl mx-auto mb-14">
              <p className="text-xs font-semibold uppercase tracking-[0.16em] text-indigo-600 mb-3">
                Why Join Us
              </p>
              <h2 className="font-heading text-3xl sm:text-4xl font-bold text-slate-900 tracking-tight mb-3">
                Why Join the AADHYRA Student Ambassador Program?
              </h2>
              <p className="text-slate-600 text-base">
                Step into a role that builds practical skills, verified recognition, and lasting career advantages.
              </p>
            </div>

            <div className="bento-grid grid md:grid-cols-4 gap-5">
              {/* Wide Card — Learning Access (Soft Mint) */}
              <div className="bento-left md:col-span-2 rounded-2xl p-7 bg-[#F3FAF7] border border-emerald-100 flex flex-col justify-between">
                <div className="max-w-md">
                  <p className="text-xs font-semibold uppercase tracking-wider text-emerald-700 mb-2">
                    Learning Access
                  </p>
                  <h3 className="font-heading text-2xl font-bold text-slate-900 mb-2">
                    Free & Discounted Industry Courses
                  </h3>
                  <p className="text-sm text-slate-600 leading-relaxed">
                    Unlock free seats and exclusive discounts on AI/ML, Python, Digital Marketing, and HR certifications designed to elevate your profile.
                  </p>
                </div>
                <div className="bento-cert-float mt-6 bg-white rounded-xl border border-emerald-100 p-4 shadow-sm flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <div className="h-10 w-10 rounded-lg bg-indigo-50 text-indigo-600 flex items-center justify-center">
                      <Trophy className="h-5 w-5" />
                    </div>
                    <div>
                      <p className="text-sm font-semibold text-slate-900">Verified Certificate</p>
                      <p className="text-xs text-slate-500">Bronze · Silver · Gold + LoR</p>
                    </div>
                  </div>
                  <Award className="h-5 w-5 text-emerald-600 shrink-0" />
                </div>
              </div>

              {/* Guidance that Counts (Soft Lavender) */}
              <div className="bento-right rounded-2xl p-5 bg-[#F5F3FF] border border-indigo-100 flex flex-col justify-between">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wider text-indigo-600">
                    Mentorship
                  </p>
                  <h3 className="font-heading text-lg font-bold text-slate-900 mt-1 mb-3">
                    Guidance that Counts
                  </h3>
                </div>
                <div className="rounded-xl overflow-hidden h-36 border border-white shadow-sm">
                  <img
                    src={aboutTeamImg}
                    alt="AADHYRA mentors guiding students"
                    className="w-full h-full object-cover"
                  />
                </div>
              </div>

              {/* Career Advantage (Soft Mint) */}
              <div className="bento-right rounded-2xl p-5 bg-[#F3FAF7] border border-emerald-100 flex flex-col justify-between">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wider text-emerald-700">
                    Growth
                  </p>
                  <h3 className="font-heading text-lg font-bold text-slate-900 mt-1">
                    Career Advantage
                  </h3>
                </div>
                <div className="mt-4 flex items-end gap-3 h-32 px-2">
                  {[
                    { h: "h-12", c: "bg-indigo-200", l: "Campus" },
                    { h: "h-20", c: "bg-indigo-400", l: "Intern" },
                    { h: "h-28", c: "bg-emerald-500", l: "Offer" },
                  ].map((bar) => (
                    <div key={bar.l} className="flex-1 flex flex-col items-center gap-1.5">
                      <div className={`bento-growth-bar w-full ${bar.h} rounded-t-lg ${bar.c}`} />
                      <span className="text-[11px] font-medium text-slate-600">{bar.l}</span>
                    </div>
                  ))}
                </div>
              </div>

              {/* Ambassador Rewards (Soft Lavender) */}
              <div className="bento-left rounded-2xl p-5 bg-[#F5F3FF] border border-indigo-100 flex flex-col justify-between">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wider text-indigo-600">
                    Payouts
                  </p>
                  <h3 className="font-heading text-lg font-bold text-slate-900 mt-1">
                    Ambassador Rewards
                  </h3>
                </div>
                <div className="mt-4 flex flex-col items-center text-center py-5 rounded-xl bg-white border border-indigo-100/70">
                  <div className="h-11 w-11 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center mb-2.5">
                    <Gift className="h-5 w-5" />
                  </div>
                  <p className="font-heading text-xl font-bold text-slate-900">₹25,000+/mo</p>
                  <p className="text-xs text-slate-500 mt-0.5">Top Ambassador Earnings</p>
                </div>
              </div>

              {/* Wide Card — Active Student Network (Soft Lavender) */}
              <div className="bento-left md:col-span-2 rounded-2xl p-7 bg-[#F5F3FF] border border-indigo-100 flex flex-col justify-between">
                <div className="max-w-md">
                  <p className="text-xs font-semibold uppercase tracking-wider text-indigo-600 mb-2">
                    Active Student Network
                  </p>
                  <h3 className="font-heading text-2xl font-bold text-slate-900 mb-2">
                    Connect With 2,000+ Student Leaders
                  </h3>
                  <p className="text-sm text-slate-600 leading-relaxed">
                    Join a thriving community across 500+ campuses. Exchange ideas, collaborate on events, and grow together with ambitious peers.
                  </p>
                </div>
                <div className="mt-6 flex flex-wrap items-center justify-between gap-4 bg-white rounded-xl border border-indigo-100/80 p-4 shadow-sm">
                  <div className="flex -space-x-2.5">
                    {["PS", "AR", "NK", "SD", "DM"].map((initials, idx) => (
                      <div
                        key={initials}
                        className={`h-9 w-9 rounded-full text-xs font-semibold flex items-center justify-center ring-2 ring-white ${
                          idx % 2 === 0
                            ? "bg-indigo-600 text-white"
                            : "bg-emerald-600 text-white"
                        }`}
                      >
                        {initials}
                      </div>
                    ))}
                    <div className="h-9 px-3 rounded-full bg-slate-900 text-white text-xs font-semibold flex items-center justify-center ring-2 ring-white">
                      +2K
                    </div>
                  </div>
                  <span className="text-xs font-medium text-slate-600">
                    500+ colleges active nationwide
                  </span>
                </div>
              </div>

              {/* Pathway to Internships (Soft Mint) */}
              <div className="bento-right rounded-2xl p-5 bg-[#F3FAF7] border border-emerald-100 flex flex-col justify-between">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wider text-emerald-700">
                    Careers
                  </p>
                  <h3 className="font-heading text-lg font-bold text-slate-900 mt-1 mb-3">
                    Pathway to Internships
                  </h3>
                </div>
                <div className="rounded-xl overflow-hidden h-36 border border-white shadow-sm">
                  <img
                    src={bannerGirlImg}
                    alt="Female student ambassador preparing for internship opportunities"
                    className="w-full h-full object-cover object-top"
                  />
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* ── 6. HOW IT WORKS ── */}
        <section className="py-20 lg:py-24 bg-[#F8FAFC] border-y border-slate-100">
          <div className="container">
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-14">
              <div className="max-w-xl">
                <p className="text-xs font-semibold uppercase tracking-[0.16em] text-indigo-600 mb-3">
                  Program Journey
                </p>
                <h2 className="font-heading text-3xl sm:text-4xl font-bold text-slate-900 tracking-tight mb-2">
                  How It Works
                </h2>
                <p className="text-slate-600">
                  Join, promote, lead, and earn — a clear 4-step path to growth.
                </p>
              </div>
              <ApplyLinkButton size="lg" className="h-11 px-7 text-[15px] shrink-0">
                Apply Now <ArrowRight className="h-4 w-4" />
              </ApplyLinkButton>
            </div>

            <div className="journey-grid relative grid sm:grid-cols-2 lg:grid-cols-4 gap-6">
              {/* Subtle scroll-scrubbed indigo connector line */}
              <div className="hidden lg:block absolute top-11 left-[10%] right-[10%] h-[2px] bg-slate-200 overflow-hidden z-0">
                <div className="journey-line-fill h-full w-full bg-indigo-600 origin-left scale-x-0" />
              </div>

              {howItWorksSteps.map((step) => {
                const Icon = step.icon;
                return (
                  <div
                    key={step.step}
                    className="journey-step relative z-10 bg-white rounded-2xl border border-slate-200/80 p-6 shadow-sm hover:shadow-md hover:border-indigo-200 transition-all flex flex-col"
                  >
                    <div className="flex items-center justify-between mb-5">
                      <span className="journey-step-badge h-9 px-3.5 rounded-full bg-slate-900 text-white text-xs font-semibold flex items-center justify-center">
                        {step.step}
                      </span>
                      <div className="h-10 w-10 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center">
                        <Icon className="h-5 w-5" />
                      </div>
                    </div>
                    <h3 className="font-heading text-base sm:text-lg font-bold text-slate-900 mb-2">
                      {step.title}
                    </h3>
                    <p className="text-sm text-slate-600 leading-relaxed flex-1">
                      {step.description}
                    </p>
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        {/* ── 7. REWARDS & INTERACTIVE EARNING POTENTIAL ── */}
        <section id="rewards" className="py-20 lg:py-24 bg-white overflow-x-clip">
          <div className="container">
            <div className="text-center max-w-2xl mx-auto mb-14">
              <p className="text-xs font-semibold uppercase tracking-[0.16em] text-indigo-600 mb-3">
                Rewards & Earning Potential
              </p>
              <h2 className="font-heading text-3xl sm:text-4xl font-bold text-slate-900 tracking-tight mb-3">
                How Much Can You Earn?
              </h2>
              <p className="text-slate-600">
                Earn monthly payouts via UPI or bank transfer along with milestone bonuses, gadgets, free courses, and verified certificates.
              </p>
            </div>

            <div className="grid lg:grid-cols-12 gap-8 items-start">
              {/* Left — 4 Clean Reward Highlight Cards */}
              <div className="lg:col-span-6 space-y-4">
                {rewardHighlights.map((item) => {
                  const Icon = item.icon;
                  return (
                    <div
                      key={item.title}
                      className="reward-item-left flex items-start gap-4 bg-white rounded-2xl border border-slate-200/80 p-5 hover:border-indigo-200 hover:shadow-md transition-all"
                    >
                      <div className="h-11 w-11 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center shrink-0">
                        <Icon className="h-5 w-5" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex flex-wrap items-center justify-between gap-2 mb-1">
                          <h3 className="font-heading text-base font-bold text-slate-900">
                            {item.title}
                          </h3>
                          <span className="text-xs font-semibold px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200/70">
                            {item.valueBadge}
                          </span>
                        </div>
                        <p className="text-sm text-slate-600 leading-relaxed">
                          {item.description}
                        </p>
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Right — Executive Earning Calculator & 4 Tiers */}
              <div className="rewards-right lg:col-span-6 bg-white rounded-2xl border border-slate-200/90 shadow-lg shadow-slate-200/60 overflow-hidden">
                <div className="bg-[#1E1B4B] text-white p-6 sm:p-7">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <h3 className="font-heading text-xl font-bold">
                        Earning Breakdown
                      </h3>
                      <p className="text-xs sm:text-sm text-indigo-200 mt-0.5">
                        Estimate your monthly ambassador payout
                      </p>
                    </div>
                    <span className="px-3 py-1 rounded-full bg-white/10 border border-white/20 text-xs font-semibold text-white">
                      {activeTier.level} Tier
                    </span>
                  </div>

                  <div className="mt-6 bg-white/[0.06] rounded-xl p-4 border border-white/10">
                    <div className="flex items-center justify-between mb-3">
                      <span className="text-xs sm:text-sm text-indigo-100">
                        Monthly Referrals
                      </span>
                      <span className="font-heading text-xl font-bold text-white">
                        {referrals} referrals
                      </span>
                    </div>
                    <Slider
                      value={[referrals]}
                      onValueChange={(v) => setReferrals(v[0] ?? 1)}
                      min={1}
                      max={40}
                      step={1}
                      aria-label="Estimated monthly referrals"
                      className="cursor-pointer"
                    />
                    <div className="mt-4 pt-3 border-t border-white/10 flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <p className="text-[11px] uppercase tracking-wider text-indigo-200">
                          Estimated Monthly Payout
                        </p>
                        <p className="font-heading text-2xl sm:text-3xl font-bold text-emerald-400">
                          {formatINR(estimatedEarnings.likely + estimatedEarnings.bonus)}
                        </p>
                      </div>
                      <div className="text-right text-[11px] text-indigo-200">
                        <p>
                          Range: {formatINR(estimatedEarnings.baseMin)} –{" "}
                          {formatINR(estimatedEarnings.baseMax)}
                        </p>
                        {estimatedEarnings.bonus > 0 && (
                          <p className="text-emerald-300 font-medium mt-0.5">
                            Includes +₹5,000 Top Performer Bonus
                          </p>
                        )}
                      </div>
                    </div>
                  </div>
                </div>

                <div className="p-5 sm:p-6 space-y-2.5">
                  {earningTiers.map((tier) => {
                    const TierIcon = tier.icon;
                    const isActive = activeTier.level === tier.level;
                    return (
                      <button
                        type="button"
                        key={tier.level}
                        onClick={() =>
                          setReferrals(
                            tier.level === "Starter"
                              ? 5
                              : tier.level === "Active"
                              ? 10
                              : tier.level === "Star"
                              ? 20
                              : 30
                          )
                        }
                        className={`w-full text-left flex items-center justify-between px-4 py-3.5 rounded-xl border transition-all ${
                          isActive
                            ? "border-indigo-600 bg-indigo-50/60"
                            : "border-slate-200/70 bg-slate-50/60 hover:border-indigo-200"
                        }`}
                      >
                        <div className="flex items-center gap-3">
                          <div
                            className={`h-9 w-9 rounded-lg flex items-center justify-center ${
                              isActive
                                ? "bg-indigo-600 text-white"
                                : "bg-white text-indigo-600 border border-slate-200"
                            }`}
                          >
                            <TierIcon className="h-4 w-4" />
                          </div>
                          <div>
                            <p className="text-sm font-bold text-slate-900">
                              {tier.level}
                            </p>
                            <p className="text-xs text-slate-500">
                              {tier.referrals}
                            </p>
                          </div>
                        </div>
                        <div className="text-right">
                          <p className="font-heading font-bold text-slate-900 text-sm sm:text-base">
                            {tier.earning}
                          </p>
                          <p className="text-[11px] text-slate-500">per month</p>
                        </div>
                      </button>
                    );
                  })}

                  <div className="pt-3">
                    <ApplyLinkButton size="lg" className="w-full h-11 text-[15px]">
                      Apply & Start Earning <ArrowRight className="h-4 w-4" />
                    </ApplyLinkButton>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* ── 8. CAMPUS INNOVATION GALLERY ── */}
        <section className="py-20 lg:py-24 bg-[#F8F7FC] overflow-x-clip">
          <div className="container">
            <div className="grid lg:grid-cols-12 gap-6 items-end mb-12">
              <div className="lg:col-span-6">
                <p className="text-xs font-semibold uppercase tracking-[0.16em] text-indigo-600 mb-3">
                  Campus Innovation
                </p>
                <h2 className="font-heading text-3xl sm:text-4xl font-bold text-slate-900 tracking-tight leading-tight">
                  Be the Voice That Drives Campus Innovation
                </h2>
              </div>
              <div className="lg:col-span-6">
                <p className="text-slate-600 text-base leading-relaxed">
                  Organize workshops, seminars, hackathons, and career sessions that shape culture, spark ideas, and create lasting impact in your college community.
                </p>
              </div>
            </div>

            <div className="gallery-grid grid md:grid-cols-4 gap-4">
              {campusGalleryItems.map((tile) => (
                <div
                  key={tile.title}
                  className={`gallery-tile group relative rounded-2xl overflow-hidden shadow-sm hover:shadow-xl transition-all duration-300 ${tile.className}`}
                >
                  <img
                    src={tile.src}
                    alt={tile.title}
                    className="gallery-parallax-img w-full h-full object-cover object-top group-hover:scale-105 transition-transform duration-700"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-slate-950/80 via-slate-950/20 to-transparent" />
                  <div className="absolute top-3.5 left-3.5">
                    <span className="inline-flex items-center px-2.5 py-1 rounded-full text-[11px] font-medium text-white bg-slate-900/60 backdrop-blur-sm border border-white/20">
                      {tile.badge}
                    </span>
                  </div>
                  <div className="absolute bottom-4 left-4 right-4 text-white">
                    <h3 className="font-heading text-base font-bold leading-snug">
                      {tile.title}
                    </h3>
                    <p className="text-xs text-white/80 mt-0.5">
                      {tile.subtitle}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* ── 9. TESTIMONIALS ── */}
        <section className="py-20 lg:py-24 bg-white overflow-x-clip">
          <div className="container">
            <div className="text-center max-w-2xl mx-auto mb-14">
              <p className="text-xs font-semibold uppercase tracking-[0.16em] text-indigo-600 mb-3">
                Ambassador Stories
              </p>
              <h2 className="font-heading text-3xl sm:text-4xl font-bold text-slate-900 tracking-tight mb-3">
                Hear From Our Ambassadors
              </h2>
              <p className="text-slate-600">
                Real students earning incentives, upskilling for free, and launching their careers across India.
              </p>
            </div>

            <div className="testimonials-grid grid md:grid-cols-3 gap-6">
              {ambassadorTestimonials.map((t, idx) => (
                <div
                  key={t.name}
                  className={`${
                    idx === 0
                      ? "testimonial-left"
                      : idx === 1
                      ? "testimonial-center"
                      : "testimonial-right"
                  } bg-white rounded-2xl border border-slate-200/80 p-7 hover:shadow-md transition-shadow flex flex-col justify-between`}
                >
                  <div>
                    <div className="flex items-center gap-3 mb-5">
                      <div className="h-11 w-11 rounded-full bg-indigo-50 text-indigo-700 border border-indigo-100 flex items-center justify-center font-heading text-sm font-bold shrink-0">
                        {t.avatar}
                      </div>
                      <div className="min-w-0">
                        <h3 className="font-heading font-bold text-slate-900 text-sm truncate">
                          {t.name}
                        </h3>
                        <p className="text-xs text-slate-500">{t.college}</p>
                      </div>
                      <span className="ml-auto text-[11px] font-semibold px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200/70 shrink-0">
                        {t.reward}
                      </span>
                    </div>
                    <p className="text-sm text-slate-600 leading-relaxed">
                      "{t.quote}"
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* ── 10. WHO CAN APPLY? ── */}
        <section className="py-16 lg:py-20 bg-[#F8FAFC] border-y border-slate-100 overflow-x-clip">
          <div className="container">
            <div className="max-w-4xl mx-auto">
              <div className="text-center mb-12">
                <p className="text-xs font-semibold uppercase tracking-[0.16em] text-indigo-600 mb-3">
                  Eligibility
                </p>
                <h2 className="font-heading text-3xl sm:text-4xl font-bold text-slate-900 tracking-tight mb-3">
                  Who Can Apply?
                </h2>
                <p className="text-slate-600">
                  Open to students from every year and stream — tech & non-tech alike.
                </p>
              </div>

              <div className="eligibility-grid grid sm:grid-cols-2 gap-4">
                {eligibilityCriteria.map((item, idx) => (
                  <div
                    key={item}
                    className={`${
                      idx % 2 === 0 ? "eligibility-left" : "eligibility-right"
                    } flex items-center gap-3.5 bg-white rounded-xl border border-slate-200/80 p-4 shadow-sm`}
                  >
                    <CheckCircle2 className="h-5 w-5 text-emerald-600 shrink-0" />
                    <span className="text-sm text-slate-700">{item}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </section>

        {/* ── 11. PROMOTIONAL BANNER ── */}
        <section className="promo-section py-16 lg:py-20 bg-white overflow-x-clip">
          <div className="container">
            <div className="promo-banner-box rounded-3xl bg-gradient-to-r from-[#1E1B4B] via-[#312E81] to-[#3730A3] p-8 sm:p-12 lg:p-14 text-white shadow-xl shadow-slate-200/80 overflow-hidden">
              <div className="grid lg:grid-cols-12 gap-8 items-center">
                <div className="promo-left lg:col-span-7 text-center lg:text-left">
                  <p className="text-xs font-semibold uppercase tracking-[0.18em] text-indigo-200 mb-3">
                    AADHYRA – Campus to Career
                  </p>
                  <h2 className="font-heading text-3xl sm:text-4xl font-bold leading-tight tracking-tight mb-4">
                    Internships, Guidance, Rewards & Growth — All in One Program
                  </h2>
                  <p className="text-indigo-100 text-base mb-7 max-w-xl mx-auto lg:mx-0">
                    Join 2,000+ student leaders in the AADHYRA Student Ambassador Program. Zero joining fee and flexible weekly hours.
                  </p>
                  <ApplyLinkButton size="lg" className="h-12 px-8 text-[15px]">
                    Join Now <ArrowRight className="h-4 w-4" />
                  </ApplyLinkButton>
                </div>

                <div className="promo-right lg:col-span-5 flex justify-center">
                  <div className="promo-girl-float w-full max-w-[340px] rounded-2xl overflow-hidden border border-white/20 shadow-lg aspect-[4/3]">
                    <img
                      src={bannerGirlImg}
                      alt="Smiling Indian female student ambassador with laptop"
                      className="w-full h-full object-cover object-top"
                    />
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* ── 12. TABBED FAQ ACCORDION ── */}
        <section className="faq-section py-16 lg:py-24 bg-[#F8F7FC] overflow-x-clip">
          <div className="container">
            <div className="faq-float max-w-4xl mx-auto">
              <div className="text-center mb-12">
                <p className="text-xs font-semibold uppercase tracking-[0.16em] text-indigo-600 mb-3">
                  FAQs
                </p>
                <h2 className="font-heading text-3xl sm:text-4xl font-bold text-slate-900 tracking-tight mb-3">
                  Frequently Asked Questions
                </h2>
                <p className="text-slate-600">
                  Everything you need to know about placements, rewards, mentorship, eligibility, and selection.
                </p>
              </div>

              <div className="flex flex-wrap justify-center gap-2.5 mb-8">
                {faqCategories.map((cat) => {
                  const isActive = cat.id === activeFaqTab;
                  return (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() => setActiveFaqTab(cat.id)}
                      className={`px-5 py-2 rounded-full text-sm font-medium transition-all ${
                        isActive
                          ? "bg-slate-900 text-white shadow-sm"
                          : "bg-white border border-slate-200 text-slate-600 hover:border-slate-300 hover:text-slate-900"
                      }`}
                    >
                      {cat.label}
                    </button>
                  );
                })}
              </div>

              <Accordion
                type="single"
                collapsible
                defaultValue={`${currentFaqCategory.id}-0`}
                key={currentFaqCategory.id}
                className="space-y-3"
              >
                {currentFaqCategory.items.map((item, idx) => (
                  <AccordionItem
                    key={item.question}
                    value={`${currentFaqCategory.id}-${idx}`}
                    className="bg-white rounded-xl border border-slate-200/80 px-5 sm:px-6 hover:border-slate-300 transition-colors"
                  >
                    <AccordionTrigger className="text-left font-heading font-semibold text-slate-900 text-sm sm:text-base hover:no-underline py-4">
                      {item.question}
                    </AccordionTrigger>
                    <AccordionContent className="text-sm text-slate-600 leading-relaxed pb-5">
                      {item.answer}
                    </AccordionContent>
                  </AccordionItem>
                ))}
              </Accordion>
            </div>
          </div>
        </section>

        {/* ── 13. CLOSING CTA ── */}
        <section className="closing-section py-20 bg-white border-t border-slate-100 overflow-x-clip">
          <div className="closing-float container text-center max-w-3xl mx-auto">
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-indigo-600 mb-3">
              AADHYRA – Campus to Career
            </p>
            <h2 className="font-heading text-3xl sm:text-4xl font-bold text-slate-900 tracking-tight mb-4">
              Ready to Lead the AADHYRA Student Ambassador Program at Your Campus?
            </h2>
            <p className="text-base text-slate-600 mb-8 max-w-xl mx-auto">
              Join 2,000+ ambassadors earning while they learn. No fees, no risk — just leadership, recognition, and rewards.
            </p>
            <div className="flex flex-wrap gap-3.5 justify-center">
              <ApplyLinkButton size="lg" className="h-12 px-8 text-[15px]">
                Apply Now <ArrowRight className="h-4 w-4" />
              </ApplyLinkButton>
              <Link to="/internships" className="inline-flex">
                <Button
                  size="lg"
                  variant="outline"
                  className="h-12 px-8 rounded-full border-slate-200 text-slate-700 hover:bg-slate-50 font-semibold"
                >
                  Explore Internships
                </Button>
              </Link>
            </div>
          </div>
        </section>
      </main>

      <Footer />
    </div>
  );
};

export default StudentAmbassadorPage;
