"use client";

/**
 * PlantMedic — Premium Cinematic Intro Animation
 * =====================================================================
 * 4-scene, ~3.8 second intro with Apple-keynote-quality motion design.
 *
 * SCENE 1 (0–1s)   — Pitch black + glowing green spore particles
 * SCENE 2 (1–2s)   — Neon green scan beam sweeps top→bottom, reveals "PLANTMEDIC"
 * SCENE 3 (2–3s)   — Logo pulses, DNA helix + leaf veins animate behind
 * SCENE 4 (3–3.8s) — Logo splits in half (left← →right), homepage fades+zooms in
 *
 * — sessionStorage: plays once per browser session, never again during navigation
 * — GPU-only: uses opacity, blur, scale, transform (translate3d)
 * — After completion: completely removed from the DOM
 * — Colors: #000000 bg, #00E676 accent, #64FFDA secondary glow, #FFFFFF text
 */

import { useEffect, useMemo, useRef, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";

const SESSION_KEY = "plantmedic:intro-played";
const EASE_PREMIUM = [0.16, 1, 0.3, 1] as const;
const EASE_OUT_EXPO = [0.19, 1, 0.22, 1] as const;

const WORD = "PLANTMEDIC";
const LETTERS = WORD.split("");

type Phase = "scene1" | "scene2" | "scene3" | "scene4" | "done";

export function IntroAnimation() {
  const [show, setShow] = useState(false);
  const [phase, setPhase] = useState<Phase>("scene1");
  const timersRef = useRef<number[]>([]);

  // ── Check sessionStorage — play once per browser session ──────────────
  useEffect(() => {
    if (typeof window === "undefined") return;
    try {
      if (sessionStorage.getItem(SESSION_KEY) === "1") {
        return; // already played this session — don't render at all
      }
    } catch {
      return;
    }
    // Defer setShow to avoid the synchronous-setState-in-effect lint rule
    Promise.resolve().then(() => setShow(true));
  }, []);

  // ── Lock body scroll while intro is active ────────────────────────────
  useEffect(() => {
    if (!show) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prev;
    };
  }, [show]);

  // Clear sessionStorage flag on unmount so intro replays on next page session
  // (Only clears if we haven't fully completed — skip or natural completion sets it)

  // ── Drive the 4-scene timeline (3.8s total) ───────────────────────────
  useEffect(() => {
    if (!show) return;
    const timers = timersRef.current;
    // Scene 2: scan beam starts at 1s
    timers.push(window.setTimeout(() => setPhase("scene2"), 1000));
    // Scene 3: pulse + DNA helix at 2s
    timers.push(window.setTimeout(() => setPhase("scene3"), 2000));
    // Scene 4: split reveal at 3s
    timers.push(window.setTimeout(() => setPhase("scene4"), 3000));
    // Done: remove from DOM at 3.8s
    timers.push(
      window.setTimeout(() => {
        try {
          sessionStorage.setItem(SESSION_KEY, "1");
        } catch {}
        setPhase("done");
        setShow(false);
      }, 3800),
    );
    return () => {
      timers.forEach((t) => clearTimeout(t));
      timers.length = 0;
    };
  }, [show]);

  // ── Skip button ──────────────────────────────────────────────────────
  const skip = () => {
    timersRef.current.forEach((t) => clearTimeout(t));
    timersRef.current.length = 0;
    try {
      sessionStorage.setItem(SESSION_KEY, "1");
    } catch {}
    setPhase("done");
    setShow(false);
  };

  if (!show) return null;

  return (
    <AnimatePresence>
      <motion.div
        key="intro-root"
        className="fixed inset-0 z-[500] overflow-hidden"
        style={{ background: "#000000" }}
        initial={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        transition={{ duration: 0.3, ease: EASE_PREMIUM }}
      >
        {/* ═══════════════════════════════════════════════════════════════
            SCENE 1+2+3: Glowing spore particles (always present)
            — Tiny green dots floating like microscopic spores
            ═══════════════════════════════════════════════════════════════ */}
        <SporeParticles active={phase !== "done"} />

        {/* ═══════════════════════════════════════════════════════════════
            SCENE 3: DNA Helix + Leaf Vein Network (behind the logo)
            ═══════════════════════════════════════════════════════════════ */}
        <AnimatePresence>
          {(phase === "scene3" || phase === "scene4") && (
            <motion.div
              key="background-fx"
              className="pointer-events-none absolute inset-0 flex items-center justify-center"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.5, ease: EASE_PREMIUM }}
            >
              <DNAHelix />
              <LeafVeins />
            </motion.div>
          )}
        </AnimatePresence>

        {/* ═══════════════════════════════════════════════════════════════
            SCENE 2: Neon green scanning beam (top → bottom)
            ═══════════════════════════════════════════════════════════════ */}
        <AnimatePresence>
          {phase === "scene2" && (
            <motion.div
              key="scan-beam"
              className="pointer-events-none absolute inset-x-0"
              style={{
                height: "3px",
                background:
                  "linear-gradient(90deg, transparent 0%, rgba(0,230,118,0.3) 20%, rgba(0,230,118,1) 50%, rgba(100,255,218,0.6) 80%, transparent 100%)",
                boxShadow:
                  "0 0 30px 6px rgba(0,230,118,0.8), 0 0 80px 20px rgba(0,230,118,0.4), 0 0 120px 40px rgba(100,255,218,0.2)",
              }}
              initial={{ top: "-2%" }}
              animate={{ top: ["-2%", "102%"] }}
              transition={{ duration: 1, ease: "easeInOut" }}
            />
          )}
        </AnimatePresence>

        {/* ═══════════════════════════════════════════════════════════════
            SCENE 2+3+4: The PLANTMEDIC logo (scanned into existence)
            ═══════════════════════════════════════════════════════════════ */}
        <div className="absolute inset-0 flex items-center justify-center">
          <AnimatePresence mode="wait">
            {phase !== "scene1" && phase !== "done" && (
              <motion.div
                key="logo-container"
                className="relative flex items-center justify-center"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.2 }}
              >
                {/* Split into left half + right half for Scene 4 */}
                <div className="relative flex overflow-hidden">
                  {/* LEFT HALF — slides left in Scene 4 */}
                  <motion.div
                    className="flex"
                    animate={{
                      x: phase === "scene4" ? "-55vw" : 0,
                      filter:
                        phase === "scene3" || phase === "scene4"
                          ? "drop-shadow(0 0 25px rgba(0,230,118,0.9)) drop-shadow(0 0 60px rgba(100,255,218,0.5))"
                          : "drop-shadow(0 0 15px rgba(0,230,118,0.4))",
                    }}
                    transition={{ duration: 0.8, ease: EASE_PREMIUM }}
                  >
                    {LETTERS.slice(0, 5).map((letter, i) => (
                      <LogoLetter
                        key={`L-${i}`}
                        letter={letter}
                        index={i}
                        reveal={phase !== "scene1"}
                        glow={phase === "scene3" || phase === "scene4"}
                      />
                    ))}
                  </motion.div>

                  {/* RIGHT HALF — slides right in Scene 4 */}
                  <motion.div
                    className="flex"
                    animate={{
                      x: phase === "scene4" ? "55vw" : 0,
                      filter:
                        phase === "scene3" || phase === "scene4"
                          ? "drop-shadow(0 0 25px rgba(0,230,118,0.9)) drop-shadow(0 0 60px rgba(100,255,218,0.5))"
                          : "drop-shadow(0 0 15px rgba(0,230,118,0.4))",
                    }}
                    transition={{ duration: 0.8, ease: EASE_PREMIUM }}
                  >
                    {LETTERS.slice(5).map((letter, i) => (
                      <LogoLetter
                        key={`R-${i}`}
                        letter={letter}
                        index={i + 5}
                        reveal={phase !== "scene1"}
                        glow={phase === "scene3" || phase === "scene4"}
                      />
                    ))}
                  </motion.div>
                </div>

                {/* Scene 3: Logo pulse ring */}
                <AnimatePresence>
                  {phase === "scene3" && (
                    <motion.div
                      key="pulse-ring"
                      className="pointer-events-none absolute left-1/2 top-1/2 rounded-full"
                      style={{
                        border: "2px solid rgba(0,230,118,0.8)",
                        boxShadow:
                          "0 0 40px 10px rgba(0,230,118,0.4), inset 0 0 40px 10px rgba(100,255,218,0.2)",
                      }}
                      initial={{ width: 0, height: 0, x: "-50%", y: "-50%", opacity: 0.9 }}
                      animate={{ width: 600, height: 600, x: "-50%", y: "-50%", opacity: 0 }}
                      transition={{ duration: 0.8, ease: "easeOut" }}
                    />
                  )}
                </AnimatePresence>
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {/* ═══════════════════════════════════════════════════════════════
            SCENE 4: Homepage reveal — slight zoom + fade
            (The homepage is already behind this overlay; we just need the
            split panels to slide apart and the overlay to fade.)
            ═══════════════════════════════════════════════════════════════ */}
        <AnimatePresence>
          {phase === "scene4" && (
            <>
              {/* Left half panel slides left */}
              <motion.div
                key="panel-left"
                className="absolute inset-y-0 left-0 w-1/2"
                style={{
                  background: "#000000",
                  boxShadow: "inset -30px 0 60px rgba(0,230,118,0.08)",
                  borderRight: "1px solid rgba(0,230,118,0.2)",
                }}
                initial={{ x: 0 }}
                animate={{ x: "-100%" }}
                transition={{ duration: 0.8, ease: EASE_PREMIUM }}
              />
              {/* Right half panel slides right */}
              <motion.div
                key="panel-right"
                className="absolute inset-y-0 right-0 w-1/2"
                style={{
                  background: "#000000",
                  boxShadow: "inset 30px 0 60px rgba(0,230,118,0.08)",
                  borderLeft: "1px solid rgba(0,230,118,0.2)",
                }}
                initial={{ x: 0 }}
                animate={{ x: "100%" }}
                transition={{ duration: 0.8, ease: EASE_PREMIUM }}
              />
            </>
          )}
        </AnimatePresence>

        {/* ═══════════════════════════════════════════════════════════════
            Skip button + progress bar
            ═══════════════════════════════════════════════════════════════ */}
        <motion.button
          type="button"
          onClick={skip}
          className="absolute bottom-8 right-8 z-10 inline-flex items-center gap-2 rounded-full border border-[#00E676]/30 bg-[#00E676]/5 px-5 py-2.5 text-[10px] font-bold uppercase tracking-[0.2em] text-[#00E676]/70 backdrop-blur-md transition-colors hover:bg-[#00E676]/10 hover:text-[#00E676]"
          initial={{ opacity: 0 }}
          animate={{ opacity: phase === "scene4" || phase === "done" ? 0 : 1 }}
          transition={{ duration: 0.3 }}
        >
          Skip Intro →
        </motion.button>

        <motion.div
          className="absolute bottom-8 left-1/2 z-10 -translate-x-1/2"
          initial={{ opacity: 0 }}
          animate={{ opacity: phase === "scene4" || phase === "done" ? 0 : 1 }}
          transition={{ duration: 0.3 }}
        >
          <div className="h-px w-48 overflow-hidden rounded-full bg-white/10">
            <motion.div
              className="h-full"
              style={{
                background: "linear-gradient(90deg, #00E676, #64FFDA)",
                boxShadow: "0 0 8px 1px rgba(0,230,118,0.6)",
              }}
              initial={{ width: "0%" }}
              animate={{ width: "100%" }}
              transition={{ duration: 3.8, ease: "linear" }}
            />
          </div>
        </motion.div>
      </motion.div>
    </AnimatePresence>
  );
}

// ════════════════════════════════════════════════════════════════════════
// Logo Letter — each letter is "scanned into existence" with a reveal mask
// ════════════════════════════════════════════════════════════════════════
function LogoLetter({
  letter,
  index,
  reveal,
  glow,
}: {
  letter: string;
  index: number;
  reveal: boolean;
  glow: boolean;
}) {
  return (
    <motion.span
      className="font-display select-none"
      style={{
        fontSize: "clamp(2.5rem, 11vw, 9rem)",
        lineHeight: 1,
        letterSpacing: "-0.04em",
        color: "#FFFFFF",
        textShadow: glow
          ? "0 0 30px rgba(0,230,118,0.9), 0 0 60px rgba(100,255,218,0.5)"
          : "0 0 15px rgba(0,230,118,0.3)",
        willChange: "transform, opacity, filter",
      }}
      initial={{ opacity: 0, filter: "blur(20px)" }}
      animate={{
        opacity: reveal ? 1 : 0,
        filter: reveal ? "blur(0px)" : "blur(20px)",
      }}
      transition={{
        duration: 0.4,
        delay: 0.05 + index * 0.06,
        ease: EASE_OUT_EXPO,
      }}
    >
      {letter}
    </motion.span>
  );
}

// ════════════════════════════════════════════════════════════════════════
// Spore Particles — tiny glowing green dots floating like microscopic spores
// ════════════════════════════════════════════════════════════════════════
function SporeParticles({ active }: { active: boolean }) {
  const particles = useMemo(() => {
    let seed = 42;
    const rand = () => {
      seed = (seed * 9301 + 49297) % 233280;
      return seed / 233280;
    };
    return Array.from({ length: 50 }).map(() => ({
      x: rand() * 100,
      y: rand() * 100,
      size: 1 + rand() * 2.5,
      dur: 4 + rand() * 6,
      delay: rand() * 2,
      drift: (rand() - 0.5) * 30,
      driftY: -30 - rand() * 50,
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
            background: "rgba(0,230,118,0.8)",
            boxShadow: "0 0 6px 2px rgba(0,230,118,0.5), 0 0 12px 4px rgba(100,255,218,0.2)",
            willChange: "transform, opacity",
          }}
          initial={{ opacity: 0, y: 0, x: 0 }}
          animate={
            active
              ? {
                  opacity: [0, 0.8, 0.4, 0],
                  y: [0, p.driftY],
                  x: [0, p.drift],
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

// ════════════════════════════════════════════════════════════════════════
// DNA Helix — faint double-helix animation behind the logo
// ════════════════════════════════════════════════════════════════════════
function DNAHelix() {
  const dots = useMemo(() => {
    const count = 40;
    return Array.from({ length: count }).map((_, i) => {
      const t = i / count;
      const angle = t * Math.PI * 4; // 2 full twists
      const y = (t - 0.5) * 400; // spread vertically
      const x1 = Math.sin(angle) * 60;
      const x2 = Math.sin(angle + Math.PI) * 60;
      return { y, x1, x2, delay: t * 0.5 };
    });
  }, []);

  return (
    <div
      className="absolute"
      style={{ width: 200, height: 400 }}
    >
      {dots.map((d, i) => (
        <div key={i}>
          {/* Left strand */}
          <motion.div
            className="absolute rounded-full"
            style={{
              left: 100 + d.x1,
              top: 200 + d.y,
              width: 4,
              height: 4,
              background: "rgba(0,230,118,0.6)",
              boxShadow: "0 0 8px 2px rgba(0,230,118,0.4)",
            }}
            initial={{ opacity: 0, scale: 0 }}
            animate={{ opacity: [0, 0.8, 0], scale: [0, 1, 0.5] }}
            transition={{
              duration: 1.5,
              delay: d.delay,
              repeat: Infinity,
              ease: "easeInOut",
            }}
          />
          {/* Right strand */}
          <motion.div
            className="absolute rounded-full"
            style={{
              left: 100 + d.x2,
              top: 200 + d.y,
              width: 4,
              height: 4,
              background: "rgba(100,255,218,0.6)",
              boxShadow: "0 0 8px 2px rgba(100,255,218,0.4)",
            }}
            initial={{ opacity: 0, scale: 0 }}
            animate={{ opacity: [0, 0.8, 0], scale: [0, 1, 0.5] }}
            transition={{
              duration: 1.5,
              delay: d.delay + 0.3,
              repeat: Infinity,
              ease: "easeInOut",
            }}
          />
          {/* Connecting line */}
          <motion.div
            className="absolute"
            style={{
              left: 100 + Math.min(d.x1, d.x2),
              top: 200 + d.y + 2,
              width: Math.abs(d.x1 - d.x2),
              height: 1,
              background:
                "linear-gradient(90deg, rgba(0,230,118,0.3), rgba(100,255,218,0.3))",
            }}
            initial={{ opacity: 0 }}
            animate={{ opacity: [0, 0.4, 0] }}
            transition={{
              duration: 1.5,
              delay: d.delay + 0.15,
              repeat: Infinity,
              ease: "easeInOut",
            }}
          />
        </div>
      ))}
    </div>
  );
}

// ════════════════════════════════════════════════════════════════════════
// Leaf Veins — faint branching vein network behind the logo
// ════════════════════════════════════════════════════════════════════════
function LeafVeins() {
  const veins = useMemo(() => {
    // Generate a simple branching vein pattern
    const lines: { x1: number; y1: number; x2: number; y2: number; delay: number }[] = [];
    const cx = 0;
    const cy = 0;
    // Main vein
    lines.push({ x1: cx, y1: cy - 180, x2: cx, y2: cy + 180, delay: 0 });
    // Branches
    for (let i = 0; i < 8; i++) {
      const y = cy - 140 + i * 40;
      const len = 30 + (180 - Math.abs(y - cy)) * 0.5;
      lines.push({ x1: cx, y1: y, x2: cx - len, y2: y + 30, delay: i * 0.1 });
      lines.push({ x1: cx, y1: y, x2: cx + len, y2: y + 30, delay: i * 0.1 + 0.05 });
      // Sub-branches
      lines.push({ x1: cx - len * 0.7, y1: y + 20, x2: cx - len * 0.9, y2: y + 45, delay: i * 0.1 + 0.1 });
      lines.push({ x1: cx + len * 0.7, y1: y + 20, x2: cx + len * 0.9, y2: y + 45, delay: i * 0.1 + 0.1 });
    }
    return lines;
  }, []);

  return (
    <svg
      className="absolute"
      width="400"
      height="400"
      viewBox="-200 -200 400 400"
      style={{ overflow: "visible" }}
    >
      {veins.map((v, i) => (
        <motion.line
          key={i}
          x1={v.x1}
          y1={v.y1}
          x2={v.x2}
          y2={v.y2}
          stroke="rgba(0,230,118,0.3)"
          strokeWidth={i === 0 ? 1.5 : 0.8}
          strokeLinecap="round"
          style={{ filter: "drop-shadow(0 0 3px rgba(0,230,118,0.4))" }}
          initial={{ pathLength: 0, opacity: 0 }}
          animate={{ pathLength: 1, opacity: [0, 0.6, 0.3] }}
          transition={{
            duration: 1,
            delay: v.delay,
            ease: EASE_PREMIUM,
          }}
        />
      ))}
    </svg>
  );
}
