"use client";

import { useState } from "react";
import { Leaf, ArrowRight, Github, Twitter, Instagram } from "lucide-react";

const COLS: { title: string; links: string[] }[] = [
  {
    title: "Product",
    links: ["Detect", "Atlas", "Process", "Datasets", "API"],
  },
  {
    title: "Company",
    links: ["About", "Research", "Careers", "Press", "Contact"],
  },
];

export function Footer() {
  const [email, setEmail] = useState("");
  const [sent, setSent] = useState(false);

  const onSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.includes("@")) return;
    setSent(true);
    setEmail("");
    setTimeout(() => setSent(false), 4000);
  };

  return (
    <footer className="relative mt-auto rounded-t-[5rem] bg-forest px-5 pb-10 pt-20 text-sage sm:px-8">
      <div className="mx-auto max-w-7xl">
        <div className="grid grid-cols-1 gap-12 lg:grid-cols-12">
          {/* Newsletter — left 6 cols */}
          <div className="lg:col-span-6">
            <span className="label-eyebrow text-sage/60">The Dispatch</span>
            <h3
              className="font-display mt-4 text-cream"
              style={{
                fontSize: "clamp(2.5rem, 7vw, 5.5rem)",
                lineHeight: 0.85,
                letterSpacing: "-0.04em",
              }}
            >
              Leaf notes,
              <br />
              monthly.
            </h3>
            <p className="mt-4 max-w-md text-sm text-sage/70">
              Field guides, new disease classes and remedy research — delivered
              once a month. No spam, ever.
            </p>

            <form
              onSubmit={onSubmit}
              className="mt-8 flex max-w-md items-center gap-3 border-b border-sage/40 pb-2"
            >
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="your@email.com"
                className="w-full bg-transparent text-base uppercase tracking-[0.15em] text-cream placeholder:text-sage/40 focus:outline-none"
                aria-label="Email address"
              />
              <button
                type="submit"
                aria-label="Subscribe"
                className="group flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-cream text-forest transition-transform hover:scale-110"
              >
                <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" strokeWidth={2.5} />
              </button>
            </form>
            <p className="mt-3 h-4 text-[11px] uppercase tracking-[0.2em] text-sage/60">
              {sent ? "✶ You're on the list. Welcome aboard." : "\u00A0"}
            </p>
          </div>

          {/* Link columns — right 6 cols */}
          <div className="grid grid-cols-2 gap-8 lg:col-span-6 lg:grid-cols-2">
            {COLS.map((col) => (
              <div key={col.title} className="flex flex-col gap-4">
                <h4 className="text-[11px] font-bold uppercase tracking-[0.25em] text-cream">
                  {col.title}
                </h4>
                <ul className="flex flex-col gap-3">
                  {col.links.map((l) => (
                    <li key={l}>
                      <a
                        href="#"
                        className="text-[11px] font-bold uppercase tracking-[0.2em] text-sage/70 transition-colors hover:text-cream"
                      >
                        {l}
                      </a>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </div>

        {/* Big wordmark */}
        <div className="mt-16 overflow-hidden">
          <p
            className="font-display text-cream/95"
            style={{
              fontSize: "clamp(4rem, 22vw, 22rem)",
              lineHeight: 0.8,
              letterSpacing: "-0.05em",
            }}
          >
            PlantMedic
          </p>
        </div>

        {/* Bottom bar */}
        <div className="mt-8 flex flex-col items-start justify-between gap-4 border-t border-sage/15 pt-6 opacity-30 sm:flex-row sm:items-center">
          <div className="flex items-center gap-2">
            <Leaf className="h-4 w-4" strokeWidth={2.5} />
            <span className="text-[11px] font-bold uppercase tracking-[0.2em]">
              © 2025 PlantMedic — All rights reserved
            </span>
          </div>
          <div className="flex items-center gap-5">
            <a href="#" aria-label="GitHub" className="hover:text-cream">
              <Github className="h-4 w-4" strokeWidth={2} />
            </a>
            <a href="#" aria-label="Twitter" className="hover:text-cream">
              <Twitter className="h-4 w-4" strokeWidth={2} />
            </a>
            <a href="#" aria-label="Instagram" className="hover:text-cream">
              <Instagram className="h-4 w-4" strokeWidth={2} />
            </a>
            <span className="text-[11px] font-bold uppercase tracking-[0.2em]">
              Privacy · Terms
            </span>
          </div>
        </div>
      </div>
    </footer>
  );
}
