"use client";

import { useEffect, useState } from "react";
import { Leaf, ScanLine } from "lucide-react";

const LINKS = [
  { label: "Detect", href: "#detect" },
  { label: "Atlas", href: "#atlas" },
  { label: "Process", href: "#process" },
  { label: "Datasets", href: "#datasets" },
];

export function Navbar() {
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 24);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  return (
    <header className="fixed inset-x-0 top-0 z-50 flex justify-center px-4 pt-4 sm:pt-5">
      <nav
        className={`flex w-full max-w-6xl items-center justify-between rounded-full px-3 py-2.5 transition-all duration-700 sm:px-4 ${
          scrolled
            ? "bg-forest/85 shadow-[0_18px_50px_-12px_rgba(1,71,46,0.45)] backdrop-blur-xl"
            : "bg-white/10 backdrop-blur-[20px]"
        }`}
        style={{ transitionTimingFunction: "var(--ease-premium)" }}
      >
        {/* Logo */}
        <a
          href="#top"
          className={`flex items-center gap-2 text-sm font-bold uppercase tracking-mega transition-colors sm:text-base ${
            scrolled ? "text-cream" : "text-forest"
          }`}
        >
          <Leaf
            className={`h-4 w-4 ${scrolled ? "text-sage" : "text-moss"}`}
            strokeWidth={2.5}
          />
          <span>-PlantMedic</span>
        </a>

        {/* Center pill links */}
        <ul className="hidden items-center gap-1 md:flex">
          {LINKS.map((l) => (
            <li key={l.href}>
              <a
                href={l.href}
                className={`rounded-full px-4 py-2 text-[10px] font-bold uppercase tracking-[0.2em] transition-colors ${
                  scrolled
                    ? "text-cream/80 hover:bg-cream/10 hover:text-cream"
                    : "text-forest/80 hover:bg-forest/10 hover:text-forest"
                }`}
              >
                {l.label}
              </a>
            </li>
          ))}
        </ul>

        {/* Right CTA */}
        <a
          href="#detect"
          className={`group flex items-center gap-2 rounded-full px-4 py-2 text-[10px] font-bold uppercase tracking-[0.2em] transition-all sm:px-5 ${
            scrolled
              ? "bg-cream text-forest hover:bg-sage"
              : "bg-forest text-cream hover:bg-forest/90"
          }`}
        >
          <ScanLine className="h-3.5 w-3.5" strokeWidth={2.5} />
          <span className="hidden sm:inline">Scan a leaf</span>
          <span className="sm:hidden">Scan</span>
        </a>
      </nav>
    </header>
  );
}
