"use client";

/**
 * Section — AI Medicine Comparator
 * =====================================================================
 * Premium glass card comparison of organic vs chemical medicines for the
 * detected disease. Sits immediately below the Treatment Timeline.
 *
 * Reads the medicines from the treatment-plan broadcast (via a window
 * CustomEvent "plantmedic:treatment-plan") so it stays in sync with the
 * Treatment Timeline section above it.
 *
 * Features:
 *   - Filter chips: All / Organic / Chemical
 *   - Per-medicine glass card with: name, type pill, effectiveness stars,
 *     recovery days, cost, dosage, repeat interval, best spray time, safety,
 *     advantages, disadvantages, suitable/unsuitable weather, side effects,
 *     availability.
 *   - "AI Recommended" glowing badge on the highlighted medicine.
 *   - "Compare" button per card — selecting two medicines opens a popup
 *     with: Estimated Recovery Speed, Expected Success Rate, Weather
 *     Compatibility, Cost Efficiency, Environmental Impact.
 *
 * If no diagnosis exists yet, an empty state is shown.
 */

import { useEffect, useRef, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  Pill,
  FlaskConical,
  Sprout,
  Star,
  Clock,
  IndianRupee,
  Calendar,
  Sun,
  Moon,
  ShieldCheck,
  ShieldAlert,
  AlertTriangle,
  CheckCircle2,
  XCircle,
  CloudSun,
  CloudRain,
  Activity,
  Leaf,
  TrendingUp,
  Globe2,
  Sparkles,
  X,
  Scale,
} from "lucide-react";
import { useDiagnosis } from "./diagnosis-context";

const EASE_PREMIUM = [0.16, 1, 0.3, 1] as const;

type MedicineType = "organic" | "chemical";
type SafetyLevel = "Safe" | "Moderate" | "Caution" | "High Caution";
type TimeOfDay = "Morning" | "Evening" | "Either";

interface Medicine {
  name: string;
  type: MedicineType;
  effectiveness: number;
  recoveryDays: number;
  costEstimate: string;
  dosage: string;
  repeatInterval: string;
  bestTime: TimeOfDay;
  safety: SafetyLevel;
  advantages: string[];
  disadvantages: string[];
  suitableWeather: string[];
  unsuitableWeather: string[];
  sideEffects: string[];
  availability: string;
  aiRecommended?: boolean;
}

interface Plan {
  diseaseName: string;
  plantType: string;
  recoveryDays: number;
  aiIntro: string;
  timeline: unknown[];
  medicines: Medicine[];
}

type Filter = "all" | "organic" | "chemical";

export function MedicineComparator() {
  const { result, hasDiagnosis, diagnosisNonce } = useDiagnosis();
  const [plan, setPlan] = useState<Plan | null>(null);
  const [loading, setLoading] = useState(false);
  const [filter, setFilter] = useState<Filter>("all");
  const [compareSelection, setCompareSelection] = useState<Medicine[]>([]);
  const [popupOpen, setPopupOpen] = useState(false);
  const requestedForRef = useRef<number>(-1);

  useEffect(() => {
    if (!hasDiagnosis || !result) return;
    if (requestedForRef.current === diagnosisNonce) return;
    requestedForRef.current = diagnosisNonce;

    let cancelled = false;
    const controller = new AbortController();
    Promise.resolve().then(() => {
      if (!cancelled) setLoading(true);
    });

    fetch("/api/treatment-plan", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        disease: {
          diseaseName: result.diseaseName,
          plantType: result.plantType,
          severity: result.severity,
        },
      }),
      signal: controller.signal,
    })
      .then((r) => r.json())
      .then((data) => {
        if (!cancelled && data.success) {
          setPlan(data.plan);
          setCompareSelection([]);
          setLoading(false);
        }
      })
      .catch(() => {});

    return () => {
      cancelled = true;
      controller.abort();
    };
  }, [hasDiagnosis, result, diagnosisNonce]);

  const medicines = plan?.medicines ?? [];
  const filtered = filter === "all" ? medicines : medicines.filter((m) => m.type === filter);

  const toggleCompare = (m: Medicine) => {
    setCompareSelection((prev) => {
      const exists = prev.find((x) => x.name === m.name);
      if (exists) return prev.filter((x) => x.name !== m.name);
      if (prev.length >= 2) return [prev[1], m];
      return [...prev, m];
    });
  };

  return (
    <section
      id="medicine-comparator"
      className="relative -mt-[3rem] rounded-t-[5rem] bg-cream px-5 pb-24 pt-16 sm:px-8 sm:pt-24"
    >
      <div
        aria-hidden
        className="pointer-events-none absolute inset-x-0 top-0 h-32 rounded-t-[5rem]"
        style={{
          background:
            "linear-gradient(180deg, rgba(233,237,201,0.6) 0%, rgba(254,250,224,0) 100%)",
        }}
      />

      <div className="relative z-10 mx-auto max-w-7xl">
        {/* Heading */}
        <div className="flex flex-col items-start justify-between gap-6 sm:flex-row sm:items-end">
          <div>
            <span className="pm-reveal label-eyebrow block text-forest/60">
              Treatment Comparison — AI Curated
            </span>
            <h2
              className="pm-reveal font-display mt-3 text-forest"
              style={{
                fontSize: "clamp(2.5rem, 11vw, 10rem)",
                lineHeight: 0.8,
                letterSpacing: "-0.05em",
              }}
            >
              Medicine
              <br />
              Comparator.
            </h2>
          </div>
          <p className="pm-reveal max-w-sm text-pretty text-sm text-forest/70 sm:text-right sm:text-base">
            {plan
              ? `Compare the most effective treatments for ${plan.diseaseName} on ${plan.plantType}. Pick two medicines to see a head-to-head AI comparison.`
              : "Compare the most effective treatments for the detected disease. Pick two medicines for a detailed head-to-head AI comparison."}
          </p>
        </div>

        {/* Body */}
        {!hasDiagnosis ? (
          <EmptyState message="Run a diagnosis above. The AI will surface organic and chemical medicine options tailored to your detected disease." />
        ) : loading || !plan ? (
          <LoadingState />
        ) : (
          <>
            {/* Filter + compare toolbar */}
            <motion.div
              initial={{ opacity: 0, y: 12 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ duration: 0.6, ease: EASE_PREMIUM }}
              className="mt-8 flex flex-wrap items-center gap-3 rounded-[1.5rem] border border-forest/15 bg-olive/40 p-3 backdrop-blur-md"
            >
              <FilterChip active={filter === "all"} onClick={() => setFilter("all")} label="All" count={medicines.length} />
              <FilterChip
                active={filter === "organic"}
                onClick={() => setFilter("organic")}
                label="Organic"
                icon={Sprout}
                count={medicines.filter((m) => m.type === "organic").length}
              />
              <FilterChip
                active={filter === "chemical"}
                onClick={() => setFilter("chemical")}
                label="Chemical"
                icon={FlaskConical}
                count={medicines.filter((m) => m.type === "chemical").length}
              />
              <div className="ml-auto flex items-center gap-3">
                <span className="text-[10px] uppercase tracking-[0.2em] text-forest/55">
                  Compare ({compareSelection.length}/2)
                </span>
                <button
                  type="button"
                  disabled={compareSelection.length !== 2}
                  onClick={() => setPopupOpen(true)}
                  className={`inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-[10px] font-bold uppercase tracking-[0.2em] transition-all ${
                    compareSelection.length === 2
                      ? "bg-forest text-cream hover:scale-105"
                      : "cursor-not-allowed border border-forest/20 text-forest/40"
                  }`}
                >
                  <Scale className="h-3 w-3" strokeWidth={2.5} />
                  Compare now
                </button>
              </div>
            </motion.div>

            {/* Cards grid */}
            <div className="mt-8 grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
              {filtered.map((m, i) => (
                <MedicineCard
                  key={m.name}
                  medicine={m}
                  index={i}
                  selected={compareSelection.some((x) => x.name === m.name)}
                  onToggleCompare={() => toggleCompare(m)}
                />
              ))}
            </div>
          </>
        )}
      </div>

      {/* Comparison popup */}
      <AnimatePresence>
        {popupOpen && compareSelection.length === 2 && (
          <ComparePopup
            a={compareSelection[0]}
            b={compareSelection[1]}
            onClose={() => setPopupOpen(false)}
          />
        )}
      </AnimatePresence>
    </section>
  );
}

// =====================================================================
// Filter chip
// =====================================================================
function FilterChip({
  active,
  onClick,
  label,
  icon: Icon,
  count,
}: {
  active: boolean;
  onClick: () => void;
  label: string;
  icon?: React.ComponentType<{ className?: string; strokeWidth?: number }>;
  count: number;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-[10px] font-bold uppercase tracking-[0.2em] transition-all ${
        active
          ? "bg-forest text-cream"
          : "bg-cream/70 text-forest/65 hover:bg-cream"
      }`}
    >
      {Icon && <Icon className="h-3 w-3" strokeWidth={2.5} />}
      {label}
      <span className={`rounded-full px-1.5 text-[9px] ${active ? "bg-cream/20" : "bg-forest/10"}`}>
        {count}
      </span>
    </button>
  );
}

// =====================================================================
// Medicine card
// =====================================================================
function MedicineCard({
  medicine,
  index,
  selected,
  onToggleCompare,
}: {
  medicine: Medicine;
  index: number;
  selected: boolean;
  onToggleCompare: () => void;
}) {
  const isOrganic = medicine.type === "organic";
  const stars = Math.round(medicine.effectiveness / 20); // 0..5

  return (
    <motion.div
      initial={{ opacity: 0, y: 30 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: "-10% 0px" }}
      transition={{ duration: 0.7, delay: index * 0.08, ease: EASE_PREMIUM }}
      whileHover={{ scale: 1.02, y: -4 }}
      className={`group relative overflow-hidden rounded-[2rem] border p-5 backdrop-blur-md transition-shadow ${
        selected
          ? "border-forest bg-sage/40 shadow-[0_18px_40px_-15px_rgba(1,71,46,0.5)]"
          : medicine.aiRecommended
          ? "border-forest/40 bg-cream/80 hover:shadow-[0_18px_40px_-15px_rgba(1,71,46,0.35)]"
          : "border-forest/15 bg-cream/70 hover:bg-cream"
      }`}
      style={{ transform: "translateZ(0)" }}
    >
      {/* AI Recommended glow */}
      {medicine.aiRecommended && (
        <div
          aria-hidden
          className="pointer-events-none absolute -inset-1 opacity-60 blur-xl"
          style={{
            background:
              "radial-gradient(60% 50% at 50% 0%, rgba(204,213,174,0.6), transparent 70%)",
          }}
        />
      )}

      <div className="relative z-10">
        {/* Top row: name + type pill */}
        <div className="flex items-start justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <div
                className={`flex h-9 w-9 items-center justify-center rounded-xl ${
                  isOrganic ? "bg-moss/30 text-forest" : "bg-forest/10 text-forest"
                }`}
              >
                {isOrganic ? <Sprout className="h-4 w-4" strokeWidth={2.4} /> : <FlaskConical className="h-4 w-4" strokeWidth={2.4} />}
              </div>
              <span
                className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[9px] font-bold uppercase tracking-[0.2em] ${
                  isOrganic ? "bg-moss/30 text-forest" : "bg-forest/10 text-forest"
                }`}
              >
                {medicine.type}
              </span>
            </div>
            <h3 className="font-display mt-2 text-xl leading-tight text-forest sm:text-2xl">
              {medicine.name}
            </h3>
          </div>
          {medicine.aiRecommended && (
            <motion.span
              initial={{ scale: 0 }}
              animate={{ scale: 1 }}
              transition={{ duration: 0.5, delay: 0.2, type: "spring", bounce: 0.4 }}
              className="inline-flex shrink-0 items-center gap-1 rounded-full bg-forest px-2.5 py-1 text-[9px] font-bold uppercase tracking-[0.2em] text-cream"
              style={{ boxShadow: "0 0 12px 2px rgba(1,71,46,0.5)" }}
            >
              <Sparkles className="h-2.5 w-2.5" strokeWidth={2.5} />
              AI Pick
            </motion.span>
          )}
        </div>

        {/* Effectiveness stars + recovery */}
        <div className="mt-4 grid grid-cols-2 gap-3">
          <div className="rounded-2xl border border-forest/10 bg-olive/30 p-3">
            <span className="label-eyebrow text-forest/60">Effectiveness</span>
            <div className="mt-1 flex items-center gap-0.5">
              {Array.from({ length: 5 }).map((_, i) => (
                <Star
                  key={i}
                  className={`h-3.5 w-3.5 ${i < stars ? "text-forest" : "text-forest/20"}`}
                  fill={i < stars ? "currentColor" : "none"}
                  strokeWidth={2}
                />
              ))}
              <span className="ml-1.5 font-display text-sm text-forest">{medicine.effectiveness}%</span>
            </div>
          </div>
          <div className="rounded-2xl border border-forest/10 bg-olive/30 p-3">
            <span className="label-eyebrow text-forest/60">Recovery</span>
            <div className="mt-1 flex items-baseline gap-1">
              <span className="font-display text-lg text-forest">{medicine.recoveryDays}</span>
              <span className="text-[10px] uppercase tracking-[0.15em] text-forest/55">days</span>
            </div>
          </div>
        </div>

        {/* Quick stats grid */}
        <div className="mt-3 grid grid-cols-2 gap-2 text-xs">
          <Stat icon={IndianRupee} label="Cost" value={medicine.costEstimate} />
          <Stat icon={Calendar} label="Repeat" value={medicine.repeatInterval} />
          <Stat
            icon={medicine.bestTime === "Morning" ? Sun : medicine.bestTime === "Evening" ? Moon : Clock}
            label="Best Time"
            value={medicine.bestTime}
          />
          <Stat
            icon={medicine.safety === "Safe" ? ShieldCheck : ShieldAlert}
            label="Safety"
            value={medicine.safety}
            valueClass={
              medicine.safety === "Safe"
                ? "text-forest"
                : medicine.safety === "Moderate"
                ? "text-[#b08930]"
                : "text-[#9a3412]"
            }
          />
        </div>

        {/* Dosage */}
        <div className="mt-3 rounded-2xl border border-forest/10 bg-olive/20 p-3">
          <span className="label-eyebrow text-forest/60">Recommended Dosage</span>
          <p className="mt-1 text-sm font-medium text-forest/85">{medicine.dosage}</p>
        </div>

        {/* Advantages */}
        <DetailList
          icon={CheckCircle2}
          label="Advantages"
          items={medicine.advantages}
          iconColor="text-forest"
        />
        {/* Disadvantages */}
        <DetailList
          icon={XCircle}
          label="Disadvantages"
          items={medicine.disadvantages}
          iconColor="text-[#9a3412]"
        />

        {/* Weather */}
        <div className="mt-4 grid grid-cols-1 gap-2 sm:grid-cols-2">
          <WeatherList
            icon={CloudSun}
            label="Suitable Weather"
            items={medicine.suitableWeather}
            tone="good"
          />
          <WeatherList
            icon={CloudRain}
            label="Not Suitable"
            items={medicine.unsuitableWeather}
            tone="bad"
          />
        </div>

        {/* Side effects + availability */}
        <DetailList
          icon={AlertTriangle}
          label="Side Effects"
          items={medicine.sideEffects}
          iconColor="text-[#b08930]"
        />
        <div className="mt-3 flex items-center gap-2 rounded-2xl bg-olive/30 p-3">
          <Pill className="h-3.5 w-3.5 shrink-0 text-forest/55" strokeWidth={2.5} />
          <div>
            <span className="label-eyebrow text-forest/60">Availability</span>
            <p className="text-xs text-forest/85">{medicine.availability}</p>
          </div>
        </div>

        {/* Compare toggle */}
        <button
          type="button"
          onClick={onToggleCompare}
          className={`mt-4 flex w-full items-center justify-center gap-2 rounded-full px-4 py-2.5 text-[10px] font-bold uppercase tracking-[0.2em] transition-all ${
            selected
              ? "bg-forest text-cream"
              : "border border-forest/25 text-forest hover:bg-forest/5"
          }`}
        >
          <Scale className="h-3 w-3" strokeWidth={2.5} />
          {selected ? "Selected for compare" : "Add to compare"}
        </button>
      </div>
    </motion.div>
  );
}

function Stat({
  icon: Icon,
  label,
  value,
  valueClass = "text-forest/85",
}: {
  icon: React.ComponentType<{ className?: string; strokeWidth?: number }>;
  label: string;
  value: string;
  valueClass?: string;
}) {
  return (
    <div className="flex items-start gap-1.5 rounded-xl border border-forest/10 bg-olive/20 px-2.5 py-2">
      <Icon className="mt-0.5 h-3 w-3 shrink-0 text-forest/55" strokeWidth={2.5} />
      <div>
        <span className="block text-[8px] font-bold uppercase tracking-[0.15em] text-forest/55">
          {label}
        </span>
        <span className={`block text-[11px] font-semibold ${valueClass}`}>{value}</span>
      </div>
    </div>
  );
}

function DetailList({
  icon: Icon,
  label,
  items,
  iconColor,
}: {
  icon: React.ComponentType<{ className?: string; strokeWidth?: number }>;
  label: string;
  items: string[];
  iconColor: string;
}) {
  if (!items.length) return null;
  return (
    <div className="mt-4">
      <div className="flex items-center gap-1.5">
        <Icon className={`h-3 w-3 ${iconColor}`} strokeWidth={2.5} />
        <span className="label-eyebrow text-forest/60">{label}</span>
      </div>
      <ul className="mt-2 space-y-1">
        {items.map((item, i) => (
          <li key={i} className="flex items-start gap-2 text-[11px] text-forest/80">
            <span className={`mt-1 h-1 w-1 shrink-0 rounded-full ${iconColor.replace("text-", "bg-")}`} />
            <span>{item}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

function WeatherList({
  icon: Icon,
  label,
  items,
  tone,
}: {
  icon: React.ComponentType<{ className?: string; strokeWidth?: number }>;
  label: string;
  items: string[];
  tone: "good" | "bad";
}) {
  return (
    <div
      className={`rounded-2xl border p-3 ${
        tone === "good" ? "border-moss/30 bg-moss/15" : "border-[#9a3412]/20 bg-[#e6b8b8]/10"
      }`}
    >
      <div className="flex items-center gap-1.5">
        <Icon
          className={`h-3 w-3 ${tone === "good" ? "text-forest" : "text-[#9a3412]"}`}
          strokeWidth={2.5}
        />
        <span className="label-eyebrow text-forest/60">{label}</span>
      </div>
      <ul className="mt-1.5 flex flex-wrap gap-1">
        {items.map((item, i) => (
          <li
            key={i}
            className={`rounded-full px-2 py-0.5 text-[10px] ${
              tone === "good"
                ? "bg-forest/10 text-forest/80"
                : "bg-[#9a3412]/10 text-[#9a3412]"
            }`}
          >
            {item}
          </li>
        ))}
      </ul>
    </div>
  );
}

// =====================================================================
// Empty + Loading states
// =====================================================================
function EmptyState({ message }: { message: string }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true }}
      transition={{ duration: 0.7, ease: EASE_PREMIUM }}
      className="mt-12 flex min-h-[18rem] flex-col items-center justify-center gap-4 rounded-[2.5rem] border border-forest/15 bg-olive/40 p-8 text-center backdrop-blur-md"
    >
      <div className="relative flex h-14 w-14 items-center justify-center">
        <motion.span
          className="absolute inset-0 rounded-full border border-forest/30"
          animate={{ scale: [1, 1.4], opacity: [0.7, 0] }}
          transition={{ duration: 2, repeat: Infinity, ease: "easeOut" }}
        />
        <Pill className="h-6 w-6 text-forest" strokeWidth={2} />
      </div>
      <div>
        <p className="font-display text-2xl text-forest">No medicines yet</p>
        <p className="mt-2 max-w-sm text-sm text-forest/65">{message}</p>
      </div>
    </motion.div>
  );
}

function LoadingState() {
  return (
    <div className="mt-8 grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
      {Array.from({ length: 3 }).map((_, i) => (
        <div key={i} className="rounded-[2rem] border border-forest/10 bg-cream/60 p-5">
          <div className="h-9 w-9 animate-pulse rounded-xl bg-forest/15" />
          <div className="mt-2 h-5 w-32 animate-pulse rounded bg-forest/15" />
          <div className="mt-4 grid grid-cols-2 gap-3">
            <div className="h-16 animate-pulse rounded-2xl bg-forest/10" />
            <div className="h-16 animate-pulse rounded-2xl bg-forest/10" />
          </div>
          <div className="mt-3 space-y-2">
            {Array.from({ length: 4 }).map((_, j) => (
              <div key={j} className="h-3 w-full animate-pulse rounded bg-forest/10" />
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}

// =====================================================================
// Compare popup
// =====================================================================
function ComparePopup({
  a,
  b,
  onClose,
}: {
  a: Medicine;
  b: Medicine;
  onClose: () => void;
}) {
  // Derived comparison metrics.
  const rows = [
    {
      icon: TrendingUp,
      label: "Estimated Recovery Speed",
      a: `${a.recoveryDays} days`,
      b: `${b.recoveryDays} days`,
      better: a.recoveryDays < b.recoveryDays ? "a" : "b",
      note: "Faster is better — minimises yield loss.",
    },
    {
      icon: Activity,
      label: "Expected Success Rate",
      a: `${a.effectiveness}%`,
      b: `${b.effectiveness}%`,
      better: a.effectiveness > b.effectiveness ? "a" : "b",
      note: "Higher effectiveness = stronger disease suppression.",
    },
    {
      icon: CloudSun,
      label: "Weather Compatibility",
      a: `${a.suitableWeather.length} suitable / ${a.unsuitableWeather.length} avoid`,
      b: `${b.suitableWeather.length} suitable / ${b.unsuitableWeather.length} avoid`,
      better:
        a.suitableWeather.length - a.unsuitableWeather.length >
        b.suitableWeather.length - b.unsuitableWeather.length
          ? "a"
          : "b",
      note: "More suitable conditions = more spray windows.",
    },
    {
      icon: IndianRupee,
      label: "Cost Efficiency",
      a: `${a.costEstimate} / ${a.recoveryDays}d`,
      b: `${b.costEstimate} / ${b.recoveryDays}d`,
      better:
        a.effectiveness / a.recoveryDays > b.effectiveness / b.recoveryDays ? "a" : "b",
      note: "Effectiveness per day of treatment — higher is better.",
    },
    {
      icon: Globe2,
      label: "Environmental Impact",
      a: a.type === "organic" ? "Low — biodegradable" : a.safety === "Safe" ? "Low" : "Moderate to High",
      b: b.type === "organic" ? "Low — biodegradable" : b.safety === "Safe" ? "Low" : "Moderate to High",
      better: a.type === "organic" && b.type !== "organic" ? "a" : b.type === "organic" && a.type !== "organic" ? "b" : "tie",
      note: "Organic = lowest soil and aquatic impact.",
    },
    {
      icon: ShieldCheck,
      label: "Safety Level",
      a: a.safety,
      b: b.safety,
      better:
        a.safety === "Safe"
          ? "a"
          : b.safety === "Safe"
          ? "b"
          : a.safety === "Moderate"
          ? "a"
          : b.safety === "Moderate"
          ? "b"
          : "tie",
      note: "Lower caution needed = safer for handler and crop.",
    },
  ];

  return (
    <motion.div
      key="compare-popup"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.4, ease: EASE_PREMIUM }}
      className="fixed inset-0 z-[210] flex items-center justify-center p-4"
      onClick={onClose}
    >
      <motion.div
        aria-hidden
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        className="absolute inset-0 bg-forest/85 backdrop-blur-xl"
      />
      <motion.div
        initial={{ opacity: 0, scale: 0.92, y: 20 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.95, y: 10 }}
        transition={{ duration: 0.6, ease: EASE_PREMIUM }}
        onClick={(e) => e.stopPropagation()}
        className="relative z-10 max-h-[90vh] w-full max-w-3xl overflow-y-auto rounded-[2rem] border border-cream/15 bg-cream/[0.06] p-6 backdrop-blur-2xl sm:p-8"
      >
        {/* Glow */}
        <div
          aria-hidden
          className="pointer-events-none absolute -inset-1 rounded-[2.2rem] opacity-40 blur-2xl"
          style={{
            background:
              "radial-gradient(60% 80% at 50% 0%, rgba(204,213,174,0.4), transparent 70%)",
          }}
        />

        <div className="relative z-10">
          {/* Header */}
          <div className="flex items-center justify-between">
            <div>
              <span className="label-eyebrow text-sage/80">Head-to-head AI comparison</span>
              <h3 className="font-display mt-1 text-2xl text-cream sm:text-3xl">
                {a.name} <span className="text-cream/40">vs</span> {b.name}
              </h3>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="flex h-9 w-9 items-center justify-center rounded-full border border-cream/20 text-cream/70 transition-colors hover:bg-cream/5"
            >
              <X className="h-4 w-4" strokeWidth={2.5} />
            </button>
          </div>

          {/* Medicine column headers */}
          <div className="mt-5 grid grid-cols-2 gap-3">
            {[
              { m: a, color: "rgba(204,213,174,1)" },
              { m: b, color: "rgba(163,177,138,1)" },
            ].map(({ m, color }, idx) => (
              <div
                key={idx}
                className="rounded-2xl border border-cream/15 bg-cream/[0.04] p-3 text-center"
              >
                <div
                  className="mx-auto flex h-8 w-8 items-center justify-center rounded-full"
                  style={{ background: `${color}33` }}
                >
                  {m.type === "organic" ? (
                    <Sprout className="h-4 w-4" style={{ color }} strokeWidth={2.4} />
                  ) : (
                    <FlaskConical className="h-4 w-4" style={{ color }} strokeWidth={2.4} />
                  )}
                </div>
                <p className="mt-1.5 font-display text-sm text-cream">{m.name}</p>
                <p className="text-[9px] uppercase tracking-[0.2em] text-cream/55">{m.type}</p>
              </div>
            ))}
          </div>

          {/* Comparison rows */}
          <div className="mt-5 space-y-2.5">
            {rows.map((row, i) => {
              const Icon = row.icon;
              return (
                <motion.div
                  key={i}
                  initial={{ opacity: 0, x: -10 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ duration: 0.4, delay: 0.1 + i * 0.06, ease: EASE_PREMIUM }}
                  className="rounded-2xl border border-cream/10 bg-cream/[0.04] p-3"
                >
                  <div className="flex items-center gap-2">
                    <Icon className="h-3.5 w-3.5 text-sage" strokeWidth={2.5} />
                    <span className="label-eyebrow text-sage/80">{row.label}</span>
                  </div>
                  <div className="mt-2 grid grid-cols-2 gap-3">
                    <div
                      className={`rounded-xl px-3 py-2 text-sm font-bold ${
                        row.better === "a"
                          ? "bg-sage/20 text-sage"
                          : "bg-cream/5 text-cream/75"
                      }`}
                    >
                      {row.a}
                      {row.better === "a" && (
                        <span className="ml-1.5 inline-flex items-center gap-0.5 text-[9px] uppercase tracking-[0.15em]">
                          <CheckCircle2 className="h-2.5 w-2.5" strokeWidth={2.5} /> Better
                        </span>
                      )}
                    </div>
                    <div
                      className={`rounded-xl px-3 py-2 text-sm font-bold ${
                        row.better === "b"
                          ? "bg-sage/20 text-sage"
                          : "bg-cream/5 text-cream/75"
                      }`}
                    >
                      {row.b}
                      {row.better === "b" && (
                        <span className="ml-1.5 inline-flex items-center gap-0.5 text-[9px] uppercase tracking-[0.15em]">
                          <CheckCircle2 className="h-2.5 w-2.5" strokeWidth={2.5} /> Better
                        </span>
                      )}
                    </div>
                  </div>
                  <p className="mt-1.5 text-[10px] text-cream/45">{row.note}</p>
                </motion.div>
              );
            })}
          </div>

          {/* AI verdict */}
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, delay: 0.6, ease: EASE_PREMIUM }}
            className="mt-5 rounded-2xl border border-sage/30 bg-sage/10 p-4"
          >
            <div className="flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-sage" strokeWidth={2.5} />
              <span className="label-eyebrow text-sage">AI Verdict</span>
            </div>
            <p className="mt-2 text-sm leading-relaxed text-cream/85">
              {buildVerdict(a, b, rows)}
            </p>
          </motion.div>
        </div>
      </motion.div>
    </motion.div>
  );
}

function buildVerdict(a: Medicine, b: Medicine, rows: { better: string }[]): string {
  const aScore = rows.filter((r) => r.better === "a").length;
  const bScore = rows.filter((r) => r.better === "b").length;
  if (aScore > bScore) {
    return `${a.name} wins on ${aScore} of ${rows.length} metrics — preferred when ${a.type === "organic" ? "environmental safety and harvest flexibility matter most" : "speed and effectiveness are critical"}. Consider ${b.name} as a rotation partner to delay resistance.`;
  }
  if (bScore > aScore) {
    return `${b.name} wins on ${bScore} of ${rows.length} metrics — preferred when ${b.type === "organic" ? "environmental safety and harvest flexibility matter most" : "speed and effectiveness are critical"}. Consider ${a.name} as a rotation partner to delay resistance.`;
  }
  return `Both medicines are closely matched. Choose ${a.name} if you prioritise ${a.type === "organic" ? "organic certification and pollinator safety" : "broad-spectrum contact action"}, or ${b.name} if you need ${b.type === "organic" ? "organic certification and pollinator safety" : "broad-spectrum contact action"}. Rotating both is the ideal resistance-management strategy.`;
}
