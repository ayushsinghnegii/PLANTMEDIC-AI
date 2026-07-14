"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";

interface SplitTextProps {
  text: string;
  className?: string;
  /** per-letter delay in ms */
  step?: number;
  /** initial delay in ms before the first letter starts */
  baseDelay?: number;
  as?: "h1" | "h2" | "h3" | "span";
}

/**
 * Splits text into individual letters, each wrapped in a span carrying the
 * `.pm-letter` class with a staggered `transitionDelay`. Pair with the
 * <ScrollReveal/> controller to trigger the reveal.
 */
export function SplitText({
  text,
  className = "",
  step = 50,
  baseDelay = 0,
  as = "h1",
}: SplitTextProps) {
  const Tag = as;
  const letters = Array.from(text);
  return (
    <Tag
      className={`font-display ${className}`}
      aria-label={text}
      style={{ lineHeight: 0.75, letterSpacing: "-0.04em" }}
    >
      {letters.map((ch, i) => (
        <span
          key={`${ch}-${i}`}
          className="pm-letter"
          aria-hidden
          style={{
            transitionDelay: `${baseDelay + i * step}ms`,
            whiteSpace: ch === " " ? "pre" : "normal",
          }}
        >
          {ch}
        </span>
      ))}
    </Tag>
  );
}

/**
 * Lightweight parallax wrapper. Translates its child on the Y axis based on
 * scroll depth, multiplied by `speed`. Mirrors the spec's "speed factor 0.05".
 */
export function Parallax({
  children,
  speed = 0.05,
  className = "",
}: {
  children: ReactNode;
  speed?: number;
  className?: string;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [offset, setOffset] = useState(0);

  useEffect(() => {
    let raf = 0;
    const onScroll = () => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => {
        const el = ref.current;
        if (!el) return;
        const rect = el.getBoundingClientRect();
        const center = rect.top + rect.height / 2 - window.innerHeight / 2;
        setOffset(-center * speed);
      });
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
      cancelAnimationFrame(raf);
    };
  }, [speed]);

  return (
    <div
      ref={ref}
      className={className}
      style={{ transform: `translate3d(0, ${offset.toFixed(2)}px, 0)` }}
    >
      {children}
    </div>
  );
}
