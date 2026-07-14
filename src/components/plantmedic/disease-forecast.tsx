"use client";

/**
 * Section — Disease Forecast (UPDATE 5)
 * =====================================================================
 * 7-day disease risk prediction. Sits immediately below Spray or Not.
 * Reads the weather daily forecast broadcast by SprayOrNot (via a window
 * CustomEvent) and the active diagnosis from context, then calls
 * /api/disease-forecast to compute disease risk per day.
 *
 * Each day is a glass card with:
 *   - Day name (Mon, Tue, …)
 *   - Weather mini-stats (temp range, humidity, rain %, wind)
 *   - Disease risk badge with color coding (green/yellow/orange/red)
 *   - Reasoning sentence (fade in on hover)
 *
 * Card hover = scale + glow + lift. Cards stagger in on scroll.
 */

import { useEffect, useRef, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  CalendarDays,
  TrendingUp,
  TrendingDown,
  Minus,
  Droplets,
  Wind,
  Thermometer,
  CloudRain,
  Sparkles,
} from "lucide-react";
import { useDiagnosis } from "./diagnosis-context";

const EASE_PREMIUM = [0.16, 1, 0.3, 1] as const;

interface WeatherDaily {
  date: string;
  weatherCode: number;
  weatherLabel: string;
  weatherIcon: string;
  tempMaxC: number;
  tempMinC: number;
  rainProbability: number;
  rainMm: number;
  windSpeedMax: number;
  humidity: number;
  uvIndexMax: number;
  sunrise: string;
  sunset: string;
}

interface ForecastDay {
  date: string;
  dayName: string;
  tempMaxC: number;
  tempMinC: number;
  rainProbability: number;
  rainMm: number;
  windSpeedMax: number;
  humidity: number;
  diseaseRisk: "Low" | "Moderate" | "High" | "Very High";
  riskScore: number;
  riskColor: string;
  reasoning: string;
}

interface DiseaseForForecast {
  diseaseName: string;
  plantType: string;
  severity: "none" | "low" | "moderate" | "high" | "critical";
}

export function DiseaseForecast() {
  const { result, hasDiagnosis } = useDiagnosis();
  const [daily, setDaily] = useState<WeatherDaily[] | null>(null);
  const [forecast, setForecast] = useState<ForecastDay[] | null>(null);
  const [loading, setLoading] = useState(false);
  const [weeklyTrend, setWeeklyTrend] = useState<"improving" | "worsening" | "stable">("stable");
  const requestedForRef = useRef<string>("");

  // Listen for weather from SprayOrNot.
  useEffect(() => {
    const handler = (e: Event) => {
      const detail = (e as CustomEvent).detail;
      if (detail?.weather?.daily) {
        setDaily(detail.weather.daily as WeatherDaily[]);
      }
    };
    const resetHandler = () => {
      setDaily(null);
      setForecast(null);
    };
    window.addEventListener("plantmedic:weather", handler as EventListener);
    window.addEventListener("plantmedic:weather-reset", resetHandler as EventListener);
    return () => {
      window.removeEventListener("plantmedic:weather", handler as EventListener);
      window.removeEventListener("plantmedic:weather-reset", resetHandler as EventListener);
    };
  }, []);

  // When daily forecast + diagnosis arrive, request the disease forecast.
  useEffect(() => {
    if (!daily || !hasDiagnosis || !result) return;
    const requestKey = `${daily[0]?.date}|${result.diseaseName}|${result.severity}`;
    if (requestedForRef.current === requestKey) return;
    requestedForRef.current = requestKey;

    let cancelled = false;
    const controller = new AbortController();
    Promise.resolve().then(() => {
      if (!cancelled) setLoading(true);
    });

    const disease: DiseaseForForecast = {
      diseaseName: result.diseaseName,
      plantType: result.plantType,
      severity: result.severity,
    };

    fetch("/api/disease-forecast", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ daily, disease }),
      signal: controller.signal,
    })
      .then((r) => r.json())
      .then((data) => {
        if (!cancelled && data.success) {
          setForecast(data.forecast);
          setWeeklyTrend(data.weeklyTrend);
          setLoading(false);
        }
      })
      .catch(() => {});

    return () => {
      cancelled = true;
      controller.abort();
    };
  }, [daily, hasDiagnosis, result]);

  return (
    <section
      id="disease-forecast"
      className="relative -mt-[3rem] rounded-t-[5rem] bg-olive px-5 pb-24 pt-16 sm:px-8 sm:pt-24"
    >
      {/* Soft top wash to blend with previous (forest) section */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-x-0 top-0 h-32 rounded-t-[5rem]"
        style={{
          background:
            "linear-gradient(180deg, rgba(1,71,46,0.18) 0%, rgba(233,237,201,0) 100%)",
        }}
      />

      <div className="relative z-10 mx-auto max-w-7xl">
        {/* Heading */}
        <div className="flex flex-col items-start justify-between gap-6 sm:flex-row sm:items-end">
          <div>
            <span className="pm-reveal label-eyebrow block text-forest/60">
              Predictive Pathology — 7 Day Outlook
            </span>
            <h2
              className="pm-reveal font-display mt-3 text-forest"
              style={{
                fontSize: "clamp(2.5rem, 11vw, 10rem)",
                lineHeight: 0.8,
                letterSpacing: "-0.05em",
              }}
            >
              Disease
              <br />
              Forecast.
            </h2>
          </div>
          <p className="pm-reveal max-w-sm text-pretty text-sm text-forest/70 sm:text-right sm:text-base">
            AI predicts disease risk for the next 7 days using the live weather
            forecast combined with your detected disease.
          </p>
        </div>

        {/* Body */}
        {!hasDiagnosis ? (
          <EmptyState message="Run a plant diagnosis first to unlock the 7-day disease forecast." />
        ) : !daily ? (
          <EmptyState message="Trigger weather detection above to view the 7-day disease forecast for your field." />
        ) : (
          <>
            {/* Trend strip */}
            {(forecast || loading) && (
              <motion.div
                initial={{ opacity: 0, y: 12 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ duration: 0.6, ease: EASE_PREMIUM }}
                className="mt-8 flex flex-wrap items-center gap-3 rounded-[1.5rem] border border-forest/15 bg-cream/70 p-4 backdrop-blur-md"
              >
                <div className="flex items-center gap-2">
                  {weeklyTrend === "improving" ? (
                    <TrendingDown className="h-4 w-4 text-forest" strokeWidth={2.5} />
                  ) : weeklyTrend === "worsening" ? (
                    <TrendingUp className="h-4 w-4 text-[#9a3412]" strokeWidth={2.5} />
                  ) : (
                    <Minus className="h-4 w-4 text-forest/60" strokeWidth={2.5} />
                  )}
                  <span className="label-eyebrow text-forest/70">Weekly trend</span>
                </div>
                <span className="font-display text-lg capitalize text-forest">
                  {loading ? "Calculating…" : weeklyTrend}
                </span>
                {result && (
                  <span className="ml-auto inline-flex items-center gap-1.5 rounded-full border border-forest/20 bg-forest/5 px-3 py-1.5 text-[10px] font-bold uppercase tracking-[0.2em] text-forest">
                    <Sparkles className="h-3 w-3" strokeWidth={2.5} />
                    For: {result.diseaseName}
                  </span>
                )}
              </motion.div>
            )}

            {/* Cards */}
            <div className="mt-8 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4 xl:grid-cols-7">
              {(forecast || []).map((day, i) => (
                <ForecastCard key={day.date} day={day} index={i} />
              ))}
              {loading &&
                !forecast &&
                Array.from({ length: 7 }).map((_, i) => <SkeletonCard key={`sk-${i}`} />)}
            </div>
          </>
        )}
      </div>
    </section>
  );
}

function EmptyState({ message }: { message: string }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true }}
      transition={{ duration: 0.7, ease: EASE_PREMIUM }}
      className="mt-12 flex min-h-[20rem] flex-col items-center justify-center gap-4 rounded-[2.5rem] border border-forest/15 bg-cream/60 p-8 text-center backdrop-blur-md"
    >
      <div className="relative flex h-14 w-14 items-center justify-center">
        <motion.span
          className="absolute inset-0 rounded-full border border-forest/30"
          animate={{ scale: [1, 1.4], opacity: [0.7, 0] }}
          transition={{ duration: 2, repeat: Infinity, ease: "easeOut" }}
        />
        <CalendarDays className="h-6 w-6 text-forest" strokeWidth={2} />
      </div>
      <div>
        <p className="font-display text-2xl text-forest">Forecast pending</p>
        <p className="mt-2 max-w-sm text-sm text-forest/65">{message}</p>
      </div>
    </motion.div>
  );
}

function ForecastCard({ day, index }: { day: ForecastDay; index: number }) {
  const riskBg = `${day.riskColor}22`; // hex + alpha
  return (
    <motion.div
      initial={{ opacity: 0, y: 30, rotateX: -15 }}
      whileInView={{ opacity: 1, y: 0, rotateX: 0 }}
      viewport={{ once: true, margin: "-10% 0px" }}
      transition={{ duration: 0.7, delay: index * 0.08, ease: EASE_PREMIUM }}
      whileHover={{ scale: 1.04, y: -6 }}
      className="group relative overflow-hidden rounded-[1.8rem] border border-forest/15 bg-cream/80 p-5 backdrop-blur-md transition-shadow hover:shadow-[0_18px_40px_-15px_rgba(1,71,46,0.4)]"
      style={{ transform: "translateZ(0)" }}
    >
      {/* Top color strip */}
      <div
        aria-hidden
        className="absolute inset-x-0 top-0 h-1"
        style={{ background: day.riskColor }}
      />
      {/* Hover glow */}
      <div
        aria-hidden
        className="pointer-events-none absolute -inset-1 opacity-0 blur-lg transition-opacity duration-500 group-hover:opacity-100"
        style={{
          background: `radial-gradient(60% 80% at 50% 0%, ${day.riskColor}66, transparent 70%)`,
        }}
      />

      <div className="relative z-10">
        {/* Day name + date */}
        <div className="flex items-baseline justify-between">
          <span className="font-display text-xl text-forest">{day.dayName.slice(0, 3)}</span>
          <span className="text-[10px] uppercase tracking-[0.15em] text-forest/55">
            {new Date(day.date).toLocaleDateString("en-US", { month: "short", day: "numeric" })}
          </span>
        </div>

        {/* Risk badge */}
        <motion.div
          initial={{ scale: 0.85, opacity: 0 }}
          whileInView={{ scale: 1, opacity: 1 }}
          viewport={{ once: true }}
          transition={{ duration: 0.5, delay: index * 0.08 + 0.2, ease: EASE_PREMIUM }}
          className="mt-3 rounded-2xl border p-3 text-center"
          style={{
            borderColor: `${day.riskColor}66`,
            background: riskBg,
            color: day.riskColor,
          }}
        >
          <div className="text-[9px] font-bold uppercase tracking-[0.2em] opacity-70">
            Risk
          </div>
          <div className="font-display text-lg" style={{ color: day.riskColor }}>
            {day.diseaseRisk}
          </div>
          <div className="mt-1.5 h-1 w-full overflow-hidden rounded-full bg-cream/40">
            <motion.div
              className="h-full rounded-full"
              style={{ background: day.riskColor }}
              initial={{ width: 0 }}
              whileInView={{ width: `${day.riskScore}%` }}
              viewport={{ once: true }}
              transition={{ duration: 1, delay: index * 0.08 + 0.3, ease: EASE_PREMIUM }}
            />
          </div>
        </motion.div>

        {/* Weather mini-stats */}
        <div className="mt-4 grid grid-cols-2 gap-2 text-forest/80">
          <Stat icon={Thermometer} label="Temp" value={`${Math.round(day.tempMaxC)}° / ${Math.round(day.tempMinC)}°`} />
          <Stat icon={Droplets} label="Hum" value={`${day.humidity}%`} />
          <Stat icon={CloudRain} label="Rain" value={`${day.rainProbability}%`} />
          <Stat icon={Wind} label="Wind" value={`${Math.round(day.windSpeedMax)}`} />
        </div>

        {/* Reasoning on hover */}
        <div className="mt-4 max-h-0 overflow-hidden opacity-0 transition-all duration-500 group-hover:max-h-32 group-hover:opacity-100">
          <div className="rounded-xl bg-forest/5 p-3 text-[11px] leading-relaxed text-forest/70">
            {day.reasoning}
          </div>
        </div>
      </div>
    </motion.div>
  );
}

function Stat({
  icon: Icon,
  label,
  value,
}: {
  icon: React.ComponentType<{ className?: string; strokeWidth?: number }>;
  label: string;
  value: string;
}) {
  return (
    <div className="flex items-center gap-1.5 rounded-lg bg-forest/5 px-2 py-1.5">
      <Icon className="h-3 w-3 text-forest/55" strokeWidth={2.5} />
      <div className="flex flex-col">
        <span className="text-[8px] uppercase tracking-[0.1em] text-forest/45">{label}</span>
        <span className="text-[11px] font-bold text-forest">{value}</span>
      </div>
    </div>
  );
}

function SkeletonCard() {
  return (
    <div className="rounded-[1.8rem] border border-forest/10 bg-cream/60 p-5 backdrop-blur-md">
      <div className="h-5 w-12 animate-pulse rounded bg-forest/15" />
      <div className="mt-3 h-20 animate-pulse rounded-2xl bg-forest/10" />
      <div className="mt-4 grid grid-cols-2 gap-2">
        {Array.from({ length: 4 }).map((_, i) => (
          <div key={i} className="h-7 animate-pulse rounded-lg bg-forest/10" />
        ))}
      </div>
    </div>
  );
}
