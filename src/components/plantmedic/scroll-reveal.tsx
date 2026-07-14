"use client";

import { useEffect } from "react";

/**
 * Global scroll-reveal controller.
 *
 * Observes every element carrying the `.pm-reveal` or `.pm-letter` class and
 * adds `.is-visible` when it enters the viewport. This drives the premium
 * translateY(100px) -> 0 reveal defined in globals.css.
 *
 * Uses a MutationObserver to also pick up elements added AFTER mount (e.g. the
 * ExplainableAI section, which only renders after a diagnosis completes).
 */
export function ScrollReveal() {
  useEffect(() => {
    if (!("IntersectionObserver" in window)) {
      document
        .querySelectorAll<HTMLElement>(".pm-reveal, .pm-letter")
        .forEach((el) => el.classList.add("is-visible"));
      return;
    }

    const io = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add("is-visible");
            io.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.12, rootMargin: "0px 0px -8% 0px" }
    );

    // Observe all current elements.
    const observeAll = () => {
      document
        .querySelectorAll<HTMLElement>(".pm-reveal:not(.is-visible), .pm-letter:not(.is-visible)")
        .forEach((el) => io.observe(el));
    };
    observeAll();

    // Watch for newly added elements (e.g. conditionally-rendered sections).
    const mo = new MutationObserver(() => observeAll());
    mo.observe(document.body, { childList: true, subtree: true });

    return () => {
      io.disconnect();
      mo.disconnect();
    };
  }, []);

  return null;
}
