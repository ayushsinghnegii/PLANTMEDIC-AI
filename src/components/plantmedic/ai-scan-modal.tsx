"use client";

/**
 * Section 2 — AI Scan Modal
 * =====================================================================
 * Fullscreen immersive modal that opens when the user uploads a leaf and
 * triggers analysis. Plays a premium scanning sequence:
 *
 *   image → scanning line → grid → AI points → corners lock → bounding box
 *        → particles → neural net lines → progress 14→32→56→81→100
 *        → "Disease Found" reveal → close modal → reveal diagnosis.
 *
 * Uses Framer Motion GPU-accelerated transforms (translate3d, scale, opacity).
 * Backdrop uses the site's earthy palette (forest/sage/cream) tinted dark.
 */

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  motion,
  AnimatePresence,
  useMotionValue,
  useSpring,
  useTransform,
} from "framer-motion";
import { CheckCircle2, ScanLine, Cpu, Activity, Leaf } from "lucide-react";

const EASE_PREMIUM = [0.16, 1, 0.3, 1] as const;

interface AIScanModalProps {
  open: boolean;
  /** The uploaded image data URL to be scanned. */
  image: string | null;
  /** When onComplete fires the parent should kick off (or has kicked off) the
   * real detection request and may render the diagnosis. */
  onComplete: () => void;
  /** Optional override of the total animation duration (ms). Default ~5.2s. */
  durationMs?: number;
}

const PROGRESS_KEYFRAMES = [0, 14, 32, 56, 81, 100];

const STAGE_LABELS = [
  "Loading sample",
  "Reading chlorophyll",
  "Detecting lesions",
  "Matching pathogens",
  "Finalising diagnosis",
  "Diagnosis ready",
];

export function AIScanModal({
  open,
  image,
  onComplete,
  durationMs = 7000,
}: AIScanModalProps) {
  const [progress, setProgress] = useState(0);
  const [stage, setStage] = useState(0);
  const [done, setDone] = useState(false);
  const startedAtRef = useRef<number>(0);
  const rafRef = useRef<number>(0);
  const completedRef = useRef(false);

  // --- CRITICAL FIX: keep the latest onComplete in a ref so the animation
  // effect below does NOT depend on it. If `onComplete` is in the effect's
  // dependency array (as it was before), any parent re-render that produces a
  // new `onComplete` identity restarts the whole animation — resetting the
  // progress bar, the start timestamp, and (most importantly) racing the
  // setTimeout(onComplete) calls. That race was the root cause of the
  // diagnosis result never being revealed. ---
  const onCompleteRef = useRef(onComplete);
  useEffect(() => {
    onCompleteRef.current = onComplete;
  }, [onComplete]);

  // Reset on open.
  useEffect(() => {
    if (!open) return;
    console.log("[PlantMedic ScanModal] open=true — starting scan animation.");
    // Defer initial setState to avoid cascading renders in the effect body.
    let cancelled = false;
    const completionTimer = { current: 0 as number };
    Promise.resolve().then(() => {
      if (cancelled) return;
      setProgress(0);
      setStage(0);
      setDone(false);
      completedRef.current = false;
      startedAtRef.current = performance.now();

      const tick = (now: number) => {
        if (cancelled) return;
        const elapsed = now - startedAtRef.current;
        const t = Math.min(1, elapsed / durationMs);
        // Ease-out quartic for premium deceleration.
        const eased = 1 - Math.pow(1 - t, 4);
        const p = Math.round(eased * 100);
        setProgress(p);
        const stageIdx = PROGRESS_KEYFRAMES.findIndex(
          (k, i) => p >= k && (i === PROGRESS_KEYFRAMES.length - 1 || p < PROGRESS_KEYFRAMES[i + 1])
        );
        setStage(stageIdx === -1 ? 0 : stageIdx);

        if (t < 1) {
          rafRef.current = requestAnimationFrame(tick);
        } else {
          setProgress(100);
          setStage(PROGRESS_KEYFRAMES.length - 1);
          setDone(true);
          if (!completedRef.current) {
            completedRef.current = true;
            console.log("[PlantMedic ScanModal] Animation complete — revealing in 900ms.");
            // Hold the "Disease Found" reveal briefly, then close + reveal.
            completionTimer.current = window.setTimeout(() => {
              if (cancelled) return;
              console.log("[PlantMedic ScanModal] Calling onComplete (via ref)…");
              onCompleteRef.current();
            }, 900);
          }
        }
      };
      rafRef.current = requestAnimationFrame(tick);
    });

    return () => {
      cancelled = true;
      cancelAnimationFrame(rafRef.current);
      // CRITICAL: also clear the scheduled completion so a stale closure can
      // never fire onComplete after the modal has been closed / reopened.
      if (completionTimer.current) {
        window.clearTimeout(completionTimer.current);
        completionTimer.current = 0;
      }
      console.log("[PlantMedic ScanModal] effect cleanup (animation cancelled). ");
    };
  }, [open, durationMs]);

  // Lock body scroll while open.
  useEffect(() => {
    if (!open) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prev;
    };
  }, [open]);

  return (
    <AnimatePresence>
      {open && image && (
        <motion.div
          key="ai-scan-modal"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.4, ease: EASE_PREMIUM }}
          className="fixed inset-0 z-[200] flex items-center justify-center p-4 sm:p-8"
        >
          {/* Backdrop */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.4 }}
            className="absolute inset-0 bg-forest/95 backdrop-blur-2xl"
            style={{
              background:
                "radial-gradient(80% 60% at 50% 0%, rgba(1,71,46,0.92), rgba(0,30,20,0.98) 60%, rgba(0,15,10,1) 100%)",
            }}
          />
          {/* Ambient sage glow */}
          <motion.div
            aria-hidden
            initial={{ opacity: 0, scale: 0.6 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 1.6, ease: EASE_PREMIUM }}
            className="pointer-events-none absolute left-1/2 top-1/2 h-[60vh] w-[60vh] -translate-x-1/2 -translate-y-1/2 rounded-full"
            style={{
              background:
                "radial-gradient(circle, rgba(204,213,174,0.18) 0%, rgba(163,177,138,0.08) 40%, transparent 70%)",
              filter: "blur(20px)",
            }}
          />

          {/* Center card */}
          <motion.div
            initial={{ opacity: 0, scale: 0.92, y: 30 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: 20 }}
            transition={{ duration: 0.7, ease: EASE_PREMIUM }}
            className="relative z-10 w-full max-w-md sm:max-w-lg"
          >
            <ScanCard image={image} progress={progress} stage={stage} done={done} />
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

// =====================================================================
// Scan card — holds the image + all overlay layers
// =====================================================================
function ScanCard({
  image,
  progress,
  stage,
  done,
}: {
  image: string;
  progress: number;
  stage: number;
  done: boolean;
}) {
  return (
    <div className="relative overflow-hidden rounded-[2.5rem] border border-sage/20 bg-forest/40 p-3 shadow-[0_30px_80px_-20px_rgba(0,0,0,0.6)] backdrop-blur-xl">
      {/* Header */}
      <div className="flex items-center justify-between px-3 pt-2 pb-3">
        <div className="flex items-center gap-2">
          <Cpu className="h-3.5 w-3.5 text-sage" strokeWidth={2.5} />
          <span className="label-eyebrow text-sage/80">AI Vision Lab</span>
        </div>
        <div className="flex items-center gap-2 text-cream/60">
          <span className="flex items-center gap-1 text-[10px] uppercase tracking-[0.2em]">
            <Activity className="h-3 w-3" strokeWidth={2.5} />
            Live scan
          </span>
          <motion.span
            className="h-1.5 w-1.5 rounded-full bg-[#e6b8b8]"
            animate={{ opacity: [1, 0.3, 1] }}
            transition={{ duration: 1.2, repeat: Infinity, ease: "easeInOut" }}
          />
        </div>
      </div>

      {/* Image stage */}
      <div className="relative aspect-square w-full overflow-hidden rounded-[1.8rem] border border-sage/15 bg-black">
        {/* Image */}
        <motion.img
          src={image}
          alt="Plant leaf being scanned by AI"
          className="absolute inset-0 h-full w-full object-cover"
          initial={{ scale: 1.05, filter: "blur(8px)" }}
          animate={{ scale: 1, filter: "blur(0px)" }}
          transition={{ duration: 0.8, ease: EASE_PREMIUM }}
        />

        {/* Dark tint for readability */}
        <div className="absolute inset-0 bg-forest/30" />

        {/* Grid overlay */}
        <GridOverlay stage={stage} />

        {/* Scanning line */}
        <ScanLineOverlay active={!done} />

        {/* AI blink points */}
        <AIPoints visible={stage >= 1} />

        {/* Corner locks */}
        <CornerLocks visible={stage >= 2} />

        {/* Bounding box */}
        <BoundingBox visible={stage >= 3} />

        {/* Neural net lines */}
        <NeuralLines visible={stage >= 4} />

        {/* Particles */}
        <Particles visible={stage >= 3} />

        {/* Disease Found reveal */}
        <AnimatePresence>
          {done && (
            <motion.div
              key="found"
              initial={{ opacity: 0, scale: 0.85 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.9 }}
              transition={{ duration: 0.6, ease: EASE_PREMIUM }}
              className="absolute inset-0 flex flex-col items-center justify-center gap-4 bg-forest/60 backdrop-blur-md"
            >
              <motion.div
                initial={{ scale: 0, rotate: -45 }}
                animate={{ scale: 1, rotate: 0 }}
                transition={{ duration: 0.6, ease: EASE_PREMIUM, type: "spring", bounce: 0.4 }}
                className="relative flex h-16 w-16 items-center justify-center rounded-full bg-sage/20"
              >
                <motion.span
                  className="absolute inset-0 rounded-full border-2 border-sage"
                  animate={{ scale: [1, 1.5], opacity: [0.8, 0] }}
                  transition={{ duration: 1.6, repeat: Infinity, ease: "easeOut" }}
                />
                <CheckCircle2 className="h-8 w-8 text-sage" strokeWidth={2.5} />
              </motion.div>
              <motion.div
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.5, delay: 0.2 }}
                className="text-center"
              >
                <p className="label-eyebrow text-sage/80">Analysis complete</p>
                <p className="font-display mt-1 text-3xl text-cream">Disease Found</p>
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Progress */}
      <ProgressTrack progress={progress} stage={stage} done={done} />
    </div>
  );
}

// ---------- Sub overlays ----------

function GridOverlay({ stage }: { stage: number }) {
  return (
    <motion.div
      aria-hidden
      initial={{ opacity: 0 }}
      animate={{ opacity: stage >= 1 ? 0.5 : 0 }}
      transition={{ duration: 0.6, ease: EASE_PREMIUM }}
      className="pointer-events-none absolute inset-0"
      style={{
        backgroundImage:
          "linear-gradient(rgba(204,213,174,0.18) 1px, transparent 1px), linear-gradient(90deg, rgba(204,213,174,0.18) 1px, transparent 1px)",
        backgroundSize: "32px 32px",
        maskImage: "radial-gradient(circle at 50% 50%, black 50%, transparent 90%)",
        WebkitMaskImage: "radial-gradient(circle at 50% 50%, black 50%, transparent 90%)",
      }}
    />
  );
}

function ScanLineOverlay({ active }: { active: boolean }) {
  return (
    <motion.div
      aria-hidden
      className="pointer-events-none absolute inset-x-0"
      initial={{ top: "0%", opacity: 0 }}
      animate={active ? { top: ["0%", "100%", "0%"], opacity: [0, 1, 1, 1, 0] } : { opacity: 0 }}
      transition={{
        duration: 2.4,
        repeat: Infinity,
        ease: "easeInOut",
        times: [0, 0.45, 0.5, 0.95, 1],
      }}
      style={{ height: "3px" }}
    >
      <div
        className="h-full w-full"
        style={{
          background:
            "linear-gradient(90deg, transparent 0%, rgba(204,213,174,0.4) 20%, rgba(204,213,174,1) 50%, rgba(204,213,174,0.4) 80%, transparent 100%)",
          boxShadow: "0 0 22px 6px rgba(204,213,174,0.7), 0 0 60px 18px rgba(204,213,174,0.3)",
        }}
      />
    </motion.div>
  );
}

// Deterministic pseudo-random for AI point positions.
function makePoints(seed: number, count: number) {
  const pts: { x: number; y: number; delay: number }[] = [];
  let s = seed;
  const rand = () => {
    s = (s * 9301 + 49297) % 233280;
    return s / 233280;
  };
  for (let i = 0; i < count; i++) {
    pts.push({
      x: 18 + rand() * 64,
      y: 18 + rand() * 64,
      delay: rand() * 0.8,
    });
  }
  return pts;
}
const POINTS = makePoints(42, 14);

function AIPoints({ visible }: { visible: boolean }) {
  return (
    <div className="pointer-events-none absolute inset-0">
      {POINTS.map((p, i) => (
        <motion.div
          key={i}
          initial={{ opacity: 0, scale: 0 }}
          animate={visible ? { opacity: [0, 1, 0.6, 1], scale: [0, 1.4, 1] } : { opacity: 0, scale: 0 }}
          transition={{
            duration: 0.6,
            delay: visible ? p.delay : 0,
            repeat: visible ? Infinity : 0,
            repeatType: "reverse",
            repeatDelay: 0.8 + (i % 4) * 0.1,
            ease: "easeOut",
          }}
          className="absolute h-2 w-2 -translate-x-1/2 -translate-y-1/2 rounded-full"
          style={{
            left: `${p.x}%`,
            top: `${p.y}%`,
            background: "rgba(204,213,174,0.9)",
            boxShadow: "0 0 8px 2px rgba(204,213,174,0.8)",
          }}
        />
      ))}
    </div>
  );
}

function CornerLocks({ visible }: { visible: boolean }) {
  // Position the four corner brackets inside the leaf area.
  const corners = [
    { top: "18%", left: "18%", r: 0 },
    { top: "18%", left: "75%", r: 90 },
    { top: "75%", left: "75%", r: 180 },
    { top: "75%", left: "18%", r: 270 },
  ];
  return (
    <>
      {corners.map((c, i) => (
        <motion.div
          key={i}
          initial={{ opacity: 0, scale: 0.5, rotate: c.r - 30 }}
          animate={visible ? { opacity: 1, scale: 1, rotate: c.r } : { opacity: 0, scale: 0.5 }}
          transition={{ duration: 0.5, delay: visible ? i * 0.1 : 0, ease: EASE_PREMIUM }}
          className="absolute h-6 w-6"
          style={{ top: c.top, left: c.left, transformOrigin: "center" }}
        >
          <svg viewBox="0 0 24 24" className="h-full w-full">
            <path
              d="M 2 10 L 2 2 L 10 2"
              fill="none"
              stroke="rgba(204,213,174,0.95)"
              strokeWidth="2.5"
              strokeLinecap="round"
              strokeLinejoin="round"
              style={{ filter: "drop-shadow(0 0 4px rgba(204,213,174,0.8))" }}
            />
          </svg>
        </motion.div>
      ))}
    </>
  );
}

function BoundingBox({ visible }: { visible: boolean }) {
  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.7 }}
      animate={visible ? { opacity: 1, scale: 1 } : { opacity: 0, scale: 0.7 }}
      transition={{ duration: 0.7, ease: EASE_PREMIUM }}
      className="pointer-events-none absolute"
      style={{
        top: "18%",
        left: "18%",
        right: "18%",
        bottom: "18%",
        border: "1.5px solid rgba(204,213,174,0.85)",
        borderRadius: "0.6rem",
        boxShadow: "0 0 24px 2px rgba(204,213,174,0.4), inset 0 0 30px 2px rgba(204,213,174,0.15)",
      }}
    >
      {/* Label tag */}
      <motion.div
        initial={{ opacity: 0, y: -6 }}
        animate={visible ? { opacity: 1, y: 0 } : { opacity: 0, y: -6 }}
        transition={{ duration: 0.4, delay: 0.4 }}
        className="absolute -top-6 left-0 flex items-center gap-1.5 rounded-md bg-sage px-2 py-0.5 text-[9px] font-bold uppercase tracking-[0.2em] text-forest"
      >
        <Leaf className="h-2.5 w-2.5" strokeWidth={2.5} />
        Lesion ROI
      </motion.div>
    </motion.div>
  );
}

// Neural net lines drawn between points.
function NeuralLines({ visible }: { visible: boolean }) {
  // Build a deterministic set of line segments connecting ~6 anchor points.
  const anchors = [
    { x: 30, y: 28 },
    { x: 65, y: 22 },
    { x: 78, y: 50 },
    { x: 60, y: 78 },
    { x: 28, y: 70 },
    { x: 50, y: 50 },
  ];
  const segments: { a: typeof anchors[0]; b: typeof anchors[0] }[] = [
    { a: anchors[0], b: anchors[1] },
    { a: anchors[1], b: anchors[2] },
    { a: anchors[2], b: anchors[5] },
    { a: anchors[5], b: anchors[3] },
    { a: anchors[3], b: anchors[4] },
    { a: anchors[4], b: anchors[0] },
    { a: anchors[0], b: anchors[5] },
    { a: anchors[1], b: anchors[5] },
  ];
  return (
    <svg
      className="pointer-events-none absolute inset-0 h-full w-full"
      viewBox="0 0 100 100"
      preserveAspectRatio="none"
    >
      {segments.map((s, i) => (
        <motion.line
          key={i}
          x1={s.a.x}
          y1={s.a.y}
          x2={s.b.x}
          y2={s.b.y}
          stroke="rgba(204,213,174,0.6)"
          strokeWidth={0.3}
          strokeLinecap="round"
          initial={{ pathLength: 0, opacity: 0 }}
          animate={visible ? { pathLength: 1, opacity: 0.7 } : { pathLength: 0, opacity: 0 }}
          transition={{ duration: 0.7, delay: visible ? i * 0.06 : 0, ease: EASE_PREMIUM }}
          style={{ filter: "drop-shadow(0 0 0.5px rgba(204,213,174,0.8))" }}
        />
      ))}
      {anchors.map((a, i) => (
        <motion.circle
          key={`n-${i}`}
          cx={a.x}
          cy={a.y}
          r={0.7}
          fill="rgba(204,213,174,1)"
          initial={{ opacity: 0, scale: 0 }}
          animate={visible ? { opacity: 1, scale: 1 } : { opacity: 0, scale: 0 }}
          transition={{ duration: 0.4, delay: visible ? i * 0.05 : 0 }}
        />
      ))}
    </svg>
  );
}

function Particles({ visible }: { visible: boolean }) {
  const particles = useMemo(() => {
    let s = 7;
    const rand = () => {
      s = (s * 9301 + 49297) % 233280;
      return s / 233280;
    };
    return Array.from({ length: 18 }).map(() => ({
      x: 20 + rand() * 60,
      y: 20 + rand() * 60,
      dx: (rand() - 0.5) * 30,
      dy: (rand() - 0.5) * 30,
      dur: 2 + rand() * 2,
      delay: rand() * 1.5,
      size: 1 + rand() * 2,
    }));
  }, []);
  return (
    <div className="pointer-events-none absolute inset-0">
      {particles.map((p, i) => (
        <motion.span
          key={i}
          className="absolute rounded-full"
          style={{
            left: `${p.x}%`,
            top: `${p.y}%`,
            width: p.size,
            height: p.size,
            background: "rgba(204,213,174,0.9)",
            boxShadow: "0 0 6px 1px rgba(204,213,174,0.7)",
          }}
          initial={{ opacity: 0, x: 0, y: 0 }}
          animate={
            visible
              ? {
                  opacity: [0, 1, 0],
                  x: [0, p.dx],
                  y: [0, p.dy],
                }
              : { opacity: 0 }
          }
          transition={{
            duration: p.dur,
            delay: p.delay,
            repeat: Infinity,
            ease: "easeOut",
          }}
        />
      ))}
    </div>
  );
}

// ---------- Progress track ----------
function ProgressTrack({
  progress,
  stage,
  done,
}: {
  progress: number;
  stage: number;
  done: boolean;
}) {
  return (
    <div className="px-3 pb-2 pt-4">
      <div className="flex items-center justify-between">
        <motion.span
          key={stage}
          initial={{ opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4, ease: EASE_PREMIUM }}
          className="font-display text-sm text-cream"
        >
          {done ? "Disease Found" : STAGE_LABELS[stage] || "Analysing…"}
        </motion.span>
        <span className="font-display text-2xl text-cream">
          {progress}
          <span className="text-sm text-cream/55">%</span>
        </span>
      </div>
      <div className="mt-2 h-1 w-full overflow-hidden rounded-full bg-cream/10">
        <motion.div
          className="h-full rounded-full"
          style={{
            background: "linear-gradient(90deg, rgba(163,177,138,0.7), rgba(204,213,174,1))",
            boxShadow: "0 0 8px 1px rgba(204,213,174,0.5)",
          }}
          animate={{ width: `${progress}%` }}
          transition={{ duration: 0.2, ease: "easeOut" }}
        />
      </div>
      <div className="mt-3 flex items-center justify-between text-[9px] uppercase tracking-[0.2em] text-cream/45">
        <span className="flex items-center gap-1">
          <ScanLine className="h-3 w-3" strokeWidth={2.5} />
          Analysing Plant…
        </span>
        <span>{progress < 100 ? "AI vision model" : "Complete"}</span>
      </div>
    </div>
  );
}
