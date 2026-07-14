"use client";

import { Database, Layers, Zap, Globe2 } from "lucide-react";

const DATASETS = [
  {
    name: "PlantVillage",
    desc: "54,000+ leaf images across 14 crop species and 26 diseases — the canonical open dataset for foliar pathology.",
  },
  {
    name: "PlantDoc",
    desc: "Field-condition photos (not lab) covering 13 plant species and 27 classes, teaching the model real-world variability.",
  },
  {
    name: "Plant Pathology 2021",
    desc: "Apple foliar disease challenge — powdery mildew, frog-eye leaf spot, rust and complex multi-disease samples.",
  },
];

const STATS = [
  { icon: Layers, value: "38+", label: "Disease classes" },
  { icon: Database, value: "3", label: "Reference datasets" },
  { icon: Zap, value: "<10s", label: "To a diagnosis" },
  { icon: Globe2, value: "14", label: "Crop species" },
];

export function Datasets() {
  return (
    <section
      id="datasets"
      className="relative -mt-[3rem] rounded-t-[5rem] bg-olive px-5 pb-24 pt-16 sm:px-8 sm:pt-24"
    >
      <div className="mx-auto max-w-7xl">
        <div className="grid grid-cols-1 gap-10 lg:grid-cols-12">
          <div className="lg:col-span-5">
            <span className="pm-reveal label-eyebrow block text-forest/60">
              Trained on the canon
            </span>
            <h2
              className="pm-reveal font-display mt-3 text-forest"
              style={{
                fontSize: "clamp(2.5rem, 10vw, 9rem)",
                lineHeight: 0.8,
                letterSpacing: "-0.05em",
              }}
            >
              Grounded
              <br />
              in data.
            </h2>
            <p className="pm-reveal mt-6 max-w-sm text-pretty text-forest/70">
              PlantMedic's vision reasoning is anchored to the three benchmark
              datasets the plant-pathology community trusts most. The result is
              a diagnosis you can act on.
            </p>

            {/* stats */}
            <div className="pm-reveal mt-8 grid grid-cols-2 gap-4">
              {STATS.map((s) => {
                const Icon = s.icon;
                return (
                  <div
                    key={s.label}
                    className="rounded-[1.5rem] bg-cream/70 p-4"
                  >
                    <Icon className="h-5 w-5 text-forest" strokeWidth={2.5} />
                    <p className="font-display mt-2 text-4xl text-forest">
                      {s.value}
                    </p>
                    <p className="mt-1 text-[10px] uppercase tracking-[0.2em] text-forest/55">
                      {s.label}
                    </p>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="lg:col-span-7">
            <ul className="flex flex-col gap-4">
              {DATASETS.map((d, i) => (
                <li
                  key={d.name}
                  className="pm-reveal flex flex-col gap-3 rounded-[2.5rem] bg-cream p-6 shadow-[0_20px_40px_-20px_rgba(1,71,46,0.3)] sm:flex-row sm:items-center sm:gap-6 sm:p-8"
                  style={{ transitionDelay: `${i * 90}ms` }}
                >
                  <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-full bg-forest font-display text-2xl text-cream">
                    {String(i + 1).padStart(2, "0")}
                  </div>
                  <div>
                    <h3 className="font-display text-2xl text-forest sm:text-3xl">
                      {d.name}
                    </h3>
                    <p className="mt-2 text-sm text-forest/70 sm:text-base">
                      {d.desc}
                    </p>
                  </div>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>
    </section>
  );
}
