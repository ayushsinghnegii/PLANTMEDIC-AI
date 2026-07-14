"use client";

/**
 * Section — Spray Or Not (UPGRADED)
 * =====================================================================
 * Two glass panels. Left = geo + Mapbox/MapLibre satellite zoom + radar overlay
 * + rich live weather (temp, humidity, wind, wind direction, rain prob, UV,
 * cloud cover, visibility, pressure). Right = AI spray decision engine card
 * with verdict, confidence, reasoning bullets, warnings, per-factor breakdown,
 * best-spray window timeline, and disease-aware advice.
 *
 * LOCKED STATE (UPDATE 3):
 *   Until hasDiagnosis == true, the entire module is locked. Clicking anywhere
 *   opens a premium glass popup ("Diagnosis Required") with:
 *   - "Go To Diagnosis" button → smooth-scrolls to #detect
 *   - Close (X) button (top-right) → dismisses the popup; section stays locked
 *
 * Weather: REAL data from /api/weather (Open-Meteo + national weather services).
 * AI recommendation: /api/spray-recommendation (deterministic agronomic rules).
 * Recommendation is disease-aware (uses the active diagnosis disease name).
 */

import { useCallback, useEffect, useRef, useState } from "react";
import { motion, AnimatePresence, useMotionValue, useSpring } from "framer-motion";
import {
  MapPin,
  Loader2,
  CloudRain,
  Wind,
  Droplets,
  Sun,
  Cloud,
  Thermometer,
  Navigation,
  Sparkles,
  CheckCircle2,
  XCircle,
  AlertTriangle,
  Clock,
  LocateFixed,
  Eye,
  Gauge,
  Lock,
  ArrowRight,
  Compass,
  X,
} from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { useDiagnosis } from "./diagnosis-context";
import { Button } from "@/components/ui/button";
import "maplibre-gl/dist/maplibre-gl.css";

const EASE_PREMIUM = [0.16, 1, 0.3, 1] as const;
const EASE_OUT_QUINT = [0.22, 1, 0.36, 1] as const;

// =====================================================================
// Types
// =====================================================================
interface WeatherData {
  location: {
    lat: number;
    lon: number;
    name?: string;
    country?: string;
    state?: string;
    timezone?: string;
  };
  current: {
    tempC: number;
    feelsLikeC: number;
    humidity: number;
    windSpeedKph: number;
    windDir: number;
    windDirLabel: string;
    pressure: number;
    cloudCover: number;
    visibilityKm: number;
    weatherCode: number;
    weatherLabel: string;
    weatherIcon: string;
    isDay: boolean;
    rainProbability: number;
    rainNext3hMm: number;
    uvIndex: number;
    observedAt: string;
  };
  hourly: Array<{
    time: string;
    tempC: number;
    humidity: number;
    windSpeedKph: number;
    rainProbability: number;
    uvIndex: number;
    visibilityKm: number;
    weatherCode: number;
    weatherLabel: string;
    weatherIcon: string;
  }>;
  daily: Array<{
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
  }>;
  bestWindow: {
    startHour: number;
    endHour: number;
    scores: { hour: number; score: number }[];
  } | null;
}

interface Factor {
  label: string;
  value: string;
  status: "good" | "warning" | "bad";
  score: number;
}

interface Recommendation {
  verdict: "SAFE_TO_SPRAY" | "DO_NOT_SPRAY" | "SPRAY_WITH_CAUTION";
  headline: string;
  confidence: number;
  score: number;
  reasoning: string[];
  warnings: string[];
  recommendedTime: string;
  bestWindowStart: number;
  bestWindowEnd: number;
  diseaseAdvice: string;
  factors: Factor[];
}

type Stage = "idle" | "locating" | "weather" | "recommend" | "done" | "error";

// =====================================================================
// SECTION
// =====================================================================
export function SprayOrNot() {
  const { hasDiagnosis, result, diagnosisNonce } = useDiagnosis();
  const [lockedOpen, setLockedOpen] = useState(false);

  // Smooth-scroll to the diagnosis section.
  const goToDiagnosis = useCallback(() => {
    setLockedOpen(false);
    const el = document.getElementById("detect");
    if (el) el.scrollIntoView({ behavior: "smooth", block: "start" });
  }, []);

  return (
    <section
      id="spray-or-not"
      className="relative -mt-[3rem] rounded-t-[5rem] bg-forest px-5 pb-24 pt-16 text-cream sm:px-8 sm:pt-24"
    >
      {/* Ambient glow */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 overflow-hidden rounded-t-[5rem]"
        style={{
          background:
            "radial-gradient(80% 60% at 20% 0%, rgba(204,213,174,0.18), transparent 60%), radial-gradient(60% 50% at 90% 100%, rgba(163,177,138,0.12), transparent 60%)",
        }}
      />

      <div className="relative z-10 mx-auto max-w-7xl">
        {/* Heading */}
        <div className="flex flex-col items-start justify-between gap-6 sm:flex-row sm:items-end">
          <div>
            <span className="pm-reveal label-eyebrow block text-sage/70">
              Field Intelligence — Live
            </span>
            <h2
              className="pm-reveal font-display mt-3 text-cream"
              style={{
                fontSize: "clamp(2.5rem, 11vw, 10rem)",
                lineHeight: 0.8,
                letterSpacing: "-0.05em",
              }}
            >
              Spray or Not.
            </h2>
          </div>
          <p className="pm-reveal max-w-sm text-pretty text-sm text-cream/70 sm:text-right sm:text-base">
            Real-time weather meets a disease-aware agronomist AI. Know the
            exact hour to spray — and when to wait — for any field on Earth.
          </p>
        </div>

        {/* Locked banner */}
        {!hasDiagnosis && (
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 0.6, ease: EASE_PREMIUM }}
            className="mt-8 flex flex-col gap-3 rounded-[1.5rem] border border-sage/30 bg-sage/[0.08] p-4 backdrop-blur-md sm:flex-row sm:items-center sm:justify-between"
          >
            <div className="flex items-center gap-3">
              <div className="flex h-9 w-9 items-center justify-center rounded-full bg-sage/20 text-sage">
                <Lock className="h-4 w-4" strokeWidth={2.5} />
              </div>
              <div>
                <p className="text-sm font-bold text-cream">Locked — diagnosis required</p>
                <p className="text-[11px] text-cream/55">
                  Run a plant diagnosis first. Weather recommendations are
                  tailored to the detected disease.
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setLockedOpen(true)}
              className="inline-flex w-fit items-center gap-2 rounded-full border border-sage/40 bg-sage/15 px-4 py-2 text-[10px] font-bold uppercase tracking-[0.2em] text-sage transition-colors hover:bg-sage/25"
            >
              Why locked? <ArrowRight className="h-3 w-3" strokeWidth={2.5} />
            </button>
          </motion.div>
        )}

        {/* Two-panel layout — wrapped in a click interceptor when locked */}
        <LockedGate
          locked={!hasDiagnosis}
          onLockedClick={() => setLockedOpen(true)}
        >
          <div className="pm-reveal mt-12 grid grid-cols-1 gap-6 lg:grid-cols-2">
            <LeftPanel
              hasDiagnosis={hasDiagnosis}
              diagnosisNonce={diagnosisNonce}
              disease={result ? {
                diseaseName: result.diseaseName,
                plantType: result.plantType,
                severity: result.severity,
              } : null}
            />
            <RightPanel />
          </div>
        </LockedGate>
      </div>

      {/* Locked popup */}
      <LockedPopup
        open={lockedOpen}
        onClose={() => setLockedOpen(false)}
        onGoToDiagnosis={goToDiagnosis}
      />
    </section>
  );
}

// =====================================================================
// Locked gate wrapper — intercepts clicks when locked
// =====================================================================
function LockedGate({
  locked,
  onLockedClick,
  children,
}: {
  locked: boolean;
  onLockedClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <div
      onClick={locked ? (e) => {
        e.preventDefault();
        e.stopPropagation();
        onLockedClick();
      } : undefined}
      style={{
        position: "relative",
        filter: locked ? "blur(2px) brightness(0.7)" : "none",
        transition: "filter 0.5s var(--ease-premium, ease)",
        pointerEvents: locked ? "auto" : "auto",
      }}
      aria-disabled={locked}
    >
      {locked && (
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0 z-10 flex items-center justify-center"
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.6, ease: EASE_PREMIUM }}
            className="pointer-events-none flex h-16 w-16 items-center justify-center rounded-full border border-sage/40 bg-forest/70 backdrop-blur-md"
          >
            <Lock className="h-7 w-7 text-sage" strokeWidth={2.2} />
          </motion.div>
        </div>
      )}
      {children}
    </div>
  );
}

// =====================================================================
// Locked popup
// =====================================================================
function LockedPopup({
  open,
  onClose,
  onGoToDiagnosis,
}: {
  open: boolean;
  onClose: () => void;
  onGoToDiagnosis: () => void;
}) {
  return (
    <AnimatePresence>
      {open && (
        <motion.div
          key="locked-popup"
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
            className="relative z-10 w-full max-w-md overflow-hidden rounded-[2rem] border border-cream/15 bg-cream/[0.05] p-7 backdrop-blur-2xl"
          >
            {/* Glow */}
            <div
              aria-hidden
              className="pointer-events-none absolute -inset-1 rounded-[2.2rem] opacity-50 blur-2xl"
              style={{
                background:
                  "radial-gradient(60% 80% at 50% 0%, rgba(204,213,174,0.4), transparent 70%)",
              }}
            />

            {/* Close (X) button — dismisses the popup, section stays locked */}
            <Button
              type="button"
              variant="ghost"
              size="icon"
              onClick={onClose}
              aria-label="Close"
              className="absolute right-3 top-3 z-20 h-9 w-9 rounded-full border border-cream/15 bg-cream/[0.04] text-cream/70 backdrop-blur-md transition-colors hover:bg-cream/10 hover:text-cream"
            >
              <X className="h-4 w-4" strokeWidth={2.5} />
            </Button>

            <div className="relative z-10 flex flex-col items-center text-center">
              <motion.div
                initial={{ scale: 0, rotate: -30 }}
                animate={{ scale: 1, rotate: 0 }}
                transition={{ duration: 0.6, ease: EASE_PREMIUM, type: "spring", bounce: 0.4 }}
                className="relative flex h-16 w-16 items-center justify-center rounded-full border border-sage/40 bg-sage/15"
              >
                <motion.span
                  className="absolute inset-0 rounded-full border-2 border-sage"
                  animate={{ scale: [1, 1.6], opacity: [0.7, 0] }}
                  transition={{ duration: 1.8, repeat: Infinity, ease: "easeOut" }}
                />
                <Lock className="h-7 w-7 text-sage" strokeWidth={2.2} />
              </motion.div>

              <h3
                className="font-display mt-5 text-cream"
                style={{ fontSize: "clamp(1.8rem, 5vw, 2.5rem)", letterSpacing: "-0.03em", lineHeight: 0.9 }}
              >
                Diagnosis Required
              </h3>
              <p className="mt-3 max-w-xs text-pretty text-sm text-cream/70">
                Please upload a plant image first to get a personalized spray
                recommendation based on your plant&apos;s disease and current
                weather conditions.
              </p>

              <div className="mt-6 flex w-full flex-col gap-3 sm:flex-row">
                <button
                  type="button"
                  onClick={onGoToDiagnosis}
                  className="group relative inline-flex flex-1 items-center justify-center gap-2 overflow-hidden rounded-full px-5 py-3.5 text-[10px] font-bold uppercase tracking-[0.2em] text-forest"
                >
                  <span
                    aria-hidden
                    className="absolute -inset-1 rounded-full opacity-70 blur-md transition-opacity group-hover:opacity-100"
                    style={{ background: "radial-gradient(60% 80% at 50% 50%, rgba(204,213,174,0.9), transparent 70%)" }}
                  />
                  <span aria-hidden className="absolute inset-0 rounded-full bg-sage transition-transform duration-500 group-hover:scale-[1.04]" />
                  <span className="relative z-10 flex items-center gap-2">
                    <MicroscopeIcon /> Go To Diagnosis
                    <ArrowRight className="h-3.5 w-3.5" strokeWidth={2.5} />
                  </span>
                </button>
              </div>

              <p className="mt-4 text-[10px] uppercase tracking-[0.2em] text-cream/40">
                The section stays locked until a diagnosis is complete
              </p>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

function MicroscopeIcon() {
  return <Sparkles className="h-3.5 w-3.5" strokeWidth={2.5} />;
}

// =====================================================================
// LEFT PANEL
// =====================================================================

/** Smooth zoom sequence: world → country → state → city → field. */
function attachZoomSequence(map: any, lat: number, lon: number, cancelled: boolean) {
  map.on("load", () => {
    if (cancelled) return;
    const targets: { zoom: number; dur: number; center?: [number, number] }[] = [
      { zoom: 3, dur: 1400, center: [lon, lat] },
      { zoom: 6, dur: 1100, center: [lon, lat] },
      { zoom: 9, dur: 1000, center: [lon, lat] },
      { zoom: 13, dur: 900, center: [lon, lat] },
      { zoom: 15.5, dur: 900, center: [lon, lat] },
    ];
    let i = 0;
    const step = () => {
      if (cancelled) return;
      if (i >= targets.length) return;
      const t = targets[i++];
      map.flyTo({
        zoom: t.zoom,
        center: t.center ?? map.getCenter(),
        duration: t.dur,
        essential: true,
        curve: 1.6,
        easing: (n: number) => n,
      });
      setTimeout(step, t.dur + 80);
    };
    step();
  });
}

interface DiseaseForWeather {
  diseaseName: string;
  plantType: string;
  severity: "none" | "low" | "moderate" | "high" | "critical";
}

function LeftPanel({
  hasDiagnosis,
  diagnosisNonce,
  disease,
}: {
  hasDiagnosis: boolean;
  diagnosisNonce: number;
  disease: DiseaseForWeather | null;
}) {
  const { toast } = useToast();
  const [stage, setStage] = useState<Stage>("idle");
  const [weather, setWeather] = useState<WeatherData | null>(null);
  const [errorMsg, setErrorMsg] = useState<string>("");
  const cardRef = useRef<HTMLDivElement>(null);
  const mapContainerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<any>(null);

  const detect = useCallback(async () => {
    if (stage === "locating" || stage === "weather" || stage === "recommend") return;
    if (!hasDiagnosis) {
      toast({
        title: "Diagnosis required",
        description: "Run a plant diagnosis first to unlock weather recommendations.",
        variant: "destructive",
      });
      return;
    }
    setErrorMsg("");

    if (!("geolocation" in navigator)) {
      toast({
        title: "Geolocation unavailable",
        description: "Your browser does not support location detection.",
        variant: "destructive",
      });
      return;
    }

    setStage("locating");

    const pos = await new Promise<GeolocationPosition>((resolve, reject) => {
      navigator.geolocation.getCurrentPosition(resolve, reject, {
        enableHighAccuracy: true,
        timeout: 12000,
        maximumAge: 0,
      });
    }).catch((err: GeolocationPositionError) => {
      const msg =
        err.code === err.PERMISSION_DENIED
          ? "Location permission denied. Enable it in your browser settings."
          : err.code === err.TIMEOUT
          ? "Location request timed out. Try again."
          : "Could not determine your location.";
      setErrorMsg(msg);
      setStage("error");
      toast({ title: "Location failed", description: msg, variant: "destructive" });
      return null;
    });
    if (!pos) return;

    const { latitude, longitude } = pos.coords;

    setStage("weather");
    let wx: WeatherData;
    try {
      const res = await fetch(
        `/api/weather?lat=${latitude.toFixed(4)}&lon=${longitude.toFixed(4)}`
      );
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || "Weather service unavailable");
      }
      wx = data as WeatherData;
      setWeather(wx);
      window.dispatchEvent(new CustomEvent("plantmedic:weather", { detail: { weather: wx, disease } }));
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Weather fetch failed";
      setErrorMsg(msg);
      setStage("error");
      toast({ title: "Weather failed", description: msg, variant: "destructive" });
      return;
    }

    setStage("recommend");
    setTimeout(() => setStage("done"), 4800);
  }, [stage, toast, hasDiagnosis, disease]);

  // Initialise map when entering the recommend stage.
  useEffect(() => {
    if (stage !== "recommend" && stage !== "done") return;
    if (!weather) return;
    if (mapRef.current) return;
    if (!mapContainerRef.current) return;

    let cancelled = false;

    (async () => {
      try {
        const token = process.env.NEXT_PUBLIC_MAPBOX_TOKEN;
        if (token) {
          const mapboxgl = (await import("mapbox-gl")).default;
          mapboxgl.accessToken = token;
          if (cancelled) return;
          const map = new mapboxgl.Map({
            container: mapContainerRef.current!,
            center: [weather.location.lon, weather.location.lat],
            zoom: 0.6,
            style: "mapbox://styles/mapbox/satellite-v9",
            interactive: true,
            attributionControl: true,
            pitch: 0,
            bearing: 0,
            dragRotate: false,
          });
          mapRef.current = map;
          attachZoomSequence(map, weather.location.lat, weather.location.lon, cancelled);
        } else {
          const maplibregl = (await import("maplibre-gl")).default;
          if (cancelled) return;
          const map = new maplibregl.Map({
            container: mapContainerRef.current!,
            center: [weather.location.lon, weather.location.lat],
            zoom: 0.6,
            style: {
              version: 8,
              sources: {
                "esri-satellite": {
                  type: "raster",
                  tiles: [
                    "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}",
                  ],
                  tileSize: 256,
                  attribution: "Imagery &copy; Esri, Maxar, Earthstar Geographics",
                  maxzoom: 19,
                },
              },
              layers: [
                {
                  id: "satellite",
                  type: "raster",
                  source: "esri-satellite",
                  paint: { "raster-saturation": -0.1 },
                },
              ],
            },
            interactive: true,
            attributionControl: true,
            pitch: 0,
            bearing: 0,
            dragRotate: false,
          });
          mapRef.current = map;
          attachZoomSequence(map, weather.location.lat, weather.location.lon, cancelled);
        }
      } catch (err) {
        console.error("[Map] init failed", err);
      }
    })();

    return () => {
      cancelled = true;
      if (mapRef.current) {
        try {
          mapRef.current.remove();
        } catch {}
        mapRef.current = null;
      }
    };
  }, [stage, weather]);

  const reset = useCallback(() => {
    if (mapRef.current) {
      try {
        mapRef.current.remove();
      } catch {}
      mapRef.current = null;
    }
    setWeather(null);
    setStage("idle");
    setErrorMsg("");
    // Also reset the sibling RightPanel.
    window.dispatchEvent(new CustomEvent("plantmedic:weather-reset"));
  }, []);

  const isExpanded = stage === "recommend" || stage === "done";

  return (
    <div
      ref={cardRef}
      className="group relative overflow-hidden rounded-[2.5rem] border border-cream/15 bg-cream/[0.04] backdrop-blur-xl"
      style={{ minHeight: "32rem" }}
    >
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            "linear-gradient(135deg, rgba(204,213,174,0.08) 0%, transparent 50%, rgba(163,177,138,0.05) 100%)",
        }}
      />

      <AnimatePresence mode="wait">
        {!isExpanded && (
          <motion.div
            key="intro"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0, y: -10 }}
            transition={{ duration: 0.5, ease: EASE_PREMIUM }}
            className="relative z-10 flex h-full flex-col justify-between gap-8 p-8 sm:p-10"
            style={{ minHeight: "32rem" }}
          >
            <div>
              <span className="label-eyebrow text-sage/70">
                {stage === "idle" ? "Step 1 — Locate" : "Locating…"}
              </span>
              <h3
                className="font-display mt-3 text-cream"
                style={{
                  fontSize: "clamp(2.5rem, 7vw, 5rem)",
                  lineHeight: 0.8,
                  letterSpacing: "-0.04em",
                }}
              >
                SPRAY
                <br />
                OR NOT
              </h3>
              <p className="mt-5 max-w-sm text-pretty text-sm text-cream/70 sm:text-base">
                Analyze today&apos;s weather before spraying pesticides. The AI
                cross-references rain, wind, UV, humidity, visibility and
                pressure — combined with your detected disease.
              </p>
              {disease && (
                <div className="mt-4 inline-flex items-center gap-2 rounded-full border border-sage/30 bg-sage/10 px-3 py-1.5 text-[10px] font-bold uppercase tracking-[0.2em] text-sage">
                  <Sparkles className="h-3 w-3" strokeWidth={2.5} />
                  Tailored to: {disease.diseaseName}
                </div>
              )}
            </div>

            <div className="flex flex-col gap-4">
              <MagneticGlowButton
                onClick={detect}
                loading={stage !== "idle" && stage !== "error"}
              >
                <LocateFixed className="h-4 w-4" strokeWidth={2.5} />
                {stage === "idle" && "Detect My Location"}
                {stage === "locating" && "Locating…"}
                {stage === "weather" && "Reading weather…"}
                {stage === "error" && "Try Again"}
              </MagneticGlowButton>

              {stage === "error" && (
                <motion.p
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="flex items-start gap-2 rounded-2xl bg-[#e6b8b8]/15 px-4 py-3 text-xs text-[#e6b8b8]"
                >
                  <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                  <span>{errorMsg}</span>
                </motion.p>
              )}

              <div className="flex items-center gap-2 text-[11px] uppercase tracking-[0.2em] text-cream/45">
                <Sparkles className="h-3 w-3" />
                Live weather · Disease-aware AI
              </div>
            </div>
          </motion.div>
        )}

        {isExpanded && weather && (
          <motion.div
            key="expanded"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.6, ease: EASE_PREMIUM }}
            className="relative h-[32rem] w-full"
            style={{ minHeight: "32rem" }}
          >
            <div ref={mapContainerRef} className="absolute inset-0 h-full w-full" />

            <div
              aria-hidden
              className="pointer-events-none absolute inset-x-0 top-0 h-32"
              style={{
                background:
                  "linear-gradient(180deg, rgba(1,71,46,0.85) 0%, rgba(1,71,46,0.0) 100%)",
              }}
            />
            <div
              aria-hidden
              className="pointer-events-none absolute inset-x-0 bottom-0 h-56"
              style={{
                background:
                  "linear-gradient(0deg, rgba(1,71,46,0.95) 0%, rgba(1,71,46,0.0) 100%)",
              }}
            />

            <motion.div
              initial={{ opacity: 0, x: -20 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ duration: 0.7, delay: 0.2, ease: EASE_PREMIUM }}
              className="absolute left-5 top-5 sm:left-7 sm:top-7"
            >
              <span className="label-eyebrow text-sage/80">Locked on field</span>
              <h3
                className="font-display mt-1 text-cream"
                style={{ fontSize: "clamp(1.6rem, 4vw, 2.5rem)", letterSpacing: "-0.03em" }}
              >
                {weather.location.name || "Your field"}
              </h3>
              <p className="mt-1 text-[11px] uppercase tracking-[0.2em] text-cream/55">
                {[weather.location.state, weather.location.country].filter(Boolean).join(", ") || "Live coordinates"}
              </p>
            </motion.div>

            <motion.button
              initial={{ opacity: 0, y: -10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.6, delay: 0.4 }}
              onClick={reset}
              className="absolute right-5 top-5 inline-flex items-center gap-1.5 rounded-full border border-cream/25 bg-forest/50 px-4 py-2 text-[10px] font-bold uppercase tracking-[0.2em] text-cream backdrop-blur-md transition-colors hover:bg-forest/70 sm:right-7 sm:top-7"
            >
              <Navigation className="h-3 w-3" strokeWidth={2.5} />
              New location
            </motion.button>

            <RadarPin />

            <motion.div
              initial={{ opacity: 0, y: 30 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.8, delay: 0.6, ease: EASE_PREMIUM }}
              className="absolute inset-x-0 bottom-0 p-5 sm:p-7"
            >
              <WeatherStatBar weather={weather} />
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

// =====================================================================
// Magnetic glow button
// =====================================================================
function MagneticGlowButton({
  children,
  onClick,
  loading = false,
}: {
  children: React.ReactNode;
  onClick: () => void;
  loading?: boolean;
}) {
  const ref = useRef<HTMLButtonElement>(null);
  const x = useMotionValue(0);
  const y = useMotionValue(0);
  const sx = useSpring(x, { stiffness: 220, damping: 18, mass: 0.4 });
  const sy = useSpring(y, { stiffness: 220, damping: 18, mass: 0.4 });
  const [ripple, setRipple] = useState<{ x: number; y: number; id: number } | null>(null);

  const onMove = (e: React.MouseEvent) => {
    if (!ref.current) return;
    const r = ref.current.getBoundingClientRect();
    const cx = r.left + r.width / 2;
    const cy = r.top + r.height / 2;
    x.set((e.clientX - cx) * 0.25);
    y.set((e.clientY - cy) * 0.25);
  };
  const onLeave = () => {
    x.set(0);
    y.set(0);
  };
  const onClickInner = (e: React.MouseEvent) => {
    if (!ref.current || loading) return;
    const r = ref.current.getBoundingClientRect();
    setRipple({ x: e.clientX - r.left, y: e.clientY - r.top, id: Date.now() });
    onClick();
  };

  const childArr = Array.isArray(children) ? children : [children];
  const iconChild = childArr.find(
    (c): c is React.ReactElement =>
      !!c && typeof c === "object" && "$$typeof" in (c as any)
  );
  const labelChild = childArr.find(
    (c) => typeof c === "string"
  ) as string | undefined;

  return (
    <motion.button
      ref={ref}
      type="button"
      onMouseMove={onMove}
      onMouseLeave={onLeave}
      onClick={onClickInner}
      style={{ x: sx, y: sy }}
      whileTap={{ scale: 0.97 }}
      className="group relative inline-flex w-fit items-center gap-3 overflow-hidden rounded-full px-7 py-4 text-[11px] font-bold uppercase tracking-[0.2em] text-forest"
    >
      <span
        aria-hidden
        className="pointer-events-none absolute -inset-1 rounded-full opacity-70 blur-lg transition-opacity duration-500 group-hover:opacity-100"
        style={{ background: "radial-gradient(60% 80% at 50% 50%, rgba(204,213,174,0.9), rgba(163,177,138,0.4) 60%, transparent 80%)" }}
      />
      <span
        aria-hidden
        className="absolute inset-0 rounded-full bg-sage transition-transform duration-500 group-hover:scale-[1.04]"
      />
      <span className="relative z-10 flex items-center gap-3">
        <motion.span
          animate={{ rotate: loading ? 360 : 0 }}
          transition={{ duration: 1.4, repeat: loading ? Infinity : 0, ease: "linear" }}
          className="inline-flex"
        >
          {loading ? <Loader2 className="h-4 w-4" strokeWidth={2.5} /> : iconChild}
        </motion.span>
        {labelChild && <span>{labelChild}</span>}
      </span>

      <AnimatePresence>
        {ripple && (
          <motion.span
            key={ripple.id}
            initial={{ opacity: 0.4, scale: 0 }}
            animate={{ opacity: 0, scale: 4 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.8, ease: EASE_OUT_QUINT }}
            className="pointer-events-none absolute rounded-full bg-cream"
            style={{
              left: ripple.x,
              top: ripple.y,
              width: 12,
              height: 12,
              marginLeft: -6,
              marginTop: -6,
            }}
          />
        )}
      </AnimatePresence>
    </motion.button>
  );
}

// =====================================================================
// Radar pin
// =====================================================================
function RadarPin() {
  return (
    <div className="pointer-events-none absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2">
      {[0, 1, 2].map((i) => (
        <motion.span
          key={i}
          className="absolute left-1/2 top-1/2 rounded-full border border-sage/60"
          initial={{ width: 0, height: 0, opacity: 0.7 }}
          animate={{ width: [0, 220, 280], height: [0, 220, 280], opacity: [0.7, 0.1, 0] }}
          transition={{
            duration: 2.6,
            repeat: Infinity,
            delay: i * 0.85,
            ease: "easeOut",
          }}
          style={{ marginLeft: 0, marginTop: 0, transform: "translate(-50%, -50%)" }}
        />
      ))}
      <motion.div
        initial={{ scale: 0.5, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        transition={{ duration: 0.5, ease: EASE_PREMIUM }}
        className="relative"
      >
        <div className="relative flex h-12 w-12 items-center justify-center">
          <span className="absolute inset-0 rounded-full bg-cream/20 backdrop-blur-md" />
          <span className="absolute inset-0 rounded-full border border-cream/40" />
          <MapPin className="relative h-6 w-6 text-cream" strokeWidth={2.5} fill="rgba(254,250,224,0.3)" />
          <motion.span
            className="absolute left-1/2 top-0 h-full w-px bg-cream/40"
            initial={{ scaleY: 0 }}
            animate={{ scaleY: 1 }}
            transition={{ duration: 0.7, ease: EASE_PREMIUM }}
            style={{ transformOrigin: "center" }}
          />
          <motion.span
            className="absolute top-1/2 left-0 h-px w-full bg-cream/40"
            initial={{ scaleX: 0 }}
            animate={{ scaleX: 1 }}
            transition={{ duration: 0.7, ease: EASE_PREMIUM, delay: 0.1 }}
            style={{ transformOrigin: "center" }}
          />
        </div>
      </motion.div>
    </div>
  );
}

// =====================================================================
// Weather stat bar — richer (UPGRADE)
// =====================================================================
function WeatherStatBar({ weather }: { weather: WeatherData }) {
  const stats = [
    { icon: Thermometer, label: "Temp", value: `${Math.round(weather.current.tempC)}°`, sub: "C" },
    { icon: Droplets, label: "Humidity", value: `${weather.current.humidity}`, sub: "%" },
    { icon: Wind, label: "Wind", value: `${Math.round(weather.current.windSpeedKph)}`, sub: "kph" },
    { icon: Compass, label: "Wind Dir", value: weather.current.windDirLabel, sub: "" },
    { icon: CloudRain, label: "Rain P.", value: `${weather.current.rainProbability}`, sub: "%" },
    { icon: Sun, label: "UV", value: `${weather.current.uvIndex}`, sub: "" },
    { icon: Cloud, label: "Cloud", value: `${weather.current.cloudCover}`, sub: "%" },
    { icon: Eye, label: "Visibility", value: `${weather.current.visibilityKm}`, sub: "km" },
    { icon: Gauge, label: "Pressure", value: `${weather.current.pressure}`, sub: "hPa" },
  ];

  return (
    <div className="grid grid-cols-3 gap-2 rounded-[1.5rem] border border-cream/15 bg-forest/60 p-3 backdrop-blur-xl sm:grid-cols-3 sm:gap-2 sm:p-3 md:grid-cols-9">
      {stats.map((s, i) => {
        const Icon = s.icon;
        return (
          <motion.div
            key={s.label}
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, delay: 0.05 * i + 0.7, ease: EASE_PREMIUM }}
            className="flex flex-col items-center justify-center gap-1 rounded-xl px-2 py-2 text-center"
          >
            <Icon className="h-3.5 w-3.5 text-sage/80" strokeWidth={2.5} />
            <span className="font-display text-base leading-none text-cream sm:text-lg">
              {s.value}
              {s.sub && <span className="ml-0.5 text-[9px] font-sans text-cream/55">{s.sub}</span>}
            </span>
            <span className="text-[8px] uppercase tracking-[0.15em] text-cream/55">{s.label}</span>
          </motion.div>
        );
      })}
    </div>
  );
}

// =====================================================================
// RIGHT PANEL
// =====================================================================
function RightPanel() {
  const { result } = useDiagnosis();
  const [rec, setRec] = useState<Recommendation | null>(null);
  const [loading, setLoading] = useState(false);
  const [weather, setWeather] = useState<WeatherData | null>(null);

  // Listen for weather from sibling LeftPanel.
  useEffect(() => {
    const handler = (e: Event) => {
      const detail = (e as CustomEvent).detail as { weather: WeatherData; disease: DiseaseForWeather | null };
      setWeather(detail.weather);
    };
    const resetHandler = () => {
      setWeather(null);
      setRec(null);
    };
    window.addEventListener("plantmedic:weather", handler as EventListener);
    window.addEventListener("plantmedic:weather-reset", resetHandler as EventListener);
    return () => {
      window.removeEventListener("plantmedic:weather", handler as EventListener);
      window.removeEventListener("plantmedic:weather-reset", resetHandler as EventListener);
    };
  }, []);

  // When weather arrives, request the recommendation (disease-aware).
  const requestedRef = useRef<number>(-1);
  useEffect(() => {
    if (!weather || rec) return;
    let cancelled = false;
    const controller = new AbortController();
    Promise.resolve().then(() => {
      if (!cancelled) setLoading(true);
    });

    fetch("/api/spray-recommendation", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        weather: {
          tempC: weather.current.tempC,
          feelsLikeC: weather.current.feelsLikeC,
          humidity: weather.current.humidity,
          windSpeedKph: weather.current.windSpeedKph,
          windDir: weather.current.windDir,
          rainProbability: weather.current.rainProbability,
          uvIndex: weather.current.uvIndex,
          cloudCover: weather.current.cloudCover,
          weatherLabel: weather.current.weatherLabel,
          rainNext3hMm: weather.current.rainNext3hMm,
          visibilityKm: weather.current.visibilityKm,
          pressure: weather.current.pressure,
        },
        location: weather.location,
        bestWindow: weather.bestWindow
          ? { startHour: weather.bestWindow.startHour, endHour: weather.bestWindow.endHour }
          : null,
        disease: result
          ? {
              diseaseName: result.diseaseName,
              plantType: result.plantType,
              severity: result.severity,
            }
          : null,
      }),
      signal: controller.signal,
    })
      .then((r) => r.json())
      .then((data) => {
        if (!cancelled && data.success) {
          setRec(data.recommendation);
          setLoading(false);
        }
      })
      .catch(() => {});

    return () => {
      cancelled = true;
      controller.abort();
    };
  }, [weather, rec, result]);

  return (
    <div
      className="relative flex min-h-[32rem] flex-col overflow-hidden rounded-[2.5rem] border border-cream/15 bg-cream/[0.04] backdrop-blur-xl"
      style={{ minHeight: "32rem" }}
    >
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            "linear-gradient(135deg, rgba(163,177,138,0.06) 0%, transparent 50%, rgba(204,213,174,0.08) 100%)",
        }}
      />
      <AnimatePresence mode="wait">
        {!weather && <WaitingState key="waiting" />}
        {weather && loading && <AnalyzingState key="analyzing" />}
        {weather && rec && !loading && (
          <RecommendationState key="rec" rec={rec} weather={weather} diseaseName={result?.diseaseName} />
        )}
      </AnimatePresence>
    </div>
  );
}

function WaitingState() {
  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0, y: -10 }}
      transition={{ duration: 0.5, ease: EASE_PREMIUM }}
      className="relative z-10 flex h-full min-h-[32rem] flex-col items-center justify-center gap-5 p-8 text-center"
    >
      <div className="relative flex h-16 w-16 items-center justify-center">
        <motion.span
          className="absolute inset-0 rounded-full border border-sage/40"
          animate={{ scale: [1, 1.4], opacity: [0.7, 0] }}
          transition={{ duration: 1.8, repeat: Infinity, ease: "easeOut" }}
        />
        <motion.span
          className="absolute inset-0 rounded-full border border-sage/30"
          animate={{ scale: [1, 1.4], opacity: [0.7, 0] }}
          transition={{ duration: 1.8, repeat: Infinity, ease: "easeOut", delay: 0.6 }}
        />
        <div className="relative flex h-12 w-12 items-center justify-center rounded-full bg-cream/10 backdrop-blur-md">
          <Sparkles className="h-5 w-5 text-sage" strokeWidth={2.5} />
        </div>
      </div>
      <div>
        <p className="font-display text-2xl text-cream">Waiting for weather…</p>
        <p className="mt-2 max-w-xs text-xs text-cream/55">
          Trigger location detection on the left panel. The disease-aware AI
          agronomist will read live conditions and prescribe the safest spray
          window.
        </p>
      </div>
    </motion.div>
  );
}

function AnalyzingState() {
  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0, y: -10 }}
      transition={{ duration: 0.5, ease: EASE_PREMIUM }}
      className="relative z-10 flex h-full min-h-[32rem] flex-col items-center justify-center gap-5 p-8 text-center"
    >
      <div className="relative flex h-20 w-20 items-center justify-center">
        <motion.span
          className="absolute inset-0 rounded-full border-2 border-sage/50"
          style={{ borderTopColor: "rgba(204,213,174,1)" }}
          animate={{ rotate: 360 }}
          transition={{ duration: 1.6, repeat: Infinity, ease: "linear" }}
        />
        <Sparkles className="h-6 w-6 text-sage" strokeWidth={2.5} />
      </div>
      <div>
        <p className="font-display text-2xl text-cream">AI agronomist thinking…</p>
        <p className="mt-2 max-w-xs text-xs text-cream/55">
          Cross-referencing rain, wind drift, UV breakdown, visibility, pressure
          and humidity — adjusted for your detected disease — against the crop
          safety envelope.
        </p>
      </div>
    </motion.div>
  );
}

function RecommendationState({
  rec,
  weather,
  diseaseName,
}: {
  rec: Recommendation;
  weather: WeatherData;
  diseaseName?: string;
}) {
  const verdictColor =
    rec.verdict === "SAFE_TO_SPRAY"
      ? "#16a34a"
      : rec.verdict === "DO_NOT_SPRAY"
      ? "#dc2626"
      : "#ca8a04";

  const verdictBg =
    rec.verdict === "SAFE_TO_SPRAY"
      ? "rgba(22,163,74,0.18)"
      : rec.verdict === "DO_NOT_SPRAY"
      ? "rgba(220,38,38,0.18)"
      : "rgba(202,138,4,0.18)";

  return (
    <motion.div
      initial={{ opacity: 0, y: 30 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -10 }}
      transition={{ duration: 0.7, ease: EASE_PREMIUM }}
      className="relative z-10 flex h-full min-h-[32rem] flex-col gap-4 p-6 sm:p-7"
    >
      {/* Header */}
      <div>
        <span className="label-eyebrow text-sage/70">AI Spray Decision Engine</span>
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, delay: 0.1, ease: EASE_PREMIUM }}
          className="mt-3 flex items-center gap-4"
        >
          <motion.div
            initial={{ scale: 0 }}
            animate={{ scale: 1 }}
            transition={{ duration: 0.6, delay: 0.15, type: "spring", bounce: 0.4 }}
            className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl"
            style={{ background: verdictBg, color: verdictColor }}
          >
            {rec.verdict === "SAFE_TO_SPRAY" ? (
              <CheckCircle2 className="h-7 w-7" strokeWidth={2.4} />
            ) : rec.verdict === "DO_NOT_SPRAY" ? (
              <XCircle className="h-7 w-7" strokeWidth={2.4} />
            ) : (
              <AlertTriangle className="h-7 w-7" strokeWidth={2.4} />
            )}
          </motion.div>
          <div>
            <h3
              className="font-display text-cream"
              style={{ fontSize: "clamp(1.8rem, 5vw, 3rem)", lineHeight: 0.85, letterSpacing: "-0.04em" }}
            >
              {rec.headline}
            </h3>
            <p className="mt-1 text-[11px] uppercase tracking-[0.2em] text-cream/55">
              Confidence {rec.confidence}% · Score {rec.score}/100
            </p>
            {diseaseName && (
              <span className="mt-2 inline-flex items-center gap-1.5 rounded-full border border-sage/30 bg-sage/10 px-3 py-1 text-[10px] font-bold uppercase tracking-[0.2em] text-sage">
                <Sparkles className="h-3 w-3" strokeWidth={2.5} />
                Tailored to: {diseaseName}
              </span>
            )}
          </div>
        </motion.div>
      </div>

      {/* Confidence ring + score row */}
      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.6, delay: 0.25, ease: EASE_PREMIUM }}
        className="flex items-center gap-5 rounded-[1.5rem] border border-cream/10 bg-cream/[0.04] p-4 sm:p-5"
      >
        <ConfidenceRing value={rec.confidence} color={verdictColor} />
        <div className="flex-1">
          <span className="label-eyebrow text-sage/70">Recommendation Score</span>
          <div className="mt-1 flex items-baseline gap-2">
            <span className="font-display text-3xl text-cream sm:text-4xl">{rec.score}</span>
            <span className="text-sm text-cream/55">/ 100</span>
          </div>
          <p className="mt-1 text-[11px] text-cream/55">
            {rec.verdict === "SAFE_TO_SPRAY"
              ? "Conditions sit inside the safe spray envelope."
              : rec.verdict === "DO_NOT_SPRAY"
              ? "One or more agronomic safety limits breached."
              : "Borderline — spray only if conditions improve."}
          </p>
        </div>
      </motion.div>

      {/* Reasoning bullets */}
      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.6, delay: 0.4, ease: EASE_PREMIUM }}
        className="rounded-[1.5rem] border border-cream/10 bg-cream/[0.04] p-4 sm:p-5"
      >
        <span className="label-eyebrow text-sage/70">Reasoning</span>
        <ul className="mt-3 space-y-2">
          {rec.reasoning.map((r, i) => (
            <motion.li
              key={i}
              initial={{ opacity: 0, x: -8 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ duration: 0.4, delay: 0.5 + i * 0.08, ease: EASE_PREMIUM }}
              className="flex items-start gap-2 text-sm text-cream/85"
            >
              <span
                className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full"
                style={{ background: verdictColor }}
              />
              <span>{r}</span>
            </motion.li>
          ))}
        </ul>
      </motion.div>

      {/* Per-factor breakdown */}
      <FactorBreakdown factors={rec.factors} />

      {/* Best spray window */}
      <BestWindowTimeline
        startHour={rec.bestWindowStart}
        endHour={rec.bestWindowEnd}
        scores={weather.bestWindow?.scores || []}
        verdict={rec.verdict}
        recommendedTime={rec.recommendedTime}
      />

      {/* Disease advice */}
      {diseaseName && (
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, delay: 0.85, ease: EASE_PREMIUM }}
          className="rounded-[1.5rem] border border-sage/25 bg-sage/[0.07] p-4"
        >
          <div className="flex items-center gap-2">
            <Sparkles className="h-3.5 w-3.5 text-sage" strokeWidth={2.5} />
            <span className="label-eyebrow text-sage">Disease-Specific Advice</span>
          </div>
          <p className="mt-2 text-xs leading-relaxed text-cream/80">
            {rec.diseaseAdvice}
          </p>
        </motion.div>
      )}

      {/* Warnings */}
      {rec.warnings.length > 0 && (
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, delay: 0.9, ease: EASE_PREMIUM }}
          className="rounded-[1.5rem] border border-[#e6b8b8]/30 bg-[#e6b8b8]/10 p-4"
        >
          <div className="flex items-center gap-2">
            <AlertTriangle className="h-4 w-4 text-[#e6b8b8]" strokeWidth={2.5} />
            <span className="label-eyebrow text-[#e6b8b8]">Field warnings</span>
          </div>
          <ul className="mt-3 flex flex-wrap gap-2">
            {rec.warnings.map((w, i) => (
              <li
                key={i}
                className="rounded-full bg-[#e6b8b8]/15 px-3 py-1.5 text-[11px] text-[#e6b8b8]"
              >
                {w}
              </li>
            ))}
          </ul>
        </motion.div>
      )}
    </motion.div>
  );
}

function FactorBreakdown({ factors }: { factors: Factor[] }) {
  const statusColor = (s: Factor["status"]) =>
    s === "good" ? "#16a34a" : s === "warning" ? "#ca8a04" : "#dc2626";
  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.6, delay: 0.55, ease: EASE_PREMIUM }}
      className="rounded-[1.5rem] border border-cream/10 bg-cream/[0.04] p-4"
    >
      <span className="label-eyebrow text-sage/70">Factor Breakdown</span>
      <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-3">
        {factors.map((f, i) => (
          <motion.div
            key={f.label}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.4, delay: 0.6 + i * 0.05, ease: EASE_PREMIUM }}
            className="rounded-xl border border-cream/10 bg-cream/[0.02] p-3"
          >
            <div className="flex items-center justify-between">
              <span className="text-[9px] font-bold uppercase tracking-[0.15em] text-cream/55">
                {f.label}
              </span>
              <span
                className="h-1.5 w-1.5 rounded-full"
                style={{ background: statusColor(f.status) }}
              />
            </div>
            <div className="mt-1.5 font-display text-base text-cream">
              {f.value}
            </div>
            <div className="mt-1.5 h-1 w-full overflow-hidden rounded-full bg-cream/10">
              <motion.div
                className="h-full rounded-full"
                style={{ background: statusColor(f.status) }}
                initial={{ width: 0 }}
                animate={{ width: `${Math.max(5, Math.min(100, f.score))}%` }}
                transition={{ duration: 0.8, delay: 0.7 + i * 0.05, ease: EASE_PREMIUM }}
              />
            </div>
          </motion.div>
        ))}
      </div>
    </motion.div>
  );
}

function ConfidenceRing({ value, color }: { value: number; color: string }) {
  const r = 28;
  const c = 2 * Math.PI * r;
  const offset = c - (Math.max(0, Math.min(100, value)) / 100) * c;
  return (
    <div className="relative h-20 w-20 shrink-0">
      <svg className="absolute inset-0 -rotate-90" viewBox="0 0 64 64">
        <circle cx="32" cy="32" r={r} fill="none" stroke="rgba(204,213,174,0.15)" strokeWidth="4" />
        <motion.circle
          cx="32"
          cy="32"
          r={r}
          fill="none"
          stroke={color}
          strokeWidth="4"
          strokeLinecap="round"
          strokeDasharray={c}
          initial={{ strokeDashoffset: c }}
          animate={{ strokeDashoffset: offset }}
          transition={{ duration: 1.4, ease: EASE_PREMIUM, delay: 0.3 }}
          style={{ filter: `drop-shadow(0 0 6px ${color}99)` }}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <motion.span
          initial={{ opacity: 0, scale: 0.6 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.4, delay: 1.2 }}
          className="font-display text-lg text-cream"
        >
          {value}
        </motion.span>
        <span className="text-[8px] uppercase tracking-[0.15em] text-cream/55">conf</span>
      </div>
    </div>
  );
}

function BestWindowTimeline({
  startHour,
  endHour,
  scores,
  verdict,
  recommendedTime,
}: {
  startHour: number;
  endHour: number;
  scores: { hour: number; score: number }[];
  verdict: Recommendation["verdict"];
  recommendedTime: string;
}) {
  const hours = [6, 7, 8, 9];
  const scoreFor = (h: number) => scores.find((s) => s.hour === h)?.score ?? 0;
  const ok = verdict !== "DO_NOT_SPRAY";
  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.6, delay: 0.7, ease: EASE_PREMIUM }}
      className="rounded-[1.5rem] border border-cream/10 bg-cream/[0.04] p-4"
    >
      <div className="flex items-center justify-between">
        <span className="label-eyebrow text-sage/70">Best Spray Window</span>
        <span className="flex items-center gap-1 text-[10px] text-cream/55">
          <Clock className="h-3 w-3" strokeWidth={2.5} />
          {recommendedTime}
        </span>
      </div>
      <div className="mt-4 grid grid-cols-4 gap-2">
        {hours.map((h) => {
          const inWindow = h >= startHour && h < endHour;
          const score = scoreFor(h);
          return (
            <motion.div
              key={h}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.4, delay: 0.8 + (h - 6) * 0.08, ease: EASE_PREMIUM }}
              className={`relative overflow-hidden rounded-xl border p-3 text-center ${
                inWindow && ok
                  ? "border-sage/40 bg-sage/15"
                  : inWindow && !ok
                  ? "border-[#e6b8b8]/30 bg-[#e6b8b8]/10"
                  : "border-cream/10 bg-cream/[0.02]"
              }`}
            >
              <div className="text-[10px] uppercase tracking-[0.15em] text-cream/55">
                {h === 12 ? "12 PM" : h > 12 ? `${h - 12} PM` : `${h} AM`}
              </div>
              <div className="mt-1 font-display text-xl text-cream">{score || "—"}</div>
              {inWindow && (
                <motion.div
                  layoutId="window-glow"
                  className="pointer-events-none absolute inset-0"
                  style={{
                    background: ok
                      ? "radial-gradient(80% 60% at 50% 0%, rgba(204,213,174,0.18), transparent 70%)"
                      : "radial-gradient(80% 60% at 50% 0%, rgba(230,184,184,0.18), transparent 70%)",
                  }}
                />
              )}
            </motion.div>
          );
        })}
      </div>
    </motion.div>
  );
}
