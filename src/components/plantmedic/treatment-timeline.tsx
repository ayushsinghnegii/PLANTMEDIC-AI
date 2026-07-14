"use client";

/**
 * Section — Smart AI Treatment Timeline (UPGRADE)
 * =====================================================================
 * Fully dynamic, disease-aware treatment roadmap. The timeline is fetched
 * from /api/treatment-plan the moment a diagnosis completes, and re-fetches
 * whenever the diagnosis changes.
 *
 * Each step card contains:
 *   - Day label (Today / Day 1 / Day 3 ...)
 *   - Title + description
 *   - Medicine (if any)
 *   - Dosage (if any)
 *   - Best time (Morning / Evening)
 *   - Safety instructions
 *   - Expected result
 *
 * Behaviour:
 *   - Vertical scroll-driven glowing line fills as the user scrolls.
 *   - Cards animate in alternately left / right of the central spine.
 *   - Completed steps turn green; current step pulses; future steps glass.
 *   - The first step is always "current"; subsequent steps are "future".
 *   - On mobile the timeline collapses to a single column.
 *
 * If no diagnosis exists yet, an empty state is shown.
 */

import { useEffect, useRef, useState } from "react";
import { motion, useScroll, useSpring, AnimatePresence } from "framer-motion";
import {
  Leaf,
  Search,
  FlaskConical,
  CheckCircle2,
  Clock,
  Droplet,
  ShieldAlert,
  Sparkles,
  Sun,
  Moon,
  Calendar,
} from "lucide-react";
import { useDiagnosis } from "./diagnosis-context";

const EASE_PREMIUM = [0.16, 1, 0.3, 1] as const;

interface TimelineStep {
  day: number;
  dayLabel: string;
  title: string;
  description: string;
  medicine?: string;
  dosage?: string;
  bestTime?: "Morning" | "Evening" | "Either";
  safety?: string;
  expectedResult: string;
}

interface Plan {
  diseaseName: string;
  plantType: string;
  recoveryDays: number;
  aiIntro: string;
  timeline: TimelineStep[];
  medicines: unknown[];
}

export function TreatmentTimeline() {
  const { result, hasDiagnosis, diagnosisNonce } = useDiagnosis();
  const [plan, setPlan] = useState<Plan | null>(null);
  const [loading, setLoading] = useState(false);
  const requestedForRef = useRef<number>(-1);

  useEffect(() => {
    if (!hasDiagnosis || !result) return;
    if (requestedForRef.current === diagnosisNonce) return;
    requestedForRef.current = diagnosisNonce;

    let cancelled = false;
    const controller = new AbortController();
    Promise.resolve().then(() => {
      if (!cancelled) setLoading(true);
    });

    fetch("/api/treatment-plan", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        disease: {
          diseaseName: result.diseaseName,
          plantType: result.plantType,
          severity: result.severity,
        },
      }),
      signal: controller.signal,
    })
      .then((r) => r.json())
      .then((data) => {
        if (!cancelled && data.success) {
          setPlan(data.plan);
          setLoading(false);
        }
      })
      .catch(() => {});

    return () => {
      cancelled = true;
      controller.abort();
    };
  }, [hasDiagnosis, result, diagnosisNonce]);

  const sectionRef = useRef<HTMLDivElement>(null);
  const { scrollYProgress } = useScroll({
    target: sectionRef,
    offset: ["start 80%", "end 60%"],
  });
  const fillSpring = useSpring(scrollYProgress, { stiffness: 80, damping: 22, mass: 0.4 });

  return (
    <section
      id="treatment-timeline"
      ref={sectionRef}
      className="relative -mt-[3rem] rounded-t-[5rem] bg-olive px-5 pb-24 pt-16 sm:px-8 sm:pt-24"
    >
      <div
        aria-hidden
        className="pointer-events-none absolute inset-x-0 top-0 h-32 rounded-t-[5rem]"
        style={{
          background:
            "linear-gradient(180deg, rgba(1,71,46,0.18) 0%, rgba(233,237,201,0) 100%)",
        }}
      />

      <div className="relative z-10 mx-auto max-w-7xl">
        {/* Heading */}
        <div className="flex flex-col items-start justify-between gap-6 sm:flex-row sm:items-end">
          <div>
            <span className="pm-reveal label-eyebrow block text-forest/60">
              AI Recovery Roadmap — {plan ? `${plan.recoveryDays} day plan` : "Pending"}
            </span>
            <h2
              className="pm-reveal font-display mt-3 text-forest"
              style={{
                fontSize: "clamp(2.5rem, 11vw, 10rem)",
                lineHeight: 0.8,
                letterSpacing: "-0.05em",
              }}
            >
              Treatment
              <br />
              Timeline.
            </h2>
          </div>
          <p className="pm-reveal max-w-sm text-pretty text-sm text-forest/70 sm:text-right sm:text-base">
            {plan
              ? plan.aiIntro
              : "Run a diagnosis above. The AI will generate a disease-specific treatment plan with medicines, dosages and recovery milestones."}
          </p>
        </div>

        {/* Disease tag */}
        {plan && (
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, ease: EASE_PREMIUM }}
            className="mt-6 flex flex-wrap items-center gap-2"
          >
            <span className="inline-flex items-center gap-1.5 rounded-full border border-forest/30 bg-forest/5 px-3 py-1.5 text-[10px] font-bold uppercase tracking-[0.2em] text-forest">
              <Sparkles className="h-3 w-3" strokeWidth={2.5} />
              {plan.diseaseName}
            </span>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-forest/20 bg-cream/70 px-3 py-1.5 text-[10px] font-bold uppercase tracking-[0.2em] text-forest/70">
              <Calendar className="h-3 w-3" strokeWidth={2.5} />
              {plan.plantType}
            </span>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-forest/20 bg-cream/70 px-3 py-1.5 text-[10px] font-bold uppercase tracking-[0.2em] text-forest/70">
              <Clock className="h-3 w-3" strokeWidth={2.5} />
              {plan.recoveryDays} day recovery
            </span>
          </motion.div>
        )}

        {/* Body */}
        {!hasDiagnosis ? (
          <EmptyState message="Run a diagnosis above to generate a disease-specific treatment timeline." />
        ) : loading || !plan ? (
          <LoadingState />
        ) : (
          <div className="relative mt-16">
            {/* Central spine (desktop) */}
            <div className="pointer-events-none absolute left-1/2 top-0 hidden h-full w-px -translate-x-1/2 md:block">
              <div className="absolute inset-0 bg-forest/15" />
              <motion.div
                className="absolute inset-x-0 top-0 origin-top"
                style={{
                  scaleY: fillSpring,
                  height: "100%",
                  background:
                    "linear-gradient(180deg, rgba(1,71,46,1) 0%, rgba(163,177,138,0.9) 60%, rgba(1,71,46,0.6) 100%)",
                  boxShadow: "0 0 12px 1px rgba(1,71,46,0.4)",
                }}
              />
            </div>

            {/* Left spine (mobile) */}
            <div className="pointer-events-none absolute left-4 top-0 h-full w-px md:hidden">
              <div className="absolute inset-0 bg-forest/15" />
              <motion.div
                className="absolute inset-x-0 top-0 origin-top"
                style={{
                  scaleY: fillSpring,
                  height: "100%",
                  background:
                    "linear-gradient(180deg, rgba(1,71,46,1) 0%, rgba(163,177,138,0.9) 60%, rgba(1,71,46,0.6) 100%)",
                  boxShadow: "0 0 8px 1px rgba(1,71,46,0.4)",
                }}
              />
            </div>

            <ol className="relative flex flex-col gap-10 pl-12 md:gap-12 md:pl-0">
              {plan.timeline.map((step, i) => (
                <TimelineNode key={i} step={step} index={i} />
              ))}
            </ol>
          </div>
        )}
      </div>
    </section>
  );
}

// =====================================================================
// Empty state + loading
// =====================================================================
function EmptyState({ message }: { message: string }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true }}
      transition={{ duration: 0.7, ease: EASE_PREMIUM }}
      className="mt-12 flex min-h-[18rem] flex-col items-center justify-center gap-4 rounded-[2.5rem] border border-forest/15 bg-cream/60 p-8 text-center backdrop-blur-md"
    >
      <div className="relative flex h-14 w-14 items-center justify-center">
        <motion.span
          className="absolute inset-0 rounded-full border border-forest/30"
          animate={{ scale: [1, 1.4], opacity: [0.7, 0] }}
          transition={{ duration: 2, repeat: Infinity, ease: "easeOut" }}
        />
        <Calendar className="h-6 w-6 text-forest" strokeWidth={2} />
      </div>
      <div>
        <p className="font-display text-2xl text-forest">Timeline pending</p>
        <p className="mt-2 max-w-sm text-sm text-forest/65">{message}</p>
      </div>
    </motion.div>
  );
}

function LoadingState() {
  return (
    <div className="mt-12 flex flex-col gap-6">
      {Array.from({ length: 4 }).map((_, i) => (
        <div
          key={i}
          className="ml-12 flex gap-4 rounded-[2rem] border border-forest/10 bg-cream/60 p-6 md:ml-0"
        >
          <div className="h-12 w-12 animate-pulse rounded-full bg-forest/15" />
          <div className="flex-1 space-y-2">
            <div className="h-4 w-24 animate-pulse rounded bg-forest/15" />
            <div className="h-6 w-48 animate-pulse rounded bg-forest/15" />
            <div className="h-3 w-full animate-pulse rounded bg-forest/10" />
            <div className="h-3 w-3/4 animate-pulse rounded bg-forest/10" />
          </div>
        </div>
      ))}
    </div>
  );
}

// =====================================================================
// Timeline node
// =====================================================================
function TimelineNode({ step, index }: { step: TimelineStep; index: number }) {
  const isLeft = index % 2 === 0;
  const isCurrent = index === 0;
  const isCompleted = false; // No tracking of step completion — always show as roadmap.

  return (
    <motion.li
      initial={{ opacity: 0, y: 50 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: "-15% 0px -15% 0px" }}
      transition={{ duration: 0.8, ease: EASE_PREMIUM }}
      className="relative md:grid md:grid-cols-2 md:gap-12"
    >
      {/* Node marker — desktop */}
      <div className="pointer-events-none absolute left-1/2 top-6 hidden -translate-x-1/2 md:block">
        <NodeMarker isCurrent={isCurrent} isCompleted={isCompleted} step={step} />
      </div>
      {/* Node marker — mobile */}
      <div className="pointer-events-none absolute left-4 top-6 -translate-x-1/2 md:hidden">
        <NodeMarker isCurrent={isCurrent} isCompleted={isCompleted} step={step} size="sm" />
      </div>

      {/* Card */}
      <motion.div
        whileHover={{ scale: 1.02, y: -3 }}
        transition={{ duration: 0.3, ease: EASE_PREMIUM }}
        className={`
          group relative rounded-[2rem] border p-6 backdrop-blur-md transition-shadow
          ${
            isCurrent
              ? "border-forest/40 bg-sage/60 shadow-[0_18px_40px_-15px_rgba(1,71,46,0.4)]"
              : isCompleted
              ? "border-moss/50 bg-moss/25"
              : "border-forest/15 bg-cream/70 hover:bg-cream"
          }
          ${isLeft ? "md:col-start-1" : "md:col-start-2"}
        `}
        style={{ transform: "translateZ(0)" }}
      >
        <div
          aria-hidden
          className="pointer-events-none absolute -inset-1 rounded-[2.2rem] opacity-0 blur-lg transition-opacity duration-500 group-hover:opacity-100"
          style={{
            background:
              "radial-gradient(60% 80% at 50% 0%, rgba(204,213,174,0.5), transparent 70%)",
          }}
        />

        <div className="relative z-10">
          {/* Day + status pill */}
          <div className="flex items-center justify-between">
            <span className="label-eyebrow text-forest/60">{step.dayLabel}</span>
            {isCurrent && (
              <motion.span
                animate={{ opacity: [1, 0.5, 1] }}
                transition={{ duration: 1.6, repeat: Infinity, ease: "easeInOut" }}
                className="inline-flex items-center gap-1.5 rounded-full bg-forest px-2.5 py-1 text-[9px] font-bold uppercase tracking-[0.2em] text-cream"
              >
                <span className="h-1.5 w-1.5 rounded-full bg-sage" />
                Now
              </motion.span>
            )}
            {isCompleted && (
              <span className="inline-flex items-center gap-1.5 rounded-full bg-moss/40 px-2.5 py-1 text-[9px] font-bold uppercase tracking-[0.2em] text-forest">
                <CheckCircle2 className="h-2.5 w-2.5" strokeWidth={2.5} />
                Done
              </span>
            )}
          </div>

          {/* Title with icon */}
          <div className="mt-3 flex items-center gap-3">
            <div
              className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${
                isCurrent
                  ? "bg-forest text-cream"
                  : isCompleted
                  ? "bg-moss text-forest"
                  : "bg-olive text-forest"
              }`}
            >
              <StepIcon step={step} />
            </div>
            <h3 className="font-display text-2xl text-forest sm:text-3xl">
              {step.title}
            </h3>
          </div>

          {/* Description */}
          <p className="mt-3 text-pretty text-sm text-forest/75 sm:text-base">
            {step.description}
          </p>

          {/* Medicine details grid */}
          {(step.medicine || step.dosage || step.bestTime || step.safety) && (
            <div className="mt-4 grid grid-cols-1 gap-2 rounded-2xl border border-forest/10 bg-forest/[0.03] p-4 sm:grid-cols-2">
              {step.medicine && (
                <Detail icon={FlaskConical} label="Medicine" value={step.medicine} />
              )}
              {step.dosage && (
                <Detail icon={Droplet} label="Dosage" value={step.dosage} />
              )}
              {step.bestTime && (
                <Detail
                  icon={step.bestTime === "Morning" ? Sun : step.bestTime === "Evening" ? Moon : Clock}
                  label="Best Time"
                  value={step.bestTime}
                />
              )}
              {step.safety && (
                <Detail icon={ShieldAlert} label="Safety" value={step.safety} />
              )}
            </div>
          )}

          {/* Expected result */}
          <div className="mt-4 flex items-start gap-2 rounded-2xl bg-moss/15 p-3">
            <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-forest" strokeWidth={2.5} />
            <div>
              <span className="label-eyebrow text-forest/70">Expected Result</span>
              <p className="mt-0.5 text-xs text-forest/80">{step.expectedResult}</p>
            </div>
          </div>

          {/* Step number */}
          <div className="mt-4 flex items-center justify-between border-t border-forest/10 pt-3">
            <span className="font-display text-moss text-lg">
              {String(index + 1).padStart(2, "0")}
            </span>
            {isCurrent && (
              <motion.span
                animate={{ x: [0, 4, 0] }}
                transition={{ duration: 1.6, repeat: Infinity, ease: "easeInOut" }}
                className="font-display text-forest/40"
              >
                →
              </motion.span>
            )}
          </div>
        </div>
      </motion.div>
    </motion.li>
  );
}

function Detail({
  icon: Icon,
  label,
  value,
}: {
  icon: React.ComponentType<{ className?: string; strokeWidth?: number }>;
  label: string;
  value: string;
}) {
  return (
    <div className="flex items-start gap-2">
      <Icon className="mt-0.5 h-3.5 w-3.5 shrink-0 text-forest/60" strokeWidth={2.5} />
      <div>
        <span className="block text-[9px] font-bold uppercase tracking-[0.15em] text-forest/55">
          {label}
        </span>
        <span className="block text-xs font-medium text-forest/85">{value}</span>
      </div>
    </div>
  );
}

function StepIcon({ step }: { step: TimelineStep }) {
  // Pick icon based on keywords in the title.
  const t = step.title.toLowerCase();
  if (t.includes("spray") || t.includes("neem") || t.includes("sulfur") || t.includes("mancozeb") || t.includes("copper") || t.includes("captan") || t.includes("apply")) {
    return <FlaskConical className="h-5 w-5" strokeWidth={2.2} />;
  }
  if (t.includes("inspect") || t.includes("scan") || t.includes("re-scan")) {
    return <Search className="h-5 w-5" strokeWidth={2.2} />;
  }
  if (t.includes("recover") || t.includes("healthy")) {
    return <CheckCircle2 className="h-5 w-5" strokeWidth={2.2} />;
  }
  return <Leaf className="h-5 w-5" strokeWidth={2.2} />;
}

function NodeMarker({
  isCurrent,
  isCompleted,
  step,
  size = "md",
}: {
  isCurrent: boolean;
  isCompleted: boolean;
  step: TimelineStep;
  size?: "sm" | "md";
}) {
  const dimClass = size === "sm" ? "h-8 w-8" : "h-10 w-10";
  const Icon = (() => {
    const t = step.title.toLowerCase();
    if (t.includes("spray") || t.includes("apply")) return FlaskConical;
    if (t.includes("inspect") || t.includes("scan")) return Search;
    if (t.includes("recover") || t.includes("healthy")) return CheckCircle2;
    return Leaf;
  })();
  return (
    <div className={`relative flex ${dimClass} items-center justify-center`}>
      {isCurrent && (
        <>
          <motion.span
            className="absolute inset-0 rounded-full border-2 border-forest"
            animate={{ scale: [1, 1.8], opacity: [0.7, 0] }}
            transition={{ duration: 1.8, repeat: Infinity, ease: "easeOut" }}
          />
          <motion.span
            className="absolute inset-0 rounded-full border-2 border-forest"
            animate={{ scale: [1, 1.8], opacity: [0.7, 0] }}
            transition={{ duration: 1.8, repeat: Infinity, ease: "easeOut", delay: 0.6 }}
          />
        </>
      )}
      <div
        className={`relative flex items-center justify-center rounded-full ${dimClass} ${
          isCurrent
            ? "bg-forest text-cream"
            : isCompleted
            ? "bg-moss text-forest"
            : "bg-cream/90 text-forest/70 border border-forest/25"
        }`}
        style={{
          boxShadow: isCurrent
            ? "0 0 18px 3px rgba(1,71,46,0.6)"
            : isCompleted
            ? "0 0 10px 2px rgba(163,177,138,0.5)"
            : "0 0 6px 1px rgba(1,71,46,0.15)",
        }}
      >
        <Icon className={size === "sm" ? "h-4 w-4" : "h-5 w-5"} strokeWidth={2.4} />
      </div>
    </div>
  );
}
