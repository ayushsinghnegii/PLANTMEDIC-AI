"use client";

import { useCallback, useRef, useState } from "react";
import {
  MoveHorizontal,
  CircleDot,
  Sun,
  CloudFog,
  Sparkles,
} from "lucide-react";

interface Bullet {
  icon: typeof CircleDot;
  text: string;
}

const BULLETS: Bullet[] = [
  {
    icon: CircleDot,
    text: "Concentric rings with dark centres — classic early blight.",
  },
  {
    icon: Sun,
    text: "Yellow halo around a lesion — infection is actively spreading.",
  },
  {
    icon: CloudFog,
    text: "White powdery patches on the surface — powdery mildew.",
  },
];

const MIN_PCT = 0;
const MAX_PCT = 100;
const KEYBOARD_STEP = 4;

export function BeforeAfter() {
  const containerRef = useRef<HTMLDivElement>(null);
  const [position, setPosition] = useState(50);
  const [isDragging, setIsDragging] = useState(false);

  const updateFromClientX = useCallback((clientX: number) => {
    const el = containerRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const pct = ((clientX - rect.left) / rect.width) * 100;
    setPosition(Math.max(MIN_PCT, Math.min(MAX_PCT, pct)));
  }, []);

  const handlePointerDown = useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => {
      e.preventDefault();
      (e.currentTarget as HTMLElement).setPointerCapture?.(e.pointerId);
      setIsDragging(true);
      updateFromClientX(e.clientX);
    },
    [updateFromClientX]
  );

  const handlePointerMove = useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => {
      if (!isDragging) return;
      updateFromClientX(e.clientX);
    },
    [isDragging, updateFromClientX]
  );

  const handlePointerUp = useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => {
      (e.currentTarget as HTMLElement).releasePointerCapture?.(e.pointerId);
      setIsDragging(false);
    },
    []
  );

  const handleKeyDown = useCallback(
    (e: React.KeyboardEvent<HTMLButtonElement>) => {
      if (e.key === "ArrowLeft") {
        e.preventDefault();
        setPosition((p) => Math.max(MIN_PCT, p - KEYBOARD_STEP));
      } else if (e.key === "ArrowRight") {
        e.preventDefault();
        setPosition((p) => Math.min(MAX_PCT, p + KEYBOARD_STEP));
      } else if (e.key === "Home") {
        e.preventDefault();
        setPosition(MIN_PCT);
      } else if (e.key === "End") {
        e.preventDefault();
        setPosition(MAX_PCT);
      }
    },
    []
  );

  // Apply smooth transition only when NOT dragging (release snaps).
  const release = "cubic-bezier(0.16,1,0.3,1)";
  const motionStyle = isDragging
    ? undefined
    : {
        transition: `clip-path 0.5s ${release}, left 0.5s ${release}`,
      };

  return (
    <section
      id="compare"
      className="relative -mt-[3rem] rounded-t-[5rem] bg-olive px-5 pb-24 pt-16 sm:px-8 sm:pt-24"
    >
      <div className="mx-auto max-w-7xl">
        {/* Heading row */}
        <div className="flex flex-col items-start justify-between gap-8 sm:flex-row sm:items-end">
          <div>
            <span className="pm-reveal label-eyebrow block text-forest/60">
              See the difference — Fark dekho
            </span>
            <h2
              className="pm-reveal font-display mt-3 text-forest"
              style={{
                fontSize: "clamp(2.5rem, 11vw, 10rem)",
                lineHeight: 0.8,
                letterSpacing: "-0.05em",
              }}
            >
              Healthy vs
              <br />
              diseased.
            </h2>
          </div>
          <p className="pm-reveal max-w-sm text-pretty text-forest/70">
            Drag the handle to wipe between a thriving tomato leaf and one
            surrendering to early blight. The signs you catch today decide the
            harvest you keep tomorrow.
          </p>
        </div>

        {/* Slider card */}
        <div className="pm-reveal mt-12">
          <div
            ref={containerRef}
            className="relative aspect-square w-full cursor-ew-resize select-none overflow-hidden rounded-[3rem] shadow-[0_30px_60px_-30px_rgba(1,71,46,0.55)] sm:aspect-[4/3]"
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            onPointerCancel={handlePointerUp}
            style={{ touchAction: "none" }}
            role="group"
            aria-label="Healthy versus diseased leaf comparison slider"
          >
            {/* Healthy leaf — full base layer */}
            <img
              src="/images/healthy-leaf.png"
              alt="Vibrant healthy green tomato leaf with no damage"
              className="absolute inset-0 h-full w-full object-cover"
              draggable={false}
              aria-hidden={false}
            />

            {/* Diseased leaf — clipped from the left by `position`% */}
            <img
              src="/images/dis-tomato-blight.png"
              alt="Tomato leaf affected by early blight, with dark concentric-ring lesions"
              className="absolute inset-0 h-full w-full object-cover"
              draggable={false}
              style={{
                clipPath: `inset(0 0 0 ${position}%)`,
                ...motionStyle,
              }}
              aria-hidden={false}
            />

            {/* Top-left chip — HEALTHY */}
            <span className="pointer-events-none absolute left-4 top-4 rounded-full bg-cream/90 px-3 py-1.5 text-[10px] font-bold uppercase tracking-[0.25em] text-forest backdrop-blur">
              Healthy
            </span>
            {/* Top-right chip — DISEASED */}
            <span className="pointer-events-none absolute right-4 top-4 rounded-full bg-forest/90 px-3 py-1.5 text-[10px] font-bold uppercase tracking-[0.25em] text-cream backdrop-blur">
              Diseased
            </span>

            {/* Vertical divider line + handle */}
            <div
              className="pointer-events-none absolute top-0 bottom-0"
              style={{
                left: `${position}%`,
                transform: "translateX(-50%)",
                ...motionStyle,
              }}
            >
              <div className="absolute top-0 bottom-0 left-1/2 w-0.5 -translate-x-1/2 bg-cream shadow-[0_0_12px_rgba(1,71,46,0.4)]" />
              <button
                type="button"
                role="slider"
                tabIndex={0}
                aria-label={`Comparison slider at ${Math.round(
                  position
                )} percent — use left and right arrow keys to adjust`}
                aria-valuemin={MIN_PCT}
                aria-valuemax={MAX_PCT}
                aria-valuenow={Math.round(position)}
                onKeyDown={handleKeyDown}
                className="absolute top-1/2 left-1/2 flex h-14 w-14 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full bg-forest text-sage shadow-[0_10px_30px_-5px_rgba(1,71,46,0.4)] outline-none ring-cream/0 transition focus-visible:ring-2 focus-visible:ring-cream focus-visible:ring-offset-2 focus-visible:ring-offset-forest"
                style={{ transitionTimingFunction: release }}
              >
                <MoveHorizontal className="h-6 w-6" strokeWidth={2.4} />
              </button>
            </div>

            {/* Hint pill (bottom center, fades on first drag) */}
            {!isDragging && position === 50 && (
              <span className="pointer-events-none absolute bottom-4 left-1/2 -translate-x-1/2 rounded-full bg-forest/80 px-4 py-2 text-[10px] font-bold uppercase tracking-[0.25em] text-cream backdrop-blur">
                Drag to compare
              </span>
            )}
          </div>
        </div>

        {/* What-to-look-for bullets */}
        <ul className="mt-10 grid grid-cols-1 gap-4 sm:grid-cols-3">
          {BULLETS.map((b, i) => {
            const Icon = b.icon;
            return (
              <li
                key={b.text}
                className="pm-reveal flex items-start gap-4 rounded-[2rem] bg-cream/70 p-5 sm:p-6"
                style={{ transitionDelay: `${i * 90}ms` }}
              >
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-forest text-cream">
                  <Icon className="h-5 w-5" strokeWidth={2.2} />
                </span>
                <p className="text-pretty text-sm leading-relaxed text-forest/80">
                  {b.text}
                </p>
              </li>
            );
          })}
        </ul>

        {/* Tiny footer flourish */}
        <p className="pm-reveal mt-10 flex items-center justify-center gap-2 text-[11px] uppercase tracking-[0.3em] text-forest/50">
          <Sparkles className="h-3.5 w-3.5" strokeWidth={2.4} />
          Early eyes save the harvest
        </p>
      </div>
    </section>
  );
}
