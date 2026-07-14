"use client";

/**
 * Section — Testimonials (PREMIUM CIRCULAR CAROUSEL — Task 5-d)
 * =====================================================================
 * Replaces the original static grid with a premium circular glass
 * testimonial carousel.
 *
 * Layout
 * ------
 *   Desktop (md+): 6 testimonials arranged in a glass "orbit" around a
 *   large center card. The center card is the active testimonial — it
 *   shows farmer name, location, crop, 5-star rating, and the full
 *   quote. The 5 orbit cards are smaller glass discs showing initials
 *   + name + crop; clicking one rotates it into the center.
 *
 *   Mobile (<md): a single full-width glass card with swipe (drag)
 *   navigation, dots, and arrow buttons.
 *
 * Interaction
 * -----------
 *   - Auto-rotate every 5s (pauses on hover / focus / pointer-down).
 *   - Touch swipe + mouse drag (Framer Motion `drag="x"` on mobile,
 *     pointer tracking on desktop orbit).
 *   - Click any orbit card → becomes the active center card.
 *   - Arrow buttons (desktop) + dot pagination (all viewports).
 *   - Keyboard: ← / → when the desktop region is focused.
 *
 * Motion
 * ------
 *   - Framer Motion animates each orbit card's `{x, y, scale, opacity}`
 *     so the whole ring smoothly rotates by one slot per tick.
 *   - Each glass disc has a subtle floating `translateY` loop.
 *   - Center card cross-fades via `AnimatePresence` when active changes.
 *
 * Design rules honoured
 * ---------------------
 *   - Palette unchanged: forest #01472e, sage #ccd5ae, olive #e9edc9,
 *     cream #fefae0, moss #a3b18a.
 *   - Typography unchanged (`font-display`, `label-eyebrow`).
 *   - Premium glassmorphism: `backdrop-blur-xl`, `bg-cream/30`,
 *     `border-cream/30`, soft shadows, ambient sage/moss blooms.
 *   - Framer Motion for every animation (no CSS keyframes needed).
 *   - Section id="testimonials" (matches the task spec).
 */

import { useCallback, useEffect, useRef, useState } from "react";
import { motion, AnimatePresence, type PanInfo } from "framer-motion";
import {
  Quote,
  Sprout,
  MapPin,
  Star,
  Users,
  Activity,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";

/* ------------------------------------------------------------------
 *  Data
 * ----------------------------------------------------------------*/

interface Testimonial {
  initials: string;
  name: string;
  state: string;
  crop: string;
  story: string;
  /** 1–5 stars */
  rating: number;
  /** avatar + ring tone */
  tone: "forest" | "moss" | "sage";
}

const TESTIMONIALS: Testimonial[] = [
  {
    initials: "RP",
    name: "Ramesh Patel",
    state: "Gujarat",
    crop: "Cotton",
    story:
      "PlantMedic detected early blight on my tomatoes 3 days before I could see it with my eyes. Saved 40% of my harvest.",
    rating: 5,
    tone: "forest",
  },
  {
    initials: "LD",
    name: "Lakshmi Devi",
    state: "Tamil Nadu",
    crop: "Rice",
    story:
      "The AI told me exactly when to spray and when not to. My fungicide bill dropped by half this season.",
    rating: 5,
    tone: "moss",
  },
  {
    initials: "MI",
    name: "Mohammad Iqbal",
    state: "Uttar Pradesh",
    crop: "Mango",
    story:
      "Scanned my mango leaves and got the diagnosis in seconds. The treatment timeline was spot on.",
    rating: 5,
    tone: "sage",
  },
  {
    initials: "S",
    name: "Saraswathi",
    state: "Karnataka",
    crop: "Tomato",
    story:
      "The medicine comparator helped me choose an organic option. My tomatoes are now export quality.",
    rating: 5,
    tone: "forest",
  },
  {
    initials: "GS",
    name: "Gurpreet Singh",
    state: "Punjab",
    crop: "Wheat",
    story:
      "Weather intelligence is a game changer. It told me not to spray before rain — saved me money and the environment.",
    rating: 5,
    tone: "moss",
  },
  {
    initials: "PS",
    name: "Priya Sharma",
    state: "Maharashtra",
    crop: "Grapes",
    story:
      "The Grad-CAM heatmap showed exactly which part of the leaf the disease was on. Amazing technology.",
    rating: 5,
    tone: "sage",
  },
];

const SOCIAL_PROOF = [
  { icon: Users, value: "10,000+", label: "Farmers served" },
  { icon: Activity, value: "1.2M", label: "Diagnoses run" },
  { icon: Sprout, value: "14", label: "Crop species" },
];

const TONE_BADGE: Record<Testimonial["tone"], string> = {
  forest: "bg-forest text-cream",
  moss: "bg-moss text-forest",
  sage: "bg-sage text-forest",
};

/* ------------------------------------------------------------------
 *  Carousel geometry & constants
 * ----------------------------------------------------------------*/

const EASE_PREMIUM = [0.16, 1, 0.3, 1] as const;
const AUTO_ROTATE_MS = 5000;
const N = TESTIMONIALS.length; // 6 testimonials → 5 orbit slots
const SWIPE_THRESHOLD = 60; // px — drag distance to trigger prev/next
const RESUME_DELAY_MS = 9000; // pause auto-rotate for this long after a manual action

// Elliptical orbit (slightly wider than tall — reads as a 3/4 perspective ring).
const ORBIT_RADIUS_X = 290;
const ORBIT_RADIUS_Y = 200;

/**
 * Returns the orbit slot (0..N-2) for testimonial `i` given the active
 * index, or `-1` if `i` is the active (center) card.
 *
 * Slot 0 is "next up" (top of the ring). Each tick of `active` shifts
 * every orbit card by one slot, producing the rotating-ring effect.
 */
function slotForIndex(i: number, active: number): number {
  if (i === active) return -1;
  const forward = (i - active + N) % N; // 1..N-1
  return forward - 1; // 0..N-2
}

/** Pixel position of an orbit slot, with slot 0 at the top (-90°). */
function orbitPosition(slot: number): { x: number; y: number } {
  const angle = (360 / (N - 1)) * slot - 90;
  const rad = (angle * Math.PI) / 180;
  return {
    x: ORBIT_RADIUS_X * Math.cos(rad),
    y: ORBIT_RADIUS_Y * Math.sin(rad),
  };
}

/* ------------------------------------------------------------------
 *  Section
 * ----------------------------------------------------------------*/

export function Testimonials() {
  const [active, setActive] = useState(0);
  const [direction, setDirection] = useState(1);
  const [paused, setPaused] = useState(false);
  const resumeTimer = useRef<number | null>(null);

  const goNext = useCallback(() => {
    setDirection(1);
    setActive((a) => (a + 1) % N);
  }, []);

  const goPrev = useCallback(() => {
    setDirection(-1);
    setActive((a) => (a - 1 + N) % N);
  }, []);

  const goTo = useCallback((i: number) => {
    if (i === active) return;
    setDirection(i > active ? 1 : -1);
    setActive(i);
  }, [active]);

  /** Pause auto-rotation for a short window after a manual interaction. */
  const pauseTemporarily = useCallback(() => {
    setPaused(true);
    if (resumeTimer.current) window.clearTimeout(resumeTimer.current);
    resumeTimer.current = window.setTimeout(() => setPaused(false), RESUME_DELAY_MS);
  }, []);

  // Auto-rotate
  useEffect(() => {
    if (paused) return;
    const id = window.setInterval(goNext, AUTO_ROTATE_MS);
    return () => window.clearInterval(id);
  }, [paused, goNext]);

  // Cleanup resume timer
  useEffect(() => () => {
    if (resumeTimer.current) window.clearTimeout(resumeTimer.current);
  }, []);

  // Keyboard navigation (desktop orbit region)
  const handleKeyDown = useCallback(
    (e: React.KeyboardEvent<HTMLDivElement>) => {
      if (e.key === "ArrowRight") {
        e.preventDefault();
        pauseTemporarily();
        goNext();
      } else if (e.key === "ArrowLeft") {
        e.preventDefault();
        pauseTemporarily();
        goPrev();
      }
    },
    [goNext, goPrev, pauseTemporarily]
  );

  // Desktop orbit pointer drag (mouse + touch)
  const dragStart = useRef<{ x: number; y: number } | null>(null);
  const handlePointerDown = useCallback((e: React.PointerEvent<HTMLDivElement>) => {
    dragStart.current = { x: e.clientX, y: e.clientY };
  }, []);
  const handlePointerUp = useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => {
      if (!dragStart.current) return;
      const dx = e.clientX - dragStart.current.x;
      const dy = e.clientY - dragStart.current.y;
      dragStart.current = null;
      // Only treat as a swipe if the horizontal motion dominates the vertical.
      if (Math.abs(dx) > SWIPE_THRESHOLD && Math.abs(dx) > Math.abs(dy)) {
        pauseTemporarily();
        if (dx < 0) goNext();
        else goPrev();
      }
    },
    [goNext, goPrev, pauseTemporarily]
  );

  return (
    <section
      id="testimonials"
      className="relative -mt-[3rem] rounded-t-[5rem] bg-cream px-5 pb-24 pt-16 sm:px-8 sm:pt-24"
      aria-roledescription="carousel"
      aria-label="Farmer testimonials"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocus={() => setPaused(true)}
      onBlur={() => setPaused(false)}
      onPointerDown={pauseTemporarily}
    >
      {/* Ambient backdrop blooms */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 overflow-hidden rounded-t-[5rem]"
      >
        <div className="absolute -left-24 top-32 h-72 w-72 rounded-full bg-sage/30 blur-3xl" />
        <div className="absolute -right-16 top-16 h-80 w-80 rounded-full bg-olive/60 blur-3xl" />
        <div className="absolute bottom-8 left-1/3 h-72 w-72 rounded-full bg-moss/25 blur-3xl" />
      </div>

      <div className="relative mx-auto max-w-7xl">
        {/* Heading row */}
        <div className="flex flex-col items-start justify-between gap-8 sm:flex-row sm:items-end">
          <div>
            <span className="pm-reveal label-eyebrow block text-forest/60">
              किसानों की आवाज़ — Voices from the field
            </span>
            <h2
              className="pm-reveal font-display mt-3 text-forest"
              style={{
                fontSize: "clamp(2.5rem, 11vw, 10rem)",
                lineHeight: 0.8,
                letterSpacing: "-0.05em",
              }}
            >
              Real soil,
              <br />
              real stories.
            </h2>
          </div>

          {/* Social proof stat banner */}
          <div className="pm-reveal flex w-full max-w-md flex-col gap-3 sm:w-auto">
            {SOCIAL_PROOF.map((s) => {
              const Icon = s.icon;
              return (
                <div
                  key={s.label}
                  className="flex items-center gap-4 rounded-[1.5rem] border border-forest/10 bg-olive/70 px-5 py-3 backdrop-blur-sm"
                >
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-forest text-cream">
                    <Icon className="h-5 w-5" strokeWidth={2.2} />
                  </span>
                  <div className="flex items-baseline gap-3">
                    <span className="font-display text-3xl leading-none text-forest">
                      {s.value}
                    </span>
                    <span className="text-[11px] uppercase tracking-[0.2em] text-forest/60">
                      {s.label}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* ----------------------------------------------------------
            Desktop circular carousel
        ---------------------------------------------------------- */}
        <div
          className="relative mt-14 hidden h-[640px] md:block"
          onKeyDown={handleKeyDown}
          onPointerDown={handlePointerDown}
          onPointerUp={handlePointerUp}
          tabIndex={0}
          role="region"
          aria-label="Testimonial carousel — drag or use arrow keys to navigate"
          style={{ touchAction: "pan-y" }}
        >
          {/* Center radial glow */}
          <div
            aria-hidden
            className="absolute left-1/2 top-1/2 h-[440px] w-[440px] -translate-x-1/2 -translate-y-1/2 rounded-full bg-sage/25 blur-3xl"
          />
          {/* Outer dashed orbit guide — slow CCW spin */}
          <motion.div
            aria-hidden
            className="absolute left-1/2 top-1/2 h-[400px] w-[580px] -translate-x-1/2 -translate-y-1/2 rounded-full border border-dashed border-forest/15"
            animate={{ rotate: 360 }}
            transition={{ duration: 90, repeat: Infinity, ease: "linear" }}
          />
          {/* Inner faint ring — slow CW spin */}
          <motion.div
            aria-hidden
            className="absolute left-1/2 top-1/2 h-[280px] w-[420px] -translate-x-1/2 -translate-y-1/2 rounded-full border border-forest/10"
            animate={{ rotate: -360 }}
            transition={{ duration: 70, repeat: Infinity, ease: "linear" }}
          />
          {/* Soft orbiting "satellite" dots for ambient motion */}
          <motion.div
            aria-hidden
            className="absolute left-1/2 top-1/2 h-[400px] w-[580px] -translate-x-1/2 -translate-y-1/2"
            animate={{ rotate: 360 }}
            transition={{ duration: 50, repeat: Infinity, ease: "linear" }}
          >
            <span className="absolute left-1/2 top-0 h-2 w-2 -translate-x-1/2 -translate-y-1/2 rounded-full bg-forest/30" />
            <span className="absolute bottom-0 left-1/2 h-1.5 w-1.5 -translate-x-1/2 translate-y-1/2 rounded-full bg-moss/60" />
          </motion.div>

          {/* Orbit cards (always rendered; active one is hidden) */}
          {TESTIMONIALS.map((t, i) => {
            const isActive = i === active;
            const slot = slotForIndex(i, active);
            const pos = isActive ? { x: 0, y: 0 } : orbitPosition(slot);
            return (
              <motion.div
                key={`orbit-${t.name}`}
                className="absolute left-1/2 top-1/2"
                initial={false}
                animate={{
                  x: pos.x,
                  y: pos.y,
                  scale: isActive ? 0.5 : 1,
                  opacity: isActive ? 0 : 1,
                  zIndex: isActive ? 1 : 20,
                }}
                transition={{ duration: 0.9, ease: EASE_PREMIUM }}
                aria-hidden={isActive ? true : undefined}
              >
                {/* Floating wrapper — stacks on top of the orbit translate */}
                <motion.button
                  type="button"
                  onClick={() => {
                    pauseTemporarily();
                    goTo(i);
                  }}
                  animate={{ y: [0, -10, 0] }}
                  transition={{
                    duration: 4 + (i % 3),
                    repeat: Infinity,
                    ease: "easeInOut",
                    delay: i * 0.45,
                  }}
                  className="block cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-forest/60 focus-visible:ring-offset-2 focus-visible:ring-offset-cream rounded-full"
                  aria-label={`View testimonial from ${t.name}, ${t.state} — ${t.crop} farmer`}
                  tabIndex={isActive ? -1 : 0}
                >
                  {/* Translate -50%/-50% so the card is centred on the anchor */}
                  <div className="-translate-x-1/2 -translate-y-1/2">
                    <OrbitCard t={t} />
                  </div>
                </motion.button>
              </motion.div>
            );
          })}

          {/* Center card — separate element, cross-fades when active changes */}
          <div className="absolute left-1/2 top-1/2 z-30">
            <AnimatePresence mode="wait" custom={direction}>
              <motion.div
                key={`center-${active}`}
                custom={direction}
                initial={{ opacity: 0, scale: 0.85, y: direction > 0 ? 18 : -18 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.85, y: direction > 0 ? -18 : 18 }}
                transition={{ duration: 0.55, ease: EASE_PREMIUM }}
                className="-translate-x-1/2 -translate-y-1/2"
              >
                {/* Floating wrapper for the center card */}
                <motion.div
                  animate={{ y: [0, -8, 0] }}
                  transition={{
                    duration: 5.5,
                    repeat: Infinity,
                    ease: "easeInOut",
                  }}
                >
                  <CenterCard t={TESTIMONIALS[active]} />
                </motion.div>
              </motion.div>
            </AnimatePresence>
          </div>

          {/* Navigation arrows */}
          <div className="pointer-events-none absolute inset-0 flex items-center justify-between">
            <CarouselArrow direction="prev" onClick={() => { pauseTemporarily(); goPrev(); }} />
            <CarouselArrow direction="next" onClick={() => { pauseTemporarily(); goNext(); }} />
          </div>
        </div>

        {/* ----------------------------------------------------------
            Mobile single-card carousel (swipe + dots)
        ---------------------------------------------------------- */}
        <MobileCarousel
          active={active}
          direction={direction}
          onNext={() => { pauseTemporarily(); goNext(); }}
          onPrev={() => { pauseTemporarily(); goPrev(); }}
        />

        {/* Dot pagination — shared across both layouts */}
        <div className="mt-10 flex items-center justify-center gap-2.5">
          {TESTIMONIALS.map((t, i) => (
            <button
              key={t.name}
              type="button"
              onClick={() => { pauseTemporarily(); goTo(i); }}
              aria-label={`Go to testimonial from ${t.name}`}
              aria-current={i === active ? "true" : undefined}
              className="group relative flex h-3 w-3 items-center justify-center"
            >
              <motion.span
                className="block rounded-full"
                animate={{
                  scale: i === active ? 1 : 0.55,
                  backgroundColor: i === active
                    ? "rgba(1,71,46,1)"
                    : "rgba(1,71,46,0.25)",
                }}
                transition={{ duration: 0.4, ease: EASE_PREMIUM }}
                style={{
                  width: "0.75rem",
                  height: "0.75rem",
                }}
              />
            </button>
          ))}
        </div>

        {/* Helper caption */}
        <p className="pm-reveal mt-6 text-center text-[11px] uppercase tracking-[0.25em] text-forest/45">
          Drag, swipe or use the arrows — auto-rotates every 5 seconds
        </p>
      </div>
    </section>
  );
}

/* ------------------------------------------------------------------
 *  Center card — large glass card with full testimonial
 * ----------------------------------------------------------------*/

function CenterCard({ t }: { t: Testimonial }) {
  return (
    <div className="relative w-[340px] max-w-[88vw]">
      {/* Active glow halo */}
      <div
        aria-hidden
        className="absolute -inset-3 rounded-[3rem] bg-gradient-to-br from-sage/50 via-moss/25 to-forest/25 blur-2xl"
      />
      <article
        className="relative flex flex-col gap-4 rounded-[2.5rem] border border-cream/30 bg-cream/35 p-7 shadow-[0_30px_60px_-30px_rgba(1,71,46,0.55)] backdrop-blur-xl"
        aria-roledescription="testimonial"
      >
        {/* Header: avatar + identity */}
        <div className="flex items-center gap-4">
          <span
            className={`flex h-14 w-14 shrink-0 items-center justify-center rounded-full font-display text-xl shadow-inner ${TONE_BADGE[t.tone]}`}
            aria-hidden="true"
          >
            {t.initials}
          </span>
          <div className="min-w-0">
            <h3 className="font-display text-2xl leading-none text-forest">
              {t.name}
            </h3>
            <p className="mt-2 flex items-center gap-1.5 text-[11px] uppercase tracking-[0.18em] text-forest/60">
              <MapPin className="h-3 w-3" strokeWidth={2.5} />
              {t.state}
            </p>
          </div>
        </div>

        {/* Crop + rating */}
        <div className="flex items-center justify-between">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-forest/10 px-3 py-1 text-[10px] font-bold uppercase tracking-[0.2em] text-forest">
            <Sprout className="h-3 w-3" strokeWidth={2.5} />
            {t.crop}
          </span>
          <span
            className="flex items-center gap-0.5"
            aria-label={`${t.rating} out of 5 stars`}
          >
            {Array.from({ length: 5 }).map((_, idx) => (
              <motion.span
                key={idx}
                initial={{ opacity: 0, scale: 0.5 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{
                  duration: 0.3,
                  ease: EASE_PREMIUM,
                  delay: 0.1 + idx * 0.06,
                }}
              >
                <Star
                  className={
                    idx < t.rating
                      ? "h-3.5 w-3.5 fill-forest text-forest"
                      : "h-3.5 w-3.5 text-forest/25"
                  }
                  strokeWidth={2}
                />
              </motion.span>
            ))}
          </span>
        </div>

        {/* Quote */}
        <div className="relative">
          <Quote
            className="absolute -top-1 -left-1 h-6 w-6 text-moss/70"
            strokeWidth={2}
            aria-hidden="true"
          />
          <p className="text-pretty pl-7 text-[15px] leading-relaxed text-forest/85">
            &ldquo;{t.story}&rdquo;
          </p>
        </div>

        {/* Footer accent */}
        <div className="mt-1 flex items-center gap-2 border-t border-forest/10 pt-4">
          <span className="h-1.5 w-1.5 rounded-full bg-moss" />
          <span className="text-[10px] uppercase tracking-[0.25em] text-forest/50">
            Verified PlantMedic user
          </span>
        </div>
      </article>
    </div>
  );
}

/* ------------------------------------------------------------------
 *  Orbit card — small glass disc
 * ----------------------------------------------------------------*/

function OrbitCard({ t }: { t: Testimonial }) {
  return (
    <div className="relative w-[124px]">
      {/* Soft glow */}
      <div
        aria-hidden
        className="absolute -inset-2 rounded-[1.8rem] bg-gradient-to-br from-sage/35 to-forest/15 blur-md"
      />
      <div className="relative flex flex-col items-center gap-2 rounded-[1.6rem] border border-cream/30 bg-cream/30 px-3 py-4 text-center shadow-[0_18px_30px_-22px_rgba(1,71,46,0.5)] backdrop-blur-xl transition-transform duration-500 hover:scale-[1.06]">
        <span
          className={`flex h-12 w-12 items-center justify-center rounded-full font-display text-base shadow-inner ${TONE_BADGE[t.tone]}`}
          aria-hidden="true"
        >
          {t.initials}
        </span>
        <div className="min-w-0 w-full">
          <p className="truncate font-display text-[13px] leading-none text-forest">
            {t.name}
          </p>
          <p className="mt-1.5 text-[9px] uppercase tracking-[0.16em] text-forest/55">
            {t.crop}
          </p>
        </div>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------
 *  Desktop carousel arrow button
 * ----------------------------------------------------------------*/

function CarouselArrow({
  direction,
  onClick,
}: {
  direction: "prev" | "next";
  onClick: () => void;
}) {
  const Icon = direction === "prev" ? ChevronLeft : ChevronRight;
  const label = direction === "prev" ? "Previous testimonial" : "Next testimonial";
  return (
    <motion.button
      type="button"
      onClick={onClick}
      aria-label={label}
      whileHover={{ scale: 1.08 }}
      whileTap={{ scale: 0.92 }}
      transition={{ duration: 0.2, ease: EASE_PREMIUM }}
      className={`pointer-events-auto flex h-12 w-12 items-center justify-center rounded-full border border-forest/15 bg-cream/70 text-forest shadow-[0_10px_25px_-12px_rgba(1,71,46,0.4)] backdrop-blur-md transition-colors hover:bg-forest hover:text-cream focus:outline-none focus-visible:ring-2 focus-visible:ring-forest/60 focus-visible:ring-offset-2 focus-visible:ring-offset-cream ${
        direction === "prev" ? "ml-2" : "mr-2"
      }`}
    >
      <Icon className="h-5 w-5" strokeWidth={2.4} />
    </motion.button>
  );
}

/* ------------------------------------------------------------------
 *  Mobile carousel — single card with swipe + drag
 * ----------------------------------------------------------------*/

function MobileCarousel({
  active,
  direction,
  onNext,
  onPrev,
}: {
  active: number;
  direction: number;
  onNext: () => void;
  onPrev: () => void;
}) {
  const handleDragEnd = useCallback(
    (_e: unknown, info: PanInfo) => {
      if (info.offset.x < -SWIPE_THRESHOLD) onNext();
      else if (info.offset.x > SWIPE_THRESHOLD) onPrev();
    },
    [onNext, onPrev]
  );

  const t = TESTIMONIALS[active];

  return (
    <div className="mt-12 md:hidden">
      <motion.div
        drag="x"
        dragConstraints={{ left: 0, right: 0 }}
        dragElastic={0.2}
        onDragEnd={handleDragEnd}
        className="cursor-grab active:cursor-grabbing"
        style={{ touchAction: "pan-y" }}
      >
        <AnimatePresence mode="wait" custom={direction}>
          <motion.div
            key={active}
            custom={direction}
            initial={{ opacity: 0, x: direction > 0 ? 60 : -60, scale: 0.95 }}
            animate={{ opacity: 1, x: 0, scale: 1 }}
            exit={{ opacity: 0, x: direction > 0 ? -60 : 60, scale: 0.95 }}
            transition={{ duration: 0.5, ease: EASE_PREMIUM }}
          >
            <div className="flex justify-center">
              <CenterCard t={t} />
            </div>
          </motion.div>
        </AnimatePresence>
      </motion.div>

      {/* Mobile arrow buttons (below the card) */}
      <div className="mt-6 flex items-center justify-center gap-4">
        <button
          type="button"
          onClick={onPrev}
          aria-label="Previous testimonial"
          className="flex h-11 w-11 items-center justify-center rounded-full border border-forest/15 bg-cream/70 text-forest backdrop-blur-md transition hover:bg-forest hover:text-cream"
        >
          <ChevronLeft className="h-5 w-5" strokeWidth={2.4} />
        </button>
        <span className="font-display text-sm text-forest/70">
          {String(active + 1).padStart(2, "0")}
          <span className="text-forest/40"> / {String(N).padStart(2, "0")}</span>
        </span>
        <button
          type="button"
          onClick={onNext}
          aria-label="Next testimonial"
          className="flex h-11 w-11 items-center justify-center rounded-full border border-forest/15 bg-cream/70 text-forest backdrop-blur-md transition hover:bg-forest hover:text-cream"
        >
          <ChevronRight className="h-5 w-5" strokeWidth={2.4} />
        </button>
      </div>
    </div>
  );
}
