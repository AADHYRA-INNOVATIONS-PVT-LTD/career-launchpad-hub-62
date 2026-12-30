import { useEffect, useRef } from "react";
import gsap from "gsap";
import { Award, Check, Flame, Lock, Sparkles, ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  AMBASSADOR_TASKS,
  TOTAL_AMBASSADOR_POINTS,
  type AmbassadorTaskDef,
} from "@/lib/ambassadorStore";

interface MilestoneProgressBarProps {
  completedTaskNumbers: Set<number>;
  points: number;
  justCompletedMilestone: 1 | 2 | 3 | 4 | 5 | null;
  onSelectMilestone: (task: AmbassadorTaskDef, isCompleted: boolean) => void;
  onReplayCrackers: () => void;
  isProofUploaded: (milestone: 1 | 2 | 3 | 4 | 5) => boolean;
}

export const MilestoneProgressBar = ({
  completedTaskNumbers,
  points,
  justCompletedMilestone,
  onSelectMilestone,
  onReplayCrackers,
  isProofUploaded,
}: MilestoneProgressBarProps) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const railFillRef = useRef<HTMLDivElement>(null);
  const progressPct = Math.round((points / TOTAL_AMBASSADOR_POINTS) * 100);
  const completedCount = completedTaskNumbers.size;
  const activeNextNumber = AMBASSADOR_TASKS.find((t) => !completedTaskNumbers.has(t.number))?.number ?? null;

  useEffect(() => {
    const prefersReduced =
      typeof window !== "undefined" &&
      window.matchMedia &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (prefersReduced || !containerRef.current) return;

    const ctx = gsap.context(() => {
      if (railFillRef.current) {
        gsap.to(railFillRef.current, {
          scaleX: Math.max(0, Math.min(1, points / TOTAL_AMBASSADOR_POINTS)),
          duration: 0.9,
          ease: "power3.out",
        });
      }

      if (justCompletedMilestone) {
        const node = containerRef.current?.querySelector(
          `[data-milestone-node="${justCompletedMilestone}"]`
        );
        if (node) {
          gsap.fromTo(
            node,
            { scale: 0.55, rotate: -14 },
            { scale: 1, rotate: 0, duration: 0.75, ease: "back.out(2.2)" }
          );
        }
        const sparks = containerRef.current?.querySelectorAll(
          `[data-milestone-spark="${justCompletedMilestone}"]`
        );
        if (sparks && sparks.length > 0) {
          gsap.fromTo(
            sparks,
            { scale: 0.2, opacity: 1, x: 0, y: 0 },
            {
              scale: 1.2,
              opacity: 0,
              x: (i) => Math.cos((Math.PI * 2 * i) / sparks.length) * 44,
              y: (i) => Math.sin((Math.PI * 2 * i) / sparks.length) * 44,
              duration: 0.85,
              ease: "power2.out",
              stagger: 0.02,
            }
          );
        }
      }
    }, containerRef);

    return () => ctx.revert();
  }, [points, justCompletedMilestone]);

  const justCompletedDef = justCompletedMilestone
    ? AMBASSADOR_TASKS.find((t) => t.number === justCompletedMilestone) ?? null
    : null;

  return (
    <div
      ref={containerRef}
      className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-[#0A1332] via-[#12225A] to-[#1E3A8A] p-5 sm:p-7 text-white shadow-2xl border border-blue-400/25"
    >
      {/* Ambient subtle stage lighting */}
      <div className="pointer-events-none absolute -top-24 left-1/4 h-56 w-56 rounded-full bg-blue-500/25 blur-3xl" />
      <div className="pointer-events-none absolute -bottom-24 right-1/4 h-56 w-56 rounded-full bg-amber-400/20 blur-3xl" />

      {/* Header Row */}
      <div className="relative z-10 flex flex-wrap items-center justify-between gap-4 mb-6">
        <div>
          <div className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-[0.18em] text-amber-300 mb-1">
            <Flame className="h-3.5 w-3.5 text-amber-400" /> Live 5-Milestone Progress
          </div>
          <h2 className="font-heading text-lg sm:text-xl font-extrabold leading-tight">
            Complete Tasks to Ignite Milestones &amp; Unlock Certificates
          </h2>
          <p className="text-xs text-blue-100/80 mt-0.5">
            {completedCount} of 5 tasks completed · Click any node to jump to its task or open its certificate
          </p>
        </div>

        <div className="flex items-center gap-3 bg-white/10 backdrop-blur-md border border-white/20 rounded-2xl px-4 py-2.5">
          <div className="text-right">
            <p className="text-[10px] uppercase tracking-wider text-blue-200">Points Earned</p>
            <p className="font-heading text-xl font-extrabold leading-none">
              {points} <span className="text-xs font-medium text-blue-200">/ 120 pts</span>
            </p>
          </div>
          <div className="h-11 w-11 rounded-xl bg-gradient-to-br from-amber-400 to-orange-500 text-slate-950 font-heading font-extrabold text-xs flex items-center justify-center shadow-lg">
            {progressPct}%
          </div>
        </div>
      </div>

      {/* Animated Liquid-Glow Milestone Track */}
      <div className="relative z-10 pt-2 pb-1">
        {/* Background Rail */}
        <div className="hidden md:block absolute top-[34px] left-[9%] right-[9%] h-2.5 rounded-full bg-white/15 overflow-hidden shadow-inner">
          <div
            ref={railFillRef}
            className="h-full w-full origin-left scale-x-0 rounded-full bg-gradient-to-r from-emerald-400 via-sky-400 via-violet-400 to-amber-400 shadow-[0_0_18px_rgba(251,191,36,0.75)]"
          />
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-3 sm:gap-4 relative z-10">
          {AMBASSADOR_TASKS.map((task) => {
            const done = completedTaskNumbers.has(task.number);
            const proofReady = isProofUploaded(task.number);
            const isNext = activeNextNumber === task.number;
            const isJustDone = justCompletedMilestone === task.number;

            return (
              <button
                type="button"
                key={task.number}
                onClick={() => onSelectMilestone(task, done)}
                className="group relative flex flex-col items-center text-center focus:outline-none"
              >
                {/* Cracker Spark Burst Dots on Just-Completed Node */}
                {isJustDone &&
                  Array.from({ length: 10 }).map((_, idx) => (
                    <span
                      key={idx}
                      data-milestone-spark={task.number}
                      className="pointer-events-none absolute top-5 left-1/2 h-2.5 w-2.5 -ml-1.25 -mt-1.25 rounded-full"
                      style={{
                        backgroundColor: idx % 2 === 0 ? "#FDE047" : "#34D399",
                        boxShadow: "0 0 10px rgba(253,224,71,0.9)",
                      }}
                    />
                  ))}

                {/* Milestone Circular Node */}
                <div
                  data-milestone-node={task.number}
                  className={`relative h-14 w-14 rounded-full flex items-center justify-center transition-all duration-300 group-hover:scale-110 ${
                    done
                      ? "bg-gradient-to-br from-emerald-400 to-teal-500 text-white ring-4 ring-emerald-300/40 shadow-[0_0_25px_rgba(16,185,129,0.65)]"
                      : isNext
                      ? "bg-blue-600 text-white ring-4 ring-blue-300/45 shadow-[0_0_20px_rgba(59,130,246,0.55)] animate-pulse"
                      : "bg-slate-900/75 text-slate-400 border-2 border-white/20"
                  }`}
                >
                  {done ? (
                    <Check className="h-7 w-7 stroke-[3]" />
                  ) : isNext ? (
                    <span className="font-heading text-base font-extrabold">M{task.number}</span>
                  ) : (
                    <Lock className="h-5 w-5" />
                  )}

                  {/* Corner points badge */}
                  <span
                    className={`absolute -bottom-1.5 -right-1.5 px-1.5 py-0.5 rounded-full text-[9px] font-extrabold shadow ${
                      done
                        ? "bg-amber-400 text-slate-950"
                        : "bg-slate-800 text-blue-200 border border-white/20"
                    }`}
                  >
                    +{task.points}
                  </span>
                </div>

                {/* Label & Status */}
                <div className="mt-3 px-1">
                  <p className="text-[11px] font-bold text-white leading-tight">
                    M{task.number} · {task.shortTitle}
                  </p>
                  <p className="text-[10px] text-blue-200/80 truncate max-w-[130px] mx-auto">
                    {task.categoryTag}
                  </p>
                  <span
                    className={`mt-1 inline-flex items-center gap-1 text-[10px] font-semibold px-2 py-0.5 rounded-full ${
                      proofReady
                        ? "bg-emerald-500/25 text-emerald-200"
                        : done
                        ? "bg-amber-400/25 text-amber-200"
                        : isNext
                        ? "bg-blue-500/30 text-blue-100"
                        : "bg-white/10 text-slate-300"
                    }`}
                  >
                    {proofReady
                      ? "Cert Ready"
                      : done
                      ? "Tick ✓ · Claim Cert"
                      : isNext
                      ? "Next Task"
                      : "Locked"}
                  </span>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Celebratory Banner when a Milestone is Just Completed */}
      {justCompletedDef && (
        <div className="relative z-10 mt-5 rounded-2xl bg-gradient-to-r from-emerald-500/25 via-amber-400/20 to-emerald-500/25 border border-emerald-300/40 px-4 py-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="h-9 w-9 rounded-full bg-emerald-500 text-white flex items-center justify-center shrink-0 shadow-md">
              <Check className="h-5 w-5 stroke-[3]" />
            </div>
            <div>
              <p className="text-xs sm:text-sm font-extrabold text-white flex items-center gap-1.5">
                <Sparkles className="h-4 w-4 text-amber-300" />
                Milestone {justCompletedDef.number} Completed! +{justCompletedDef.points} pts
              </p>
              <p className="text-[11px] text-emerald-100">
                Unlocked: <strong>{justCompletedDef.certificateTitle}</strong> ({justCompletedDef.certificateCategory})
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <Button
              size="sm"
              variant="outline"
              onClick={onReplayCrackers}
              className="bg-white/10 border-white/30 text-white hover:bg-white/20 gap-1.5 text-xs"
            >
              <Flame className="h-3.5 w-3.5 text-amber-300" /> Burst Crackers
            </Button>
            <Button
              size="sm"
              onClick={() => onSelectMilestone(justCompletedDef, true)}
              className="bg-amber-400 hover:bg-amber-300 text-slate-950 font-bold gap-1 text-xs"
            >
              <Award className="h-3.5 w-3.5" /> Open Certificate <ArrowRight className="h-3.5 w-3.5" />
            </Button>
          </div>
        </div>
      )}
    </div>
  );
};
