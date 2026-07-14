"use client";

import { ArrowUpRight } from "lucide-react";

interface Disease {
  img: string;
  crop: string;
  disease: string;
  tag: string;
}

const DISEASES: Disease[] = [
  {
    img: "/images/dis-tomato-blight.png",
    crop: "Tomato",
    disease: "Early Blight",
    tag: "Fungal · Alternaria solani",
  },
  {
    img: "/images/dis-grape-mildew.png",
    crop: "Grape",
    disease: "Powdery Mildew",
    tag: "Fungal · Erysiphe necator",
  },
  {
    img: "/images/dis-apple-scab.png",
    crop: "Apple",
    disease: "Apple Scab",
    tag: "Fungal · Venturia inaequalis",
  },
  {
    img: "/images/dis-potato-blight.png",
    crop: "Potato",
    disease: "Late Blight",
    tag: "Oomycete · Phytophthora infestans",
  },
  {
    img: "/images/dis-corn-rust.png",
    crop: "Corn",
    disease: "Common Rust",
    tag: "Fungal · Puccinia sorghi",
  },
  {
    img: "/images/dis-strawberry-scorch.png",
    crop: "Strawberry",
    disease: "Leaf Scorch",
    tag: "Fungal · Diplocarpon earliana",
  },
];

export function DiseaseAtlas() {
  return (
    <section
      id="atlas"
      className="relative -mt-[3rem] rounded-t-[5rem] bg-olive px-5 pb-24 pt-16 sm:px-8 sm:pt-24"
    >
      <div className="mx-auto max-w-7xl">
        {/* Heading row */}
        <div className="flex flex-col items-start justify-between gap-8 sm:flex-row sm:items-end">
          <div>
            <span className="pm-reveal label-eyebrow block text-forest/60">
              The Atlas — 06 of 38+
            </span>
            <h2
              className="pm-reveal font-display mt-3 text-forest"
              style={{
                fontSize: "clamp(2.5rem, 13vw, 13rem)",
                lineHeight: 0.8,
                letterSpacing: "-0.05em",
              }}
            >
              Diseases
              <br />
              we read
            </h2>
          </div>

          <a
            href="#detect"
            className="pm-reveal group flex h-28 w-28 shrink-0 flex-col items-center justify-center rounded-full bg-forest text-cream transition-all hover:scale-105 sm:h-36 sm:w-36"
            style={{ transitionTimingFunction: "var(--ease-premium)" }}
          >
            <span className="label-eyebrow text-sage">Try it</span>
            <ArrowUpRight
              className="mt-1 h-7 w-7 transition-transform group-hover:rotate-45"
              strokeWidth={2.5}
            />
          </a>
        </div>

        {/* Grid */}
        <div className="mt-14 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {DISEASES.map((d, i) => (
            <article
              key={d.disease}
              className="pm-reveal group relative overflow-hidden rounded-[2.5rem] bg-cream shadow-[0_20px_40px_-20px_rgba(1,71,46,0.35)]"
              style={{ transitionDelay: `${(i % 3) * 90}ms` }}
            >
              <div className="relative aspect-[4/5] overflow-hidden">
                <img
                  src={d.img}
                  alt={`${d.crop} leaf affected by ${d.disease}`}
                  className="h-full w-full object-cover transition-transform duration-[1200ms] ease-out group-hover:scale-110"
                />

                {/* Blur-reveal overlay + button */}
                <div className="absolute inset-0 flex items-end justify-center bg-forest/30 p-5 opacity-0 backdrop-blur-[2px] transition-opacity duration-500 group-hover:opacity-100">
                  <a
                    href="#detect"
                    className="translate-y-8 rounded-full bg-cream px-6 py-3 text-[10px] font-bold uppercase tracking-[0.25em] text-forest transition-transform duration-500 group-hover:translate-y-0"
                    style={{ transitionTimingFunction: "var(--ease-premium)" }}
                  >
                    Diagnose this
                  </a>
                </div>

                {/* crop pill */}
                <span className="absolute left-4 top-4 rounded-full bg-cream/90 px-3 py-1 text-[10px] font-bold uppercase tracking-[0.2em] text-forest backdrop-blur">
                  {d.crop}
                </span>
              </div>

              <div className="flex items-center justify-between gap-3 p-5">
                <div>
                  <h3 className="font-display text-2xl leading-none text-forest">
                    {d.disease}
                  </h3>
                  <p className="mt-2 text-[11px] uppercase tracking-[0.15em] text-forest/55">
                    {d.tag}
                  </p>
                </div>
                <span className="text-2xl text-moss">✶</span>
              </div>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}
