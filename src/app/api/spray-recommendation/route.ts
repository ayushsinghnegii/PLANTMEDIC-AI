import { NextResponse } from "next/server";

/**
 * POST /api/spray-recommendation
 *
 * AI spray decision engine that considers BOTH the detected disease AND the
 * current weather. Returns a structured recommendation card with confidence,
 * reasoning bullets, warnings, and a precise best-spray window.
 *
 * As of the PyTorch CV pipeline migration (Task 5), the recommendation is
 * fully deterministic — `computeRecommendation()` applies agronomic rules
 * and `composeWeatherDiseaseSentence()` enriches the reasoning with one
 * disease+weather-specific sentence. No generative AI is called.
 *
 * Body:
 *   {
 *     weather: { tempC, humidity, windSpeedKph, windDir, rainProbability,
 *                uvIndex, cloudCover, weatherLabel, rainNext3hMm, visibilityKm, pressure },
 *     location: { name, country, state },
 *     bestWindow: { startHour, endHour } | null,
 *     disease?: { diseaseName, plantType, severity } | null
 *   }
 *
 * Response:
 *   {
 *     success: true,
 *     recommendation: {
 *       verdict: "SAFE_TO_SPRAY" | "DO_NOT_SPRAY" | "SPRAY_WITH_CAUTION",
 *       headline: string,
 *       confidence: number,
 *       score: number,
 *       reasoning: string[],
 *       warnings: string[],
 *       recommendedTime: string,
 *       bestWindowStart: number,
 *       bestWindowEnd: number,
 *       diseaseAdvice: string,
 *       factors: { label, value, status, score }[]
 *     }
 *   }
 */

interface WeatherInput {
  tempC: number;
  feelsLikeC?: number;
  humidity: number;
  windSpeedKph: number;
  windDir?: number;
  rainProbability: number;
  uvIndex: number;
  cloudCover: number;
  weatherLabel: string;
  rainNext3hMm: number;
  visibilityKm?: number;
  pressure?: number;
}

interface LocationInput {
  name?: string;
  country?: string;
  state?: string;
}

interface BestWindow {
  startHour: number;
  endHour: number;
}

interface DiseaseInput {
  diseaseName: string;
  plantType: string;
  severity: "none" | "low" | "moderate" | "high" | "critical";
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

/** Disease-aware agronomic rules.
 *  Each rule set tells us: humidity preference, rain tolerance, ideal spray window. */
interface DiseaseRule {
  humidityIdeal: [number, number];
  rainTolerance: number;       // max rain probability still safe
  windTolerance: number;       // max wind kph still safe
  uvTolerance: number;         // max UV index still safe
  preferredWindow: string;     // e.g. "early morning"
  notes: string;
}

const DISEASE_RULES: Record<string, DiseaseRule> = {
  "powdery mildew": {
    humidityIdeal: [40, 60],
    rainTolerance: 20,
    windTolerance: 8,
    uvTolerance: 6,
    preferredWindow: "early morning — high humidity washes spores but delays drying",
    notes: "Powdery mildew thrives in high humidity (>70%) with cool nights. Avoid spraying when rain or dew is expected — moisture spreads spores. Apply fungicide in the early morning so leaves dry quickly during the day.",
  },
  "leaf spot": {
    humidityIdeal: [50, 70],
    rainTolerance: 30,
    windTolerance: 10,
    uvTolerance: 7,
    preferredWindow: "morning — leaf wetness is required for uptake",
    notes: "Leaf spot fungi spread via water splash. Spraying right before rain wastes the application. Wait for a dry 24h window. Copper-based sprays are most effective in the morning.",
  },
  "early blight": {
    humidityIdeal: [50, 75],
    rainTolerance: 25,
    windTolerance: 10,
    uvTolerance: 7,
    preferredWindow: "early morning — dew helps fungicide adhere",
    notes: "Early blight (Alternaria) thrives in warm, humid conditions with alternating wet/dry periods. Chlorothalonil or copper sprays should be applied before rain, not after. Re-spray every 7-10 days during wet periods.",
  },
  "late blight": {
    humidityIdeal: [60, 80],
    rainTolerance: 15,
    windTolerance: 8,
    uvTolerance: 6,
    preferredWindow: "morning — but only if no rain in the next 48h",
    notes: "Late blight (Phytophthora) is aggressive in cool, wet weather (15-22°C, >90% humidity). DO NOT spray if rain is expected within 48h — fungicide will wash off. Use systemic fungicides preventatively.",
  },
  "rust": {
    humidityIdeal: [50, 70],
    rainTolerance: 20,
    windTolerance: 12,
    uvTolerance: 8,
    preferredWindow: "morning — wind must be low to avoid spore spread",
    notes: "Rust fungi spread via wind. Strong wind during spraying disperses spores and reduces coverage. Apply sulfur or strobilurin-based fungicide in still morning conditions.",
  },
  "bacterial spot": {
    humidityIdeal: [50, 70],
    rainTolerance: 20,
    windTolerance: 10,
    uvTolerance: 7,
    preferredWindow: "morning — copper sprays need dry conditions to adhere",
    notes: "Bacterial spot spreads rapidly in warm, wet weather with heavy rain. Copper bactericides must dry on the leaf for at least 4 hours before any rain. Avoid spraying if rain is forecast within 6 hours.",
  },
  "anthracnose": {
    humidityIdeal: [55, 75],
    rainTolerance: 25,
    windTolerance: 10,
    uvTolerance: 7,
    preferredWindow: "morning — wet weather favours infection",
    notes: "Anthracnose thrives in prolonged wet, humid conditions. Apply fungicide preventatively before flowering. Avoid spraying during fruit ripening unless absolutely necessary.",
  },
  "default": {
    humidityIdeal: [50, 75],
    rainTolerance: 30,
    windTolerance: 12,
    uvTolerance: 7,
    preferredWindow: "early morning — 6:00-9:00 AM is the agronomic ideal",
    notes: "Apply pesticide in cool, calm, dry conditions. Avoid midday sun, strong wind, and imminent rain for best efficacy and to prevent drift and runoff.",
  },
};

function getDiseaseRule(diseaseName?: string): DiseaseRule {
  if (!diseaseName) return DISEASE_RULES.default;
  const lower = diseaseName.toLowerCase();
  for (const key of Object.keys(DISEASE_RULES)) {
    if (lower.includes(key)) return DISEASE_RULES[key];
  }
  return DISEASE_RULES.default;
}

const fmtH = (h: number) => {
  const ap = h >= 12 ? "PM" : "AM";
  const hr = h % 12 === 0 ? 12 : h % 12;
  return `${hr}:00 ${ap}`;
};

const fmtHMin = (h: number, m: number) => {
  const ap = h >= 12 ? "PM" : "AM";
  const hr = h % 12 === 0 ? 12 : h % 12;
  return `${hr}:${m.toString().padStart(2, "0")} ${ap}`;
};

/**
 * Deterministic disease + weather specific enrichment sentence.
 * Mirrors what the LLM was previously asked to produce, but with zero
 * network dependency and zero rate-limit risk.
 */
function composeWeatherDiseaseSentence(
  w: WeatherInput,
  disease: DiseaseInput | null,
  verdict: Recommendation["verdict"],
): string {
  const diseaseName = disease?.diseaseName?.toLowerCase() ?? "";

  // ----- No disease diagnosed: weather-only reasoning -----
  if (!diseaseName || diseaseName === "healthy") {
    if (verdict === "SAFE_TO_SPRAY") {
      return `No active disease detected — today's calm, dry conditions make this an ideal preventive spray window.`;
    }
    if (verdict === "DO_NOT_SPRAY") {
      return `No active disease detected, so there is no urgency — wait for calmer, drier conditions before spraying.`;
    }
    return `No active disease detected; spraying now is optional — the weather is marginal, so consider waiting for a better window.`;
  }

  // ----- Disease-specific reasoning -----
  const isHighHumidity = w.humidity > 70;
  const isRainImminent = w.rainProbability >= 50;
  const isLowWind = w.windSpeedKph < 8;
  const isHot = w.tempC >= 32;
  const isHighUV = w.uvIndex >= 8;

  if (diseaseName.includes("mildew")) {
    if (isHighHumidity) {
      return `Powdery mildew spores germinate above 70% humidity — today's ${w.humidity}% air is primed for an outbreak, so wait for a drier morning to spray.`;
    }
    return `Powdery mildew is suppressed by dry foliage — today's ${w.humidity}% humidity is acceptable, so a morning fungicide application will stick well.`;
  }

  if (diseaseName.includes("late blight")) {
    if (isRainImminent) {
      return `Late blight fungicide needs 48h of dry leaf time — with ${w.rainProbability}% rain in the next 3h, spraying now would wash off before uptake.`;
    }
    return `Late blight (Phytophthora) is aggressive in cool, wet weather — with only ${w.rainProbability}% rain expected, a systemic fungicide applied now will be absorbed in time.`;
  }

  if (diseaseName.includes("early blight")) {
    if (isRainImminent) {
      return `Early blight (Alternaria) sprays must precede rain by 24h — with rain imminent (${w.rainProbability}%), wait for the weather to clear and re-spray.`;
    }
    return `Early blight pressure builds in warm humid weather — today's ${w.tempC}°C and ${w.humidity}% humidity are within the spray-safe envelope.`;
  }

  if (diseaseName.includes("rust")) {
    if (isLowWind) {
      return `Rust spores disperse on wind — today's calm ${w.windSpeedKph} kph air means spray droplets will land precisely, making it an ideal window.`;
    }
    return `Rust spreads on the wind — at ${w.windSpeedKph} kph there is real drift risk, so wait for stiller air before applying sulfur or strobilurin.`;
  }

  if (diseaseName.includes("bacterial spot")) {
    if (isRainImminent) {
      return `Bacterial spot copper sprays need 4h of dry leaf — with ${w.rainProbability}% rain imminent, the bactericide will wash off before it can adhere.`;
    }
    return `Bacterial spot pressure is high in warm, wet weather — a copper spray this morning will dry before any later shower and suppress the outbreak.`;
  }

  if (diseaseName.includes("leaf spot") || diseaseName.includes("spot")) {
    if (isRainImminent) {
      return `Leaf spot fungi spread via water splash — spraying before ${w.rainProbability}% rain would mostly wash off, so wait for a dry 24h window.`;
    }
    return `Leaf spot copper sprays adhere best on dry morning foliage — today's ${w.humidity}% humidity and ${w.rainProbability}% rain chance are within the safe range.`;
  }

  if (diseaseName.includes("anthracnose")) {
    if (isHighHumidity || isRainImminent) {
      return `Anthracnose thrives in prolonged wet weather — today's ${w.humidity}% humidity and ${w.rainProbability}% rain chance favour infection, so wait for drier conditions to spray.`;
    }
    return `Anthracnose pressure drops in dry air — today's ${w.humidity}% humidity is acceptable for a preventive fungicide application.`;
  }

  if (diseaseName.includes("rot")) {
    return `Rot pathogens love standing moisture — improve drainage first, then spray a copper-based bactericide in the morning so leaves dry fully during the day.`;
  }

  if (diseaseName.includes("mosaic") || diseaseName.includes("virus")) {
    return `Viral diseases have no cure — remove infected plants and control the aphid/thrips vectors with an insecticide spray during calm, cool morning hours.`;
  }

  // ----- Default disease-aware sentence -----
  if (verdict === "DO_NOT_SPRAY") {
    if (isHot) return `Heat stress will phytotoxicise the spray — wait for cooler conditions to treat the ${disease?.diseaseName}.`;
    if (isHighUV) return `High UV will photodegrade the treatment for ${disease?.diseaseName} — spray in the early morning instead.`;
    if (isRainImminent) return `Rain will wash the ${disease?.diseaseName} treatment off the leaf — wait for a dry window.`;
    return `Conditions are marginal for treating ${disease?.diseaseName} — wait for a calmer, drier day.`;
  }

  if (verdict === "SPRAY_WITH_CAUTION") {
    return `Conditions are acceptable for treating ${disease?.diseaseName} but not ideal — spray in the morning and monitor for drift.`;
  }

  return `Today's weather supports an effective ${disease?.diseaseName} spray — apply in the early morning for best uptake.`;
}

function computeRecommendation(
  w: WeatherInput,
  best: BestWindow | null,
  disease: DiseaseInput | null
): Recommendation {
  const rule = getDiseaseRule(disease?.diseaseName);

  const factors: Factor[] = [];
  const reasoning: string[] = [];
  const warnings: string[] = [];

  // ----- Rain -----
  let rainScore: number;
  if (w.rainProbability >= 60) {
    rainScore = 10;
    factors.push({ label: "Rain", value: `${w.rainProbability}% (next 3h)`, status: "bad", score: rainScore });
    warnings.push(`Heavy rainfall expected — ${w.rainProbability}% probability in next 3 hours. Pesticide will wash off before absorption.`);
  } else if (w.rainProbability >= rule.rainTolerance) {
    rainScore = 40;
    factors.push({ label: "Rain", value: `${w.rainProbability}% (next 3h)`, status: "warning", score: rainScore });
    warnings.push(`Rain likely (${w.rainProbability}% probability). Reduced efficacy — spray may wash off.`);
  } else if (w.rainProbability >= 20) {
    rainScore = 75;
    factors.push({ label: "Rain", value: `${w.rainProbability}% (next 3h)`, status: "warning", score: rainScore });
    reasoning.push(`Low rain chance (${w.rainProbability}%) — acceptable for spraying.`);
  } else {
    rainScore = 100;
    factors.push({ label: "Rain", value: `${w.rainProbability}% (next 3h)`, status: "good", score: rainScore });
    reasoning.push(`No rain expected — ${w.rainProbability}% probability in the next 3 hours.`);
  }

  // ----- Rain mm (wash-off risk) -----
  if (w.rainNext3hMm >= 2) {
    warnings.push(`${w.rainNext3hMm} mm of rain in the next 3 hours — pesticide will be washed off the leaf surface.`);
  }

  // ----- Wind -----
  let windScore: number;
  if (w.windSpeedKph >= 18) {
    windScore = 15;
    factors.push({ label: "Wind", value: `${w.windSpeedKph} kph`, status: "bad", score: windScore });
    warnings.push(`Strong wind (${w.windSpeedKph} kph) — high drift risk. Pesticide will not land on target.`);
  } else if (w.windSpeedKph >= rule.windTolerance) {
    windScore = 55;
    factors.push({ label: "Wind", value: `${w.windSpeedKph} kph`, status: "warning", score: windScore });
    warnings.push(`Moderate wind (${w.windSpeedKph} kph) — monitor drift carefully.`);
  } else {
    windScore = 100;
    factors.push({ label: "Wind", value: `${w.windSpeedKph} kph`, status: "good", score: windScore });
    reasoning.push(`Wind is low (${w.windSpeedKph} kph) — minimal drift risk.`);
  }

  // ----- Humidity (disease-aware) -----
  const [hMin, hMax] = rule.humidityIdeal;
  let humidityScore: number;
  if (w.humidity >= hMin && w.humidity <= hMax) {
    humidityScore = 100;
    factors.push({ label: "Humidity", value: `${w.humidity}%`, status: "good", score: humidityScore });
    reasoning.push(`Humidity (${w.humidity}%) is in the ideal range for ${disease?.diseaseName || "this crop"}.`);
  } else if (w.humidity > hMax) {
    humidityScore = 45;
    factors.push({ label: "Humidity", value: `${w.humidity}% (high)`, status: "warning", score: humidityScore });
    if (disease?.diseaseName?.toLowerCase().includes("mildew") || disease?.diseaseName?.toLowerCase().includes("blight")) {
      warnings.push(`High humidity (${w.humidity}%) favours ${disease.diseaseName} spread. Spraying now may worsen the outbreak.`);
    } else {
      warnings.push(`High humidity (${w.humidity}%) — slow drying, increased fungal risk.`);
    }
  } else {
    humidityScore = 60;
    factors.push({ label: "Humidity", value: `${w.humidity}% (low)`, status: "warning", score: humidityScore });
    warnings.push(`Low humidity (${w.humidity}%) — rapid evaporation, reduced pesticide uptake.`);
  }

  // ----- UV -----
  let uvScore: number;
  if (w.uvIndex >= 9) {
    uvScore = 20;
    factors.push({ label: "UV", value: `${w.uvIndex} (extreme)`, status: "bad", score: uvScore });
    warnings.push(`Extreme UV index (${w.uvIndex}) — rapid pesticide photodegradation.`);
  } else if (w.uvIndex >= rule.uvTolerance) {
    uvScore = 55;
    factors.push({ label: "UV", value: `${w.uvIndex} (high)`, status: "warning", score: uvScore });
    warnings.push(`High UV (${w.uvIndex}) — spray in the morning to avoid breakdown.`);
  } else {
    uvScore = 100;
    factors.push({ label: "UV", value: `${w.uvIndex}`, status: "good", score: uvScore });
    reasoning.push(`UV index is moderate (${w.uvIndex}) — pesticide stability preserved.`);
  }

  // ----- Temperature -----
  let tempScore: number;
  if (w.tempC >= 32) {
    tempScore = 30;
    factors.push({ label: "Temperature", value: `${w.tempC}°C (hot)`, status: "bad", score: tempScore });
    warnings.push(`Extreme heat (${w.tempC}°C) — phytotoxicity risk, leaf burn possible.`);
  } else if (w.tempC < 10) {
    tempScore = 50;
    factors.push({ label: "Temperature", value: `${w.tempC}°C (cold)`, status: "warning", score: tempScore });
    warnings.push(`Cold temperature (${w.tempC}°C) — reduced pesticide efficacy and slow plant uptake.`);
  } else if (w.tempC >= 15 && w.tempC <= 28) {
    tempScore = 100;
    factors.push({ label: "Temperature", value: `${w.tempC}°C`, status: "good", score: tempScore });
    reasoning.push(`Temperature (${w.tempC}°C) is optimal for spray uptake.`);
  } else {
    tempScore = 75;
    factors.push({ label: "Temperature", value: `${w.tempC}°C`, status: "warning", score: tempScore });
  }

  // ----- Visibility -----
  if (w.visibilityKm != null) {
    if (w.visibilityKm < 2) {
      factors.push({ label: "Visibility", value: `${w.visibilityKm} km (poor)`, status: "warning", score: 60 });
      warnings.push(`Low visibility (${w.visibilityKm} km) — fog may indicate high moisture.`);
    } else {
      factors.push({ label: "Visibility", value: `${w.visibilityKm} km`, status: "good", score: 95 });
    }
  }

  // ----- Weighted total -----
  const score = Math.round(
    rainScore * 0.30 +
    windScore * 0.22 +
    humidityScore * 0.18 +
    uvScore * 0.13 +
    tempScore * 0.12 +
    85 * 0.05 // visibility baseline
  );

  // ----- Verdict -----
  let verdict: Recommendation["verdict"];
  let headline: string;
  const hasHardBlock = warnings.some((w) =>
    w.includes("Heavy rainfall") ||
    w.includes("Strong wind") ||
    w.includes("Extreme UV") ||
    w.includes("Extreme heat") ||
    w.includes("High humidity") && w.includes("mildew") ||
    w.includes("High humidity") && w.includes("blight")
  );

  if (hasHardBlock || score < 45) {
    verdict = "DO_NOT_SPRAY";
    headline = "Do Not Spray";
  } else if (score < 70) {
    verdict = "SPRAY_WITH_CAUTION";
    headline = "Spray With Caution";
  } else {
    verdict = "SAFE_TO_SPRAY";
    headline = "Safe to Spray";
  }

  // ----- Best window -----
  const recommendedTime = best
    ? `${fmtHMin(best.startHour, 30)} – ${fmtHMin(best.endHour - 1, 30)}`
    : verdict === "SAFE_TO_SPRAY"
    ? "Tomorrow 6:30 AM – 8:30 AM"
    : "Wait for drier, calmer conditions";

  // ----- Disease-specific advice -----
  const diseaseAdvice = disease
    ? `${disease.diseaseName} on ${disease.plantType}: ${rule.notes}`
    : rule.notes;

  // ----- Confidence -----
  const confidence = Math.max(60, Math.min(98, score + (warnings.length === 0 ? 5 : -3)));

  return {
    verdict,
    headline,
    confidence,
    score,
    reasoning: reasoning.length ? reasoning : ["Conditions are within the standard agronomic envelope."],
    warnings,
    recommendedTime,
    bestWindowStart: best?.startHour ?? 6,
    bestWindowEnd: best?.endHour ?? 8,
    diseaseAdvice,
    factors,
  };
}

export async function POST(req: Request) {
  let body: {
    weather?: WeatherInput;
    location?: LocationInput;
    bestWindow?: BestWindow | null;
    disease?: DiseaseInput | null;
  };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ success: false, error: "Invalid JSON" }, { status: 400 });
  }
  if (!body.weather) {
    return NextResponse.json(
      { success: false, error: "Missing weather payload" },
      { status: 400 }
    );
  }

  const w = body.weather;
  const best = body.bestWindow ?? null;
  const disease = body.disease ?? null;

  const rec = computeRecommendation(w, best, disease);

  // Deterministic disease + weather enrichment sentence (replaces the
  // previous ZAI LLM call). Prepended to the reasoning list so it shows
  // up as the first bullet in the recommendation card.
  const enrichSentence = composeWeatherDiseaseSentence(w, disease, rec.verdict);
  rec.reasoning = [enrichSentence, ...rec.reasoning];

  return NextResponse.json({ success: true, recommendation: rec });
}
