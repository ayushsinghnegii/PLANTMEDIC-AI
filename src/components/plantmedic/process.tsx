"use client";

import { UploadCloud, ScanSearch, FlaskConical } from "lucide-react";

const STEPS = [
  {
    n: "01",
    icon: UploadCloud,
    title: "Upload or scan",
    body: "Drop a leaf photo or snap one live in the browser. JPEG, PNG or WebP — the closer and clearer, the sharper the read.",
  },
  {
    n: "02",
    icon: ScanSearch,
    title: "The model reads",
    body: "A vision model grounded in PlantVillage, PlantDoc and Plant Pathology 2021 inspects lesions, colour, margin and pattern to classify the condition.",
  },
  {
    n: "03",
    icon: FlaskConical,
    title: "Get the remedy",
    body: "Receive severity, symptoms, the causal pathogen and a full remedy — immediate actions, organic options and prevention.",
  },
];

export function Process() {
  return (
    <section
      id="process"
      className="relative -mt-[3rem] rounded-t-[5rem] bg-cream px-5 pb-24 pt-16 sm:px-8 sm:pt-24"
    >
      <div className="mx-auto max-w-7xl">
        <div className="grid grid-cols-1 gap-10 sm:grid-cols-12">
          <div className="sm:col-span-5">
            <span className="pm-reveal label-eyebrow block text-forest/60">
              The Process
            </span>
            <h2
              className="pm-reveal font-display mt-3 text-forest"
              style={{
                fontSize: "clamp(2.5rem, 11vw, 10rem)",
                lineHeight: 0.8,
                letterSpacing: "-0.05em",
              }}
            >
              Three
              <br />
              breaths.
            </h2>
            <p className="pm-reveal mt-6 max-w-sm text-pretty text-forest/70">
              No forms, no lab queue. From photograph to prescription in the
              time it takes a leaf to fall.
            </p>
          </div>

          <div className="sm:col-span-7">
            <ol className="flex flex-col gap-5">
              {STEPS.map((s, i) => {
                const Icon = s.icon;
                return (
                  <li
                    key={s.n}
                    className="pm-reveal group flex items-start gap-5 rounded-[2.5rem] bg-olive/60 p-6 transition-colors hover:bg-olive sm:p-8"
                    style={{ transitionDelay: `${i * 80}ms` }}
                  >
                    <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-forest text-cream">
                      <Icon className="h-6 w-6" strokeWidth={2} />
                    </div>
                    <div className="flex-1">
                      <div className="flex items-baseline gap-3">
                        <span className="font-display text-3xl text-moss">
                          {s.n}
                        </span>
                        <h3 className="font-display text-2xl text-forest sm:text-3xl">
                          {s.title}
                        </h3>
                      </div>
                      <p className="mt-3 max-w-md text-pretty text-sm text-forest/70 sm:text-base">
                        {s.body}
                      </p>
                    </div>
                  </li>
                );
              })}
            </ol>
          </div>
        </div>
      </div>
    </section>
  );
}
