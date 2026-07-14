"use client";

import { SplitText, Parallax } from "./split-text";
import {
  ArrowDown,
  Microscope,
  Sparkles,
  ScanLine,
  Activity,
  Cloud,
  TrendingUp,
  Leaf,
} from "lucide-react";
import { motion } from "framer-motion";

const EASE_PREMIUM = [0.16, 1, 0.3, 1] as const;

/**
 * Mobile-only floating AI capability cards.
 * Each card uses glassmorphism and a staggered floating translateY loop.
 * Rendered only on screens < md (768px).
 */
const MOBILE_AI_CARDS = [
  {
    icon: ScanLine,
    title: "AI Detection",
    subtitle: "Instant leaf scan",
    position: "left-[2%] top-[6%]",
    delay: 0,
    floatDuration: 4.2,
    enterDelay: 0.55,
  },
  {
    icon: Cloud,
    title: "Weather Intelligence",
    subtitle: "Micro-climate aware",
    position: "right-[2%] top-[16%]",
    delay: 0.7,
    floatDuration: 5.1,
    enterDelay: 0.7,
  },
  {
    icon: Activity,
    title: "Treatment Timeline",
    subtitle: "Step-by-step cure",
    position: "left-[2%] bottom-[14%]",
    delay: 1.2,
    floatDuration: 4.6,
    enterDelay: 0.85,
  },
  {
    icon: TrendingUp,
    title: "Disease Forecast",
    subtitle: "Outlook & spread risk",
    position: "right-[2%] bottom-[4%]",
    delay: 1.8,
    floatDuration: 5.4,
    enterDelay: 1.0,
  },
] as const;

export function Hero() {
  return (
    <section
      id="top"
      className="relative min-h-[100svh] overflow-hidden rounded-b-[5rem] bg-sage pb-10 pt-28 sm:pt-32"
    >
      {/* soft radial wash */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            "radial-gradient(120% 80% at 50% 0%, rgba(254,250,224,0.55), transparent 60%), radial-gradient(80% 60% at 50% 100%, rgba(1,71,46,0.18), transparent 60%)",
        }}
      />

      <div className="relative z-10 mx-auto flex min-h-[calc(100svh-9rem)] max-w-7xl flex-col justify-between px-5 sm:px-8">
        {/* Eyebrow */}
        <div className="pm-reveal flex items-center justify-center gap-3 text-forest/70">
          <span className="label-eyebrow">AI Plant Pathology</span>
          <span className="h-px w-10 bg-forest/30" />
          <span className="label-eyebrow">Est. 2025</span>
        </div>

        {/* Centerpiece — massive Anton wordmark with floating images */}
        <div className="relative flex flex-1 items-center justify-center py-8">
          {/* === MOBILE ONLY: premium plant illustration behind the wordmark === */}
          <div
            aria-hidden
            className="pointer-events-none absolute inset-0 flex items-center justify-center md:hidden"
          >
            {/* soft sage halo behind the leaf */}
            <motion.div
              initial={{ opacity: 0, scale: 0.8 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ duration: 1.4, ease: EASE_PREMIUM, delay: 0.25 }}
              className="relative aspect-square w-[82%] max-w-[360px]"
            >
              {/* outer halo */}
              <div className="absolute -inset-4 rounded-full bg-gradient-to-br from-olive/55 via-sage/30 to-transparent blur-2xl" />
              {/* dashed guide ring */}
              <motion.div
                animate={{ rotate: 360 }}
                transition={{
                  duration: 60,
                  repeat: Infinity,
                  ease: "linear",
                }}
                className="absolute inset-0 rounded-full border border-dashed border-forest/20"
              />
              {/* the leaf itself, soft & low-opacity so the wordmark reads cleanly */}
              <div className="relative h-full w-full overflow-hidden rounded-full shadow-[0_40px_80px_-20px_rgba(1,71,46,0.55)]">
                <img
                  src="/images/hero-leaf-3.png"
                  alt=""
                  className="h-full w-full object-cover opacity-[0.28] saturate-[1.05]"
                />
                {/* cream wash so it sits behind the wordmark */}
                <div className="absolute inset-0 rounded-full bg-gradient-to-t from-sage/40 via-cream/15 to-transparent" />
              </div>
              {/* little Leaf badge at the bottom of the disc */}
              <motion.div
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.6, ease: EASE_PREMIUM, delay: 0.9 }}
                className="absolute -bottom-2 left-1/2 flex -translate-x-1/2 items-center gap-1.5 rounded-full border border-cream/40 bg-cream/35 px-3 py-1 backdrop-blur-md"
              >
                <Leaf className="h-3 w-3 text-forest" strokeWidth={2.5} />
                <span className="label-eyebrow text-forest">Living Diagnostics</span>
              </motion.div>
            </motion.div>
          </div>

          {/* === MOBILE ONLY: four floating glass AI capability cards === */}
          {MOBILE_AI_CARDS.map((card, i) => {
            const Icon = card.icon;
            return (
              <motion.div
                key={card.title}
                aria-hidden
                className={`absolute z-30 md:hidden ${card.position}`}
                initial={{ opacity: 0, scale: 0.88, y: 14 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                transition={{
                  duration: 0.6,
                  delay: card.enterDelay,
                  ease: EASE_PREMIUM,
                }}
              >
                {/* inner wrapper carries the infinite floating loop so the
                    entrance keyframes (above) and the translateY loop do not
                    fight over the same property */}
                <motion.div
                  animate={{ y: [0, -10, 0] }}
                  transition={{
                    duration: card.floatDuration,
                    delay: card.delay,
                    repeat: Infinity,
                    ease: "easeInOut",
                  }}
                >
                  <div className="flex items-center gap-2 rounded-2xl border border-cream/40 bg-cream/30 px-2.5 py-2 shadow-[0_14px_30px_-12px_rgba(1,71,46,0.45)] backdrop-blur-xl">
                    <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-xl bg-forest text-cream shadow-[0_4px_10px_-2px_rgba(1,71,46,0.55)]">
                      <Icon className="h-3.5 w-3.5" strokeWidth={2.5} />
                    </span>
                    <div className="leading-tight">
                      <div className="font-display text-[11px] text-forest">
                        {card.title}
                      </div>
                      <div className="text-[8.5px] uppercase tracking-[0.08em] text-forest/55">
                        {card.subtitle}
                      </div>
                    </div>
                  </div>
                </motion.div>
              </motion.div>
            );
          })}

          {/* Floating image — top left */}
          <Parallax
            speed={0.08}
            className="absolute left-[2%] top-[6%] z-20 hidden w-28 md:block md:w-40 lg:w-52"
          >
            <div className="pm-float overflow-hidden rounded-[3rem] shadow-[0_30px_60px_-15px_rgba(1,71,46,0.4)]">
              <img
                src="/images/hero-leaf-1.png"
                alt="A vibrant healthy monstera leaf"
                className="aspect-[3/4] w-full object-cover"
              />
            </div>
          </Parallax>

          {/* Floating image — right middle */}
          <Parallax
            speed={0.12}
            className="absolute right-[3%] top-[18%] z-20 hidden w-24 md:block md:w-36 lg:w-48"
          >
            <div className="pm-float-slow overflow-hidden rounded-[3rem] shadow-[0_30px_60px_-15px_rgba(1,71,46,0.4)]">
              <img
                src="/images/hero-leaf-2.png"
                alt="Macro of a green leaf with morning water droplets"
                className="aspect-[4/5] w-full object-cover"
              />
            </div>
          </Parallax>

          {/* Floating image — bottom left, smaller */}
          <Parallax
            speed={0.16}
            className="absolute bottom-[2%] left-[12%] z-20 hidden w-20 md:block md:w-28 lg:w-36"
          >
            <div
              className="pm-float overflow-hidden rounded-[3rem] shadow-[0_30px_60px_-15px_rgba(1,71,46,0.4)]"
              style={{ animationDelay: "-2s" }}
            >
              <img
                src="/images/hero-leaf-3.png"
                alt="A hand cupping a small green plant sprout"
                className="aspect-square w-full object-cover"
              />
            </div>
          </Parallax>

          {/* The wordmark */}
          <h1
            className="font-display relative z-10 select-none text-center text-forest"
            style={{
              fontSize: "clamp(3.6rem, 21vw, 21rem)",
              lineHeight: 0.78,
              letterSpacing: "-0.05em",
            }}
          >
            <SplitText text="Plant" step={55} baseDelay={150} as="span" />
            <br />
            <SplitText text="Medic" step={55} baseDelay={450} as="span" />
          </h1>
        </div>

        {/* Bottom dual-column descriptive text */}
        <div className="grid grid-cols-1 gap-8 border-t border-forest/15 pt-8 sm:grid-cols-12">
          <div className="pm-reveal sm:col-span-7">
            <p className="max-w-xl text-pretty text-base text-forest/80 sm:text-lg">
              A vision model trained on{" "}
              <span className="font-bold text-forest">PlantVillage</span>,{" "}
              <span className="font-bold text-forest">PlantDoc</span> and{" "}
              <span className="font-bold text-forest">
                Plant&nbsp;Pathology&nbsp;2021
              </span>{" "}
              that reads a single leaf and prescribes the cure — symptoms,
              severity and a step-by-step remedy, in seconds.
            </p>
          </div>

          <div className="pm-reveal flex flex-col gap-4 sm:col-span-5 sm:items-end sm:text-right">
            <div className="flex items-center gap-2 text-forest/70">
              <Microscope className="h-4 w-4" strokeWidth={2.5} />
              <span className="label-eyebrow">38+ Disease Classes</span>
            </div>
            <div className="flex items-center gap-2 text-forest/70">
              <Sparkles className="h-4 w-4" strokeWidth={2.5} />
              <span className="label-eyebrow">Organic + Chemical Remedy</span>
            </div>
            <a
              href="#detect"
              className="group mt-1 inline-flex items-center gap-2 text-forest"
            >
              <span className="label-eyebrow-lg border-b border-forest/40 pb-1 transition-colors group-hover:border-forest">
                Begin diagnosis
              </span>
              <ArrowDown
                className="h-4 w-4 transition-transform group-hover:translate-y-1"
                strokeWidth={2.5}
              />
            </a>
          </div>
        </div>
      </div>
    </section>
  );
}
