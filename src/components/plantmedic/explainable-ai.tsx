"use client";

/**
 * Section — Explainable AI (Task 7 — Pixel-perfect alignment + medical controls)
 * =====================================================================================
 * Premium medical-imaging-style interpretability panel. Displays:
 *   - The original uploaded leaf image AND the Grad-CAM heatmap (both PNG,
 *     identical dimensions, returned by the PyTorch CV pipeline).
 *   - **Pixel-perfect alignment** — both images render inside the EXACT same
 *     `aspect-square` container with `object-contain`, so highlighted regions
 *     always line up. NEVER `object-cover` / `object-fill`.
 *   - **View Mode toggle** — `Original | Grad-CAM | Side-by-Side`.
 *       · Switching Original ↔ Grad-CAM only swaps the src; ZERO layout shift.
 *       · Side-by-Side shows both viewports next to each other on desktop
 *         (stacked on mobile).
 *   - **Opacity slider ("Overlay Intensity")** — 0%..100% transparency for
 *     the heatmap overlay. 0% = pure original, 100% = full heatmap.
 *   - **Blink Comparison mode** — alternates between Original and Grad-CAM
 *     every 500 ms via setInterval, with a "Blinking…" indicator.
 *   - **Color legend** — High (red) / Medium (yellow) / Low (green) chips.
 *   - Real attention-zone markers from `result.attentionZones` overlaid on
 *     any heatmap-visible viewport (medical-imaging crosshair feel).
 *   - Detected disease, plant name, scientific name, confidence ring,
 *     severity, affected-area % (real Python CV estimate).
 *   - AI natural-language explanation (`/api/explainable`) + "Model focus"
 *     tagline composed from real `result.symptoms` + `result.diseaseName`.
 *   - Severity meter (Mild / Moderate / Severe) with affected-area %.
 *
 * Stays in sync with the diagnosis context — automatically re-fetches the
 * explanation when a new diagnosis completes (`diagnosisNonce`).
 *
 * Design rules honoured (UNCHANGED):
 *   - Palette: forest #01472e, sage #ccd5ae, olive #e9edc9, cream #fefae0,
 *     moss #a3b18a (plus the existing severity accent colours).
 *   - Premium glassmorphism: backdrop-blur-xl, rounded-[2rem], border-cream/15.
 *   - Framer Motion whileInView reveal on every card; smooth AnimatePresence
 *     transitions for the slider / blink indicator.
 *   - Lucide icons exclusively.
 *   - Mobile-first: Side-by-Side collapses to stacked on small screens.
 */

import { useEffect, useRef, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  Brain,
  Sparkles,
  Activity,
  AlertTriangle,
  CheckCircle2,
  Microscope,
  TrendingUp,
  Flame,
  Crosshair,
  Image as ImageIcon,
  Columns2,
  Layers,
  Zap,
} from "lucide-react";
import { useDiagnosis } from "./diagnosis-context";
import type { DetectionResult } from "@/lib/types";

const EASE_PREMIUM = [0.16, 1, 0.3, 1] as const;

type ViewMode = "original" | "gradcam" | "side-by-side";

/** Raw attention zone from the Python CV service (Grad-CAM). */
interface AttentionZone {
  x: number; // 0..100 percentage (horizontal centre)
  y: number; // 0..100 percentage (vertical centre)
  intensity: number; // 0..1
}

interface Explanation {
  aiExplanation: string;
  attentionZones: AttentionZone[];
  affectedAreaPercent: number;
  visualSymptoms: string[];
  severityScore: number;
}

export function ExplainableAI() {
  const { result, image, hasDiagnosis, diagnosisNonce } = useDiagnosis();
  const [explanation, setExplanation] = useState<Explanation | null>(null);
  const [loading, setLoading] = useState(false);
  const requestedForRef = useRef<number>(-1);

  useEffect(() => {
    if (!hasDiagnosis || !result || !image) return;
    if (requestedForRef.current === diagnosisNonce) return;
    requestedForRef.current = diagnosisNonce;

    let cancelled = false;
    const controller = new AbortController();
    // Defer setLoading to avoid the synchronous-setState-in-effect pattern.
    Promise.resolve().then(() => {
      if (!cancelled) {
        setLoading(true);
        setExplanation(null);
      }
    });

    fetch("/api/explainable", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ result, image }),
      signal: controller.signal,
    })
      .then((r) => r.json())
      .then((data) => {
        if (!cancelled && data.success) {
          setExplanation(data.explanation);
          setLoading(false);
        }
      })
      .catch(() => {});

    return () => {
      cancelled = true;
      controller.abort();
    };
  }, [hasDiagnosis, result, image, diagnosisNonce]);

  // Section only renders when a diagnosis exists — task requirement.
  if (!hasDiagnosis || !result) return null;

  // The backend now returns BOTH images at identical dimensions (PNG, same
  // width × height as the original). Prefer `result.originalImage` (which is
  // guaranteed pixel-aligned with `result.gradcamImage`); fall back to the
  // uploaded `image` data URL if the backend didn't include it.
  const originalSrc = result.originalImage || image || "";
  const heatmapSrc = result.gradcamImage || "";
  const hasHeatmap = !!heatmapSrc;
  const attentionZones = Array.isArray(result.attentionZones)
    ? result.attentionZones
    : [];

  return (
    <section
      id="explainable"
      className="relative -mt-[3rem] rounded-t-[5rem] bg-forest px-5 pb-24 pt-16 text-cream sm:px-8 sm:pt-24"
    >
      {/* Ambient glow */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 overflow-hidden rounded-t-[5rem]"
        style={{
          background:
            "radial-gradient(80% 60% at 20% 0%, rgba(204,213,174,0.12), transparent 60%), radial-gradient(60% 50% at 90% 100%, rgba(163,177,138,0.10), transparent 60%)",
        }}
      />
      <div className="relative z-10 mx-auto max-w-7xl">
        {/* Heading */}
        <div className="flex flex-col items-start justify-between gap-6 sm:flex-row sm:items-end">
          <div>
            <span className="pm-reveal label-eyebrow block text-sage/70">
              Model Interpretability — Live
            </span>
            <h2
              className="pm-reveal font-display mt-3 text-cream"
              style={{
                fontSize: "clamp(2.5rem, 11vw, 10rem)",
                lineHeight: 0.8,
                letterSpacing: "-0.05em",
              }}
            >
              Why did AI
              <br />
              predict this?
            </h2>
          </div>
          <p className="pm-reveal max-w-sm text-pretty text-sm text-cream/70 sm:text-right sm:text-base">
            A real Grad-CAM heatmap straight from the PyTorch classifier —
            showing exactly which leaf regions drove the decision, with a
            natural-language explanation you can trust.
          </p>
        </div>

        {/* Body */}
        <div className="pm-reveal mt-12 grid grid-cols-1 gap-6 lg:grid-cols-2">
          {/* LEFT — original leaf + real Grad-CAM heatmap with medical controls */}
          <AttentionCard
            originalSrc={originalSrc}
            heatmapSrc={heatmapSrc}
            attentionZones={attentionZones}
            hasHeatmap={hasHeatmap}
          />

          {/* RIGHT — diagnosis summary + AI explanation + severity meter */}
          <div className="flex flex-col gap-6">
            <DiagnosisSummaryCard result={result} explanation={explanation} />
            <AIExplanationCard
              result={result}
              explanation={explanation}
              loading={loading}
            />
            <SeverityMeterCard
              result={result}
              explanation={explanation}
              loading={loading}
            />
          </div>
        </div>
      </div>
    </section>
  );
}

// =====================================================================
// LEFT — Attention card with pixel-perfect image alignment +
//        medical-imaging controls (view mode, opacity, blink, legend)
// =====================================================================
function AttentionCard({
  originalSrc,
  heatmapSrc,
  attentionZones,
  hasHeatmap,
}: {
  originalSrc: string;
  heatmapSrc: string;
  attentionZones: AttentionZone[];
  hasHeatmap: boolean;
}) {
  // View mode: which image(s) to show.
  const [viewMode, setViewMode] = useState<ViewMode>("gradcam");
  // Overlay intensity slider value (0..100). Applies to the heatmap overlay
  // layer in Grad-CAM mode and the right panel in Side-by-Side mode.
  const [opacity, setOpacity] = useState(70);
  // Blink-comparison mode — alternates between Original and Grad-CAM every 500 ms.
  const [blink, setBlink] = useState(false);
  // Monotonic tick counter — incremented every 500 ms while `blink` is on.
  // `blinkShowHeatmap` is DERIVED from the parity of this counter, so the
  // effect body never calls setState synchronously (lint-safe).
  const [blinkTick, setBlinkTick] = useState(0);

  // Blink interval — increments blinkTick every 500 ms while blink is on.
  // setState here is called inside a setInterval callback (not synchronously
  // in the effect body), which is the correct pattern for timers.
  useEffect(() => {
    if (!blink) return;
    const id = setInterval(() => {
      setBlinkTick((t) => t + 1);
    }, 500);
    return () => clearInterval(id);
  }, [blink]);

  // Derived: even tick → show heatmap layer, odd tick → hide it.
  const blinkShowHeatmap = blinkTick % 2 === 0;

  // Switch view mode. When entering Original view, stop blink first (there's
  // no heatmap to blink). Doing this in the click handler (not in an effect)
  // keeps state transitions explicit and lint-clean.
  const changeViewMode = (mode: ViewMode) => {
    if (mode === "original" && blink) setBlink(false);
    setViewMode(mode);
  };

  const sliderOpacity = opacity / 100; // 0..1

  // Effective overlay opacity for the single-viewport Grad-CAM mode.
  const gradcamOverlayOpacity = blink
    ? blinkShowHeatmap
      ? sliderOpacity
      : 0
    : sliderOpacity;

  // Effective overlay opacity for the right panel of Side-by-Side mode.
  const sideBySideHeatmapOpacity = blink
    ? blinkShowHeatmap
      ? sliderOpacity
      : 0
    : sliderOpacity;

  const blinkDisabled = viewMode === "original" || !hasHeatmap;

  return (
    <motion.div
      initial={{ opacity: 0, y: 30 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.2 }}
      transition={{ duration: 0.8, ease: EASE_PREMIUM }}
      className="relative overflow-hidden rounded-[2.5rem] border border-cream/15 bg-cream/[0.04] backdrop-blur-xl"
    >
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-cream/10 px-5 py-4 sm:px-7">
        <div className="flex items-center gap-2">
          <Microscope className="h-4 w-4 text-sage" strokeWidth={2.5} />
          <span className="label-eyebrow text-sage/80">
            Grad-CAM Attention Map
          </span>
        </div>
        <div className="inline-flex items-center gap-1.5 rounded-full border border-sage/30 bg-sage/10 px-3 py-1.5">
          <motion.span
            className="h-1.5 w-1.5 rounded-full bg-sage"
            animate={{ opacity: [1, 0.35, 1] }}
            transition={{ duration: 1.6, repeat: Infinity, ease: "easeInOut" }}
          />
          <span className="text-[10px] font-bold uppercase tracking-[0.18em] text-sage">
            {hasHeatmap ? "Real model output" : "Awaiting heatmap"}
          </span>
        </div>
      </div>

      {/* Controls row — View-mode segmented control + Blink-comparison toggle */}
      <div className="flex flex-wrap items-center gap-3 border-b border-cream/10 px-5 py-4 sm:px-7">
        {/* View-mode segmented control */}
        <div
          role="tablist"
          aria-label="Image view mode"
          className="inline-flex items-center gap-1 rounded-full border border-cream/15 bg-cream/[0.03] p-1"
        >
          <ViewModeButton
            active={viewMode === "original"}
            onClick={() => changeViewMode("original")}
            icon={<ImageIcon className="h-3.5 w-3.5" strokeWidth={2.4} />}
            label="Original"
          />
          <ViewModeButton
            active={viewMode === "gradcam"}
            onClick={() => changeViewMode("gradcam")}
            icon={<Flame className="h-3.5 w-3.5" strokeWidth={2.4} />}
            label="Grad-CAM"
          />
          <ViewModeButton
            active={viewMode === "side-by-side"}
            onClick={() => changeViewMode("side-by-side")}
            icon={<Columns2 className="h-3.5 w-3.5" strokeWidth={2.4} />}
            label="Side-by-Side"
          />
        </div>

        {/* Blink-comparison toggle */}
        <button
          type="button"
          onClick={() => setBlink((b) => !b)}
          disabled={blinkDisabled}
          aria-pressed={blink}
          className={`inline-flex items-center gap-2 rounded-full border px-3.5 py-2 text-[10px] font-bold uppercase tracking-[0.18em] transition-all disabled:cursor-not-allowed disabled:opacity-40 ${
            blink
              ? "border-sage/50 bg-sage/20 text-sage shadow-[0_0_14px_rgba(204,213,174,0.35)]"
              : "border-cream/15 bg-cream/[0.03] text-cream/70 hover:border-sage/40 hover:text-sage"
          }`}
        >
          <Zap
            className="h-3.5 w-3.5"
            strokeWidth={2.4}
            style={blink ? { animation: "pm-blink-zap 1s ease-in-out infinite" } : undefined}
          />
          {blink ? "Blinking…" : "Blink Comparison"}
        </button>
      </div>

      {/* Image display area */}
      <div className="p-3 sm:p-4">
        {viewMode === "side-by-side" ? (
          // Side-by-Side — two viewports; stacked on mobile.
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 sm:gap-4">
            <LabeledViewport
              label="Original"
              icon={<ImageIcon className="h-3 w-3" strokeWidth={2.5} />}
              originalSrc={originalSrc}
              heatmapSrc={heatmapSrc}
              overlayOpacity={0}
              showMarkers={false}
              loading={!originalSrc}
              attentionZones={attentionZones}
            />
            <LabeledViewport
              label="Grad-CAM heatmap"
              icon={<Flame className="h-3 w-3" strokeWidth={2.5} />}
              originalSrc={originalSrc}
              heatmapSrc={heatmapSrc}
              overlayOpacity={sideBySideHeatmapOpacity}
              showMarkers={true}
              loading={!hasHeatmap}
              attentionZones={attentionZones}
            />
          </div>
        ) : (
          // Single viewport — switching Original ↔ Grad-CAM only changes the
          // overlay opacity (and the label/icon). The container CSS is
          // IDENTICAL so there is ZERO positional/zoom/crop shift.
          <LabeledViewport
            label={viewMode === "original" ? "Original" : "Grad-CAM heatmap"}
            icon={
              viewMode === "original" ? (
                <ImageIcon className="h-3 w-3" strokeWidth={2.5} />
              ) : (
                <Flame className="h-3 w-3" strokeWidth={2.5} />
              )
            }
            originalSrc={originalSrc}
            heatmapSrc={heatmapSrc}
            overlayOpacity={viewMode === "original" ? 0 : gradcamOverlayOpacity}
            showMarkers={viewMode === "gradcam"}
            loading={viewMode === "gradcam" && !hasHeatmap}
            attentionZones={attentionZones}
          />
        )}
      </div>

      {/* Opacity slider — only in Grad-CAM or Side-by-Side mode */}
      <AnimatePresence initial={false}>
        {viewMode !== "original" && (
          <motion.div
            key="opacity-slider"
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={{ opacity: 0, height: 0 }}
            transition={{ duration: 0.4, ease: EASE_PREMIUM }}
            className="overflow-hidden border-t border-cream/10"
          >
            <div className="px-5 py-4 sm:px-7">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Layers className="h-3.5 w-3.5 text-sage" strokeWidth={2.5} />
                  <span className="label-eyebrow text-sage/80">
                    Overlay Intensity
                  </span>
                </div>
                <span className="font-display text-sm text-cream">
                  {opacity}%
                </span>
              </div>
              <div className="mt-3 flex items-center gap-3">
                <span className="text-[10px] font-bold uppercase tracking-[0.18em] text-cream/55">
                  0%
                </span>
                <input
                  type="range"
                  min={0}
                  max={100}
                  step={1}
                  value={opacity}
                  onChange={(e) => setOpacity(Number(e.target.value))}
                  disabled={blink}
                  aria-label="Overlay Intensity"
                  className="pm-range flex-1"
                  style={
                    {
                      // Reflect slider progress through a CSS var the
                      // .pm-range thumb/track uses for the filled portion.
                      "--pm-range-progress": `${opacity}%`,
                    } as React.CSSProperties
                  }
                />
                <span className="text-[10px] font-bold uppercase tracking-[0.18em] text-cream/55">
                  100%
                </span>
              </div>
              {blink && (
                <p className="mt-2 text-[10px] font-bold uppercase tracking-[0.18em] text-sage/80">
                  Slider locked while blinking — stop Blink Comparison to
                  adjust.
                </p>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Color legend */}
      <div className="border-t border-cream/10 px-5 py-4 sm:px-7">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <span className="text-[10px] font-bold uppercase tracking-[0.2em] text-cream/70">
            Attention Legend
          </span>
          <div className="flex flex-wrap items-center gap-2">
            <LegendChip color="#dc2626" label="High AI Attention" />
            <LegendChip color="#facc15" label="Medium Attention" />
            <LegendChip color="#4ade80" label="Low Attention" />
          </div>
        </div>
      </div>
    </motion.div>
  );
}

/** One segmented-control button — for Original | Grad-CAM | Side-by-Side. */
function ViewModeButton({
  active,
  onClick,
  icon,
  label,
}: {
  active: boolean;
  onClick: () => void;
  icon: React.ReactNode;
  label: string;
}) {
  return (
    <button
      type="button"
      role="tab"
      aria-selected={active}
      onClick={onClick}
      className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-[10px] font-bold uppercase tracking-[0.16em] transition-all ${
        active
          ? "bg-sage text-forest shadow-[0_0_12px_rgba(204,213,174,0.4)]"
          : "text-cream/70 hover:text-cream"
      }`}
    >
      {icon}
      {label}
    </button>
  );
}

/** A small chip for the color legend. */
function LegendChip({
  color,
  label,
}: {
  color: string;
  label: string;
}) {
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full border border-cream/15 bg-cream/[0.04] px-2.5 py-1 text-[9px] font-bold uppercase tracking-[0.14em] text-cream/80">
      <span
        className="h-2 w-2 rounded-full"
        style={{ background: color, boxShadow: `0 0 6px ${color}80` }}
      />
      {label}
    </span>
  );
}

// =====================================================================
// LabeledViewport — the single pixel-perfect image container.
//   - Always renders the EXACT same `aspect-square` container with
//     `object-contain`. NEVER `object-cover` or `object-fill`.
//   - Original image as base layer (opacity 1, always visible).
//   - Heatmap image as overlay layer (opacity = overlayOpacity prop, 0..1).
//   - Dark cream/forest background so transparent images are visible.
//   - Optional attention-zone markers overlay (medical crosshair feel).
//   - Loading overlay when the heatmap is still generating.
//
// Because both layers use IDENTICAL CSS (absolute inset-0 + h-full w-full +
// object-contain), the heatmap highlights ALWAYS line up with the original
// image — zero positional/zoom/crop drift when switching modes.
// =====================================================================
function LabeledViewport({
  originalSrc,
  heatmapSrc,
  overlayOpacity,
  showMarkers,
  loading,
  attentionZones,
  label,
  icon,
}: {
  originalSrc: string;
  heatmapSrc: string;
  overlayOpacity: number; // 0..1
  showMarkers: boolean;
  loading: boolean;
  attentionZones: AttentionZone[];
  label: string;
  icon: React.ReactNode;
}) {
  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.97 }}
      whileInView={{ opacity: 1, scale: 1 }}
      viewport={{ once: true, amount: 0.2 }}
      transition={{ duration: 0.7, ease: EASE_PREMIUM }}
      className="relative aspect-square w-full overflow-hidden rounded-[1.5rem] border border-cream/10 bg-[#02110a]"
    >
      {/* Original image — base layer (always visible, opacity 1) */}
      {originalSrc ? (
        <img
          src={originalSrc}
          alt={label}
          className="absolute inset-0 h-full w-full object-contain"
          draggable={false}
        />
      ) : (
        <div className="absolute inset-0 bg-forest/40" />
      )}

      {/* Heatmap overlay layer — opacity controlled by parent */}
      {heatmapSrc ? (
        <img
          src={heatmapSrc}
          alt=""
          aria-hidden
          className="absolute inset-0 h-full w-full object-contain"
          style={{ opacity: overlayOpacity }}
          draggable={false}
        />
      ) : null}

      {/* Label badge */}
      <div className="absolute left-3 top-3 inline-flex items-center gap-1.5 rounded-full border border-cream/15 bg-forest/70 px-3 py-1.5 backdrop-blur-md">
        {icon}
        <span className="text-[9px] font-bold uppercase tracking-[0.18em] text-cream/90">
          {label}
        </span>
      </div>

      {/* Real attention-zone markers — only on heatmap-visible viewports */}
      <AnimatePresence>
        {showMarkers &&
          attentionZones.map((zone, i) => (
            <AttentionZoneMarker key={`zone-${i}`} zone={zone} index={i} />
          ))}
      </AnimatePresence>

      {/* Loading overlay (heatmap still generating) */}
      <AnimatePresence>
        {loading && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-forest/60 backdrop-blur-md"
          >
            <motion.div
              className="h-11 w-11 rounded-full border-2 border-sage/30"
              style={{ borderTopColor: "rgba(204,213,174,1)" }}
              animate={{ rotate: 360 }}
              transition={{ duration: 1.4, repeat: Infinity, ease: "linear" }}
            />
            <p className="label-eyebrow text-sage/80">Rendering heatmap…</p>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
}

/** A single pulsing attention marker drawn at (x%, y%) — intensity controls size + glow. */
function AttentionZoneMarker({
  zone,
  index,
}: {
  zone: AttentionZone;
  index: number;
}) {
  const intensity = Math.max(0.25, Math.min(1, zone.intensity ?? 0.7));
  // Marker footprint scales with intensity: 36px (low) → 72px (high).
  const ringSize = 36 + intensity * 36;
  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.4 }}
      whileInView={{ opacity: 1, scale: 1 }}
      viewport={{ once: true, amount: 0.2 }}
      transition={{
        duration: 0.6,
        delay: 0.25 + index * 0.15,
        ease: EASE_PREMIUM,
      }}
      className="absolute z-10"
      style={{
        left: `${zone.x}%`,
        top: `${zone.y}%`,
        transform: "translate(-50%, -50%)",
      }}
    >
      {/* Pulsing outer ring — size + opacity driven by intensity */}
      <motion.span
        className="absolute rounded-full border-2"
        style={{
          width: ringSize,
          height: ringSize,
          left: -ringSize / 2,
          top: -ringSize / 2,
          borderColor: `rgba(230,184,184,${0.55 + intensity * 0.4})`,
          boxShadow: `0 0 14px 2px rgba(220,38,38,${intensity * 0.45})`,
        }}
        animate={{
          scale: [1, 1.32, 1],
          opacity: [0.95, 0.35, 0.95],
        }}
        transition={{
          duration: 2 + index * 0.3,
          repeat: Infinity,
          ease: "easeInOut",
        }}
      />
      {/* Center dot */}
      <span
        className="absolute rounded-full"
        style={{
          width: 10,
          height: 10,
          left: -5,
          top: -5,
          background: `rgba(220,38,38,${0.7 + intensity * 0.3})`,
          boxShadow: `0 0 10px 2px rgba(220,38,38,${intensity * 0.7})`,
        }}
      />
      {/* Intensity label badge */}
      <motion.span
        initial={{ opacity: 0, y: -3 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true, amount: 0.2 }}
        transition={{ duration: 0.4, delay: 0.45 + index * 0.15 }}
        className="absolute whitespace-nowrap rounded-md bg-[#e6b8b8]/95 px-1.5 py-0.5 text-[8px] font-bold uppercase tracking-[0.15em] text-[#5a1212] shadow-sm"
        style={{ left: ringSize / 2 + 3, top: -7 }}
      >
        Zone {index + 1} · {Math.round(intensity * 100)}%
      </motion.span>
    </motion.div>
  );
}

// =====================================================================
// RIGHT — diagnosis summary card
// =====================================================================
function DiagnosisSummaryCard({
  result,
  explanation,
}: {
  result: DetectionResult;
  explanation: Explanation | null;
}) {
  const healthy = result.diseaseName === "Healthy";
  const affected =
    typeof result.affectedAreaPercent === "number"
      ? result.affectedAreaPercent
      : explanation?.affectedAreaPercent ?? 0;
  return (
    <motion.div
      initial={{ opacity: 0, y: 30 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.2 }}
      transition={{ duration: 0.8, delay: 0.1, ease: EASE_PREMIUM }}
      className="rounded-[2rem] border border-cream/15 bg-cream/[0.04] p-6 backdrop-blur-xl sm:p-7"
    >
      <div className="flex items-center justify-between">
        <span className="label-eyebrow text-sage/70">Detected Disease</span>
        <span
          className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[9px] font-bold uppercase tracking-[0.2em] ${
            healthy
              ? "border-sage/40 bg-sage/15 text-sage"
              : "border-[#e6b8b8]/40 bg-[#e6b8b8]/15 text-[#e6b8b8]"
          }`}
        >
          {healthy ? (
            <CheckCircle2 className="h-2.5 w-2.5" strokeWidth={2.5} />
          ) : (
            <AlertTriangle className="h-2.5 w-2.5" strokeWidth={2.5} />
          )}
          {result.severity}
        </span>
      </div>
      <h3
        className="font-display mt-3 text-cream"
        style={{
          fontSize: "clamp(1.8rem, 5vw, 3rem)",
          lineHeight: 0.85,
          letterSpacing: "-0.04em",
        }}
      >
        {result.diseaseName}
      </h3>

      {/* Plant name + scientific name */}
      <div className="mt-2 flex flex-wrap items-baseline gap-x-3 gap-y-1 text-xs uppercase tracking-[0.2em] text-cream/55">
        <span>{result.plantName || result.plantType}</span>
        {result.scientificName ? (
          <span className="italic normal-case tracking-normal text-cream/45">
            {result.scientificName}
          </span>
        ) : null}
      </div>

      {/* Confidence + severity row */}
      <div className="mt-5 grid grid-cols-2 gap-4">
        <div className="flex items-center gap-3">
          <ConfidenceRing value={result.confidence} />
          <div>
            <span className="label-eyebrow text-sage/70">Confidence</span>
            <p className="font-display text-xl text-cream">{result.confidence}%</p>
          </div>
        </div>
        <div className="flex items-center gap-3">
          <div className="flex h-14 w-14 items-center justify-center rounded-full border border-cream/15 bg-cream/[0.04]">
            <Activity className="h-5 w-5 text-sage" strokeWidth={2.4} />
          </div>
          <div>
            <span className="label-eyebrow text-sage/70">Severity</span>
            <p className="font-display text-xl capitalize text-cream">{result.severity}</p>
          </div>
        </div>
      </div>

      {/* Affected-area quick stat — real Python CV estimate */}
      <div className="mt-5 flex items-center justify-between rounded-2xl border border-cream/10 bg-cream/[0.03] p-4">
        <div>
          <span className="label-eyebrow text-sage/70">Affected Leaf Area</span>
          <p className="mt-1 text-[11px] text-cream/55">
            Estimated by the Grad-CAM activation mask
          </p>
        </div>
        <span className="font-display text-3xl text-cream">
          {typeof result.affectedAreaPercent === "number"
            ? `${affected.toFixed(1)}%`
            : "—"}
        </span>
      </div>

      {/* Visual symptoms */}
      {explanation?.visualSymptoms?.length ? (
        <div className="mt-5">
          <span className="label-eyebrow text-sage/70">Visual Symptoms</span>
          <div className="mt-2 flex flex-wrap gap-2">
            {explanation.visualSymptoms.map((s, i) => (
              <motion.span
                key={s}
                initial={{ opacity: 0, y: 6 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.3 }}
                transition={{ duration: 0.4, delay: 0.2 + i * 0.07, ease: EASE_PREMIUM }}
                className="inline-flex items-center gap-1.5 rounded-full border border-sage/30 bg-sage/10 px-3 py-1.5 text-[10px] font-bold uppercase tracking-[0.15em] text-sage"
              >
                <span className="h-1.5 w-1.5 rounded-full bg-sage" />
                {s}
              </motion.span>
            ))}
          </div>
        </div>
      ) : null}
    </motion.div>
  );
}

function ConfidenceRing({ value }: { value: number }) {
  const r = 24;
  const c = 2 * Math.PI * r;
  const offset = c - (Math.max(0, Math.min(100, value)) / 100) * c;
  return (
    <div className="relative h-14 w-14 shrink-0">
      <svg className="absolute inset-0 -rotate-90" viewBox="0 0 56 56">
        <circle cx="28" cy="28" r={r} fill="none" stroke="rgba(204,213,174,0.15)" strokeWidth="3" />
        <motion.circle
          cx="28"
          cy="28"
          r={r}
          fill="none"
          stroke="#ccd5ae"
          strokeWidth="3"
          strokeLinecap="round"
          strokeDasharray={c}
          initial={{ strokeDashoffset: c }}
          whileInView={{ strokeDashoffset: offset }}
          viewport={{ once: true, amount: 0.3 }}
          transition={{ duration: 1.4, ease: EASE_PREMIUM }}
          style={{ filter: "drop-shadow(0 0 4px rgba(204,213,174,0.6))" }}
        />
      </svg>
      <div className="absolute inset-0 flex items-center justify-center">
        <span className="font-display text-sm text-cream">{value}</span>
      </div>
    </div>
  );
}

// =====================================================================
// RIGHT — AI explanation card (natural language)
//   - Main paragraph comes from /api/explainable (deterministic).
//   - "Model focus" tagline composed from real result.symptoms +
//     result.diseaseName ("The model focused on [symptoms] because they
//     are the strongest indicators of [diseaseName].").
// =====================================================================
function AIExplanationCard({
  result,
  explanation,
  loading,
}: {
  result: DetectionResult;
  explanation: Explanation | null;
  loading: boolean;
}) {
  // Compose the "model focus" tagline from real detected symptoms.
  const symptoms = Array.isArray(result.symptoms)
    ? result.symptoms.filter(Boolean)
    : [];
  const focusSymptoms =
    symptoms.length >= 2
      ? `${symptoms[0]} and ${symptoms[1]}`
      : symptoms.length === 1
        ? symptoms[0]
        : "the visible leaf patterns";
  const modelFocus = `The model focused on ${focusSymptoms} because they are the strongest indicators of ${result.diseaseName}.`;

  return (
    <motion.div
      initial={{ opacity: 0, y: 30 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.2 }}
      transition={{ duration: 0.8, delay: 0.2, ease: EASE_PREMIUM }}
      className="rounded-[2rem] border border-cream/15 bg-cream/[0.04] p-6 backdrop-blur-xl sm:p-7"
    >
      <div className="flex items-center gap-2">
        <Sparkles className="h-4 w-4 text-sage" strokeWidth={2.5} />
        <span className="label-eyebrow text-sage/70">AI Explanation</span>
      </div>

      <div className="mt-4 min-h-[5rem]">
        <AnimatePresence mode="wait">
          {loading || !explanation ? (
            <motion.div
              key="loading"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="space-y-2"
            >
              {[100, 92, 80].map((w, i) => (
                <div
                  key={i}
                  className="h-3 rounded-full bg-cream/10"
                  style={{ width: `${w}%` }}
                />
              ))}
            </motion.div>
          ) : (
            <motion.div
              key="text"
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.6, ease: EASE_PREMIUM }}
            >
              <p className="text-pretty text-sm leading-relaxed text-cream/85 sm:text-base">
                <Brain
                  className="mr-1.5 inline h-4 w-4 -translate-y-0.5 text-sage"
                  strokeWidth={2.4}
                />
                {explanation.aiExplanation}
              </p>

              {/* Model focus tagline — composed from real symptoms + diseaseName */}
              <motion.div
                initial={{ opacity: 0, y: 6 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.3 }}
                transition={{ duration: 0.5, delay: 0.3, ease: EASE_PREMIUM }}
                className="mt-4 flex items-start gap-2.5 rounded-2xl border border-sage/20 bg-sage/[0.06] p-3.5"
              >
                <Crosshair
                  className="mt-0.5 h-4 w-4 shrink-0 text-sage"
                  strokeWidth={2.5}
                />
                <p className="text-[12px] leading-relaxed text-cream/80 sm:text-[13px]">
                  {modelFocus}
                </p>
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </motion.div>
  );
}

// =====================================================================
// RIGHT — severity meter — uses real result.affectedAreaPercent
// =====================================================================
function SeverityMeterCard({
  result,
  explanation,
  loading,
}: {
  result: DetectionResult;
  explanation: Explanation | null;
  loading: boolean;
}) {
  const healthy = result.diseaseName === "Healthy";
  const sev = result.severity;
  // Prefer the real Python CV affected-area %, then the explanation's, then 0.
  const affected =
    typeof result.affectedAreaPercent === "number"
      ? result.affectedAreaPercent
      : explanation?.affectedAreaPercent ?? 0;

  const meter: { label: string; key: typeof sev; color: string; range: [number, number] }[] = [
    { label: "Mild", key: "low", color: "#16a34a", range: [0, 25] },
    { label: "Moderate", key: "moderate", color: "#ca8a04", range: [25, 60] },
    { label: "Severe", key: "high", color: "#dc2626", range: [60, 100] },
  ];

  return (
    <motion.div
      initial={{ opacity: 0, y: 30 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.2 }}
      transition={{ duration: 0.8, delay: 0.3, ease: EASE_PREMIUM }}
      className="rounded-[2rem] border border-cream/15 bg-cream/[0.04] p-6 backdrop-blur-xl sm:p-7"
    >
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <TrendingUp className="h-4 w-4 text-sage" strokeWidth={2.5} />
          <span className="label-eyebrow text-sage/70">Severity Meter</span>
        </div>
        <span
          className="rounded-full px-3 py-1 text-[9px] font-bold uppercase tracking-[0.2em]"
          style={{
            color: healthy ? "#16a34a" : sev === "low" ? "#16a34a" : sev === "moderate" ? "#ca8a04" : "#dc2626",
            background: healthy
              ? "rgba(22,163,74,0.15)"
              : sev === "low"
              ? "rgba(22,163,74,0.15)"
              : sev === "moderate"
              ? "rgba(202,138,4,0.15)"
              : "rgba(220,38,38,0.15)",
          }}
        >
          {healthy ? "Healthy" : sev === "critical" ? "Critical" : sev === "high" ? "Severe" : sev === "moderate" ? "Moderate" : "Mild"}
        </span>
      </div>

      {/* Segmented meter */}
      <div className="mt-5 grid grid-cols-3 gap-2">
        {meter.map((m, i) => {
          const isActive = healthy ? i === 0 : sev === m.key || (sev === "critical" && m.key === "high");
          return (
            <motion.div
              key={m.label}
              initial={{ opacity: 0, y: 6 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.3 }}
              transition={{ duration: 0.5, delay: 0.4 + i * 0.08, ease: EASE_PREMIUM }}
              className={`rounded-2xl border p-3 text-center ${
                isActive
                  ? "border-cream/30 bg-cream/[0.06]"
                  : "border-cream/10 bg-cream/[0.02]"
              }`}
            >
              <div
                className="mx-auto h-1.5 w-full rounded-full"
                style={{
                  background: isActive ? m.color : "rgba(254,250,224,0.1)",
                  boxShadow: isActive ? `0 0 8px 1px ${m.color}80` : "none",
                }}
              />
              <span className="mt-2 block text-[10px] font-bold uppercase tracking-[0.15em] text-cream/70">
                {m.label}
              </span>
            </motion.div>
          );
        })}
      </div>

      {/* Affected area progress — real Python CV estimate */}
      <div className="mt-6">
        <div className="flex items-baseline justify-between">
          <span className="label-eyebrow text-sage/70">Affected Leaf Area</span>
          <span className="font-display text-3xl text-cream">
            {loading ? "—" : `${affected.toFixed(1)}%`}
          </span>
        </div>
        <div className="mt-3 h-3 w-full overflow-hidden rounded-full bg-cream/10">
          <motion.div
            className="h-full rounded-full"
            style={{
              background: healthy
                ? "linear-gradient(90deg, #16a34a, #4ade80)"
                : sev === "low"
                ? "linear-gradient(90deg, #16a34a, #84cc16)"
                : sev === "moderate"
                ? "linear-gradient(90deg, #ca8a04, #facc15)"
                : "linear-gradient(90deg, #dc2626, #f97316)",
              boxShadow: "0 0 12px 2px rgba(204,213,174,0.4)",
            }}
            initial={{ width: 0 }}
            whileInView={{ width: `${Math.max(2, Math.min(100, affected))}%` }}
            viewport={{ once: true, amount: 0.3 }}
            transition={{ duration: 1.4, ease: EASE_PREMIUM, delay: 0.3 }}
          />
        </div>
        <p className="mt-2 text-[11px] text-cream/55">
          {loading
            ? "Reading the Grad-CAM activation mask…"
            : healthy
            ? "Leaf tissue is uniformly healthy — no infection detected."
            : `${affected.toFixed(1)}% of the leaf surface shows signs of ${result.diseaseName}.`}
        </p>
      </div>
    </motion.div>
  );
}
