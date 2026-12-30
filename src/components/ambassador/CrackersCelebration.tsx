import { useEffect, useRef } from "react";

interface CrackersCelebrationProps {
  /** Increment this number to launch a fresh burning crackers / fireworks burst. */
  burstKey: number;
  onComplete?: () => void;
}

interface Spark {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  color: string;
  size: number;
  trail: Array<{ x: number; y: number }>;
  crackle?: boolean;
}

interface Rocket {
  x: number;
  y: number;
  vy: number;
  targetY: number;
  color: string;
  exploded: boolean;
}

const COLORS = [
  "#FDE047", // bright gold
  "#F59E0B", // amber flame
  "#34D399", // emerald spark
  "#38BDF8", // sky electric
  "#F43F5E", // festive crimson
  "#C084FC", // violet glow
  "#FFFFFF", // white-hot crackle
];

export const CrackersCelebration = ({ burstKey, onComplete }: CrackersCelebrationProps) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    if (!burstKey || typeof window === "undefined") return;
    const prefersReduced =
      window.matchMedia &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (prefersReduced) {
      onComplete?.();
      return;
    }

    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const resize = () => {
      canvas.width = window.innerWidth;
      canvas.height = window.innerHeight;
    };
    resize();
    window.addEventListener("resize", resize);

    const sparks: Spark[] = [];
    const rockets: Rocket[] = [];

    const spawnBurst = (cx: number, cy: number, count = 46, baseColor?: string) => {
      for (let i = 0; i < count; i++) {
        const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.25;
        const speed = 2.4 + Math.random() * 6.2;
        const color =
          Math.random() < 0.35 && baseColor
            ? baseColor
            : COLORS[Math.floor(Math.random() * COLORS.length)];
        sparks.push({
          x: cx,
          y: cy,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed,
          life: 0,
          maxLife: 45 + Math.random() * 45,
          color,
          size: 2 + Math.random() * 2.6,
          trail: [],
          crackle: Math.random() < 0.35,
        });
      }
    };

    const launchRocket = (xFrac: number, delayMs: number, color: string) => {
      setTimeout(() => {
        if (!canvasRef.current) return;
        rockets.push({
          x: window.innerWidth * xFrac,
          y: window.innerHeight + 12,
          vy: -(11 + Math.random() * 4.5),
          targetY: window.innerHeight * (0.18 + Math.random() * 0.26),
          color,
          exploded: false,
        });
      }, delayMs);
    };

    // Multi-wave festive cracker sequence across the viewport
    launchRocket(0.22, 0, "#F59E0B");
    launchRocket(0.78, 120, "#38BDF8");
    launchRocket(0.5, 260, "#FDE047");
    launchRocket(0.35, 650, "#34D399");
    launchRocket(0.68, 820, "#F43F5E");
    launchRocket(0.18, 1200, "#C084FC");
    launchRocket(0.52, 1380, "#F59E0B");
    launchRocket(0.82, 1550, "#FDE047");

    // Immediate celebratory center-top pop
    spawnBurst(window.innerWidth * 0.5, window.innerHeight * 0.28, 56, "#FDE047");

    let rafId = 0;
    const startTime = performance.now();
    const maxDurationMs = 3600;

    const tick = (now: number) => {
      const elapsed = now - startTime;
      ctx.clearRect(0, 0, canvas.width, canvas.height);

      // Update & draw rising cracker rockets
      for (let i = rockets.length - 1; i >= 0; i--) {
        const r = rockets[i];
        r.y += r.vy;
        r.vy += 0.14;

        // Glowing fuse tail
        ctx.save();
        ctx.fillStyle = "#FDE68A";
        ctx.shadowBlur = 12;
        ctx.shadowColor = "#F59E0B";
        ctx.beginPath();
        ctx.arc(r.x, r.y, 3.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();

        // Falling spark embers from fuse
        if (Math.random() < 0.7) {
          sparks.push({
            x: r.x + (Math.random() - 0.5) * 4,
            y: r.y + 4,
            vx: (Math.random() - 0.5) * 1.4,
            vy: Math.random() * 1.6,
            life: 0,
            maxLife: 18,
            color: "#FDE047",
            size: 1.6,
            trail: [],
          });
        }

        if (r.y <= r.targetY || r.vy >= -1.2) {
          spawnBurst(r.x, r.y, 52, r.color);
          rockets.splice(i, 1);
        }
      }

      // Update & draw crackling burst sparks
      for (let i = sparks.length - 1; i >= 0; i--) {
        const s = sparks[i];
        s.trail.push({ x: s.x, y: s.y });
        if (s.trail.length > 6) s.trail.shift();

        s.x += s.vx;
        s.y += s.vy;
        s.vx *= 0.965;
        s.vy = s.vy * 0.965 + 0.11;
        s.life += 1;

        const alpha = Math.max(0, 1 - s.life / s.maxLife);
        if (s.trail.length > 1) {
          ctx.save();
          ctx.strokeStyle = s.color;
          ctx.globalAlpha = alpha * 0.55;
          ctx.lineWidth = s.size * 0.8;
          ctx.beginPath();
          ctx.moveTo(s.trail[0].x, s.trail[0].y);
          for (let t = 1; t < s.trail.length; t++) {
            ctx.lineTo(s.trail[t].x, s.trail[t].y);
          }
          ctx.stroke();
          ctx.restore();
        }

        // Flickering white-hot crackle flicker near end of life
        const flicker = s.crackle && s.life > s.maxLife * 0.55 && Math.random() < 0.45;
        ctx.save();
        ctx.globalAlpha = flicker ? 1 : alpha;
        ctx.fillStyle = flicker ? "#FFFFFF" : s.color;
        ctx.shadowBlur = flicker ? 14 : 8;
        ctx.shadowColor = s.color;
        ctx.beginPath();
        ctx.arc(s.x, s.y, flicker ? s.size * 1.4 : s.size, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();

        if (s.life >= s.maxLife) {
          sparks.splice(i, 1);
        }
      }

      if (elapsed < maxDurationMs || rockets.length > 0 || sparks.length > 0) {
        rafId = requestAnimationFrame(tick);
      } else {
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        onComplete?.();
      }
    };

    rafId = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener("resize", resize);
      ctx.clearRect(0, 0, canvas.width, canvas.height);
    };
  }, [burstKey, onComplete]);

  if (!burstKey) return null;

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-50 w-full h-full"
    />
  );
};
