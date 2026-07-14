import { NextResponse } from "next/server";

/**
 * POST /api/disease-forecast
 *
 * Predicts 7-day disease risk using weather forecast + detected disease.
 *
 * Body:
 *   {
 *     daily: [
 *       { date, tempMaxC, tempMinC, rainProbability, rainMm, windSpeedMax, humidity, uvIndexMax, weatherCode },
 *       ... 7 days
 *     ],
 *     disease?: { diseaseName, plantType, severity } | null
 *   }
 *
 * Response:
 *   {
 *     success: true,
 *     forecast: [
 *       {
 *         date, dayName, tempMaxC, tempMinC, rainProbability, rainMm,
 *         windSpeedMax, humidity, diseaseRisk: "Low"|"Moderate"|"High"|"Very High",
 *         riskScore: 0..100, riskColor: "#hex", reasoning: string
 *       },
 *       ... 7 days
 *     ],
 *     weeklyTrend: "improving" | "worsening" | "stable"
 *   }
 */

interface DailyInput {
  date: string;
  tempMaxC: number;
  tempMinC: number;
  rainProbability: number;
  rainMm: number;
  windSpeedMax: number;
  humidity: number;
  uvIndexMax: number;
  weatherCode: number;
  weatherLabel?: string;
}

interface DiseaseInput {
  diseaseName: string;
  plantType: string;
  severity: "none" | "low" | "moderate" | "high" | "critical";
}

type Risk = "Low" | "Moderate" | "High" | "Very High";

interface ForecastDay {
  date: string;
  dayName: string;
  tempMaxC: number;
  tempMinC: number;
  rainProbability: number;
  rainMm: number;
  windSpeedMax: number;
  humidity: number;
  diseaseRisk: Risk;
  riskScore: number;
  riskColor: string;
  reasoning: string;
}

/** Disease-specific risk weightings.
 *  Each returns a 0..100 risk score for a given day's weather. */
function computeDayRisk(day: DailyInput, disease: DiseaseInput | null): { score: number; reasoning: string } {
  const diseaseName = disease?.diseaseName?.toLowerCase() || "";
  const baseSeverity = disease
    ? { none: 0, low: 10, moderate: 20, high: 30, critical: 40 }[disease.severity] || 0
    : 0;

  let score = 25 + baseSeverity; // baseline risk + current severity bias
  const reasons: string[] = [];

  // Humidity contributions
  if (day.humidity >= 85) {
    score += 22;
    reasons.push(`Very high humidity (${day.humidity}%)`);
  } else if (day.humidity >= 70) {
    score += 14;
    reasons.push(`High humidity (${day.humidity}%)`);
  } else if (day.humidity < 40) {
    score -= 8;
    reasons.push(`Dry air (${day.humidity}% humidity) suppresses fungal growth`);
  }

  // Rain contributions
  if (day.rainProbability >= 70) {
    score += 18;
    reasons.push(`Heavy rain expected (${day.rainProbability}% probability)`);
  } else if (day.rainProbability >= 50) {
    score += 10;
    reasons.push(`Rain likely (${day.rainProbability}%)`);
  } else if (day.rainProbability < 20) {
    score -= 6;
    reasons.push(`Dry day (${day.rainProbability}% rain)`);
  }
  if (day.rainMm >= 10) {
    score += 8;
    reasons.push(`${day.rainMm}mm rainfall`);
  }

  // Temperature contributions — most fungal diseases thrive in 18-28°C
  const avgT = (day.tempMaxC + day.tempMinC) / 2;
  if (avgT >= 18 && avgT <= 28) {
    score += 10;
    if (diseaseName.includes("blight") || diseaseName.includes("mildew") || diseaseName.includes("rust")) {
      reasons.push(`Optimal fungal growth temperature (${Math.round(avgT)}°C)`);
    }
  } else if (avgT > 32 || avgT < 5) {
    score -= 12;
    reasons.push(`Extreme temperature (${Math.round(avgT)}°C) suppresses pathogen activity`);
  }

  // Disease-specific amplifiers
  if (diseaseName.includes("powdery mildew")) {
    if (day.humidity >= 60 && day.humidity <= 80 && avgT >= 20 && avgT <= 27) {
      score += 12;
      reasons.push("Powdery mildew thrives in warm, moderately humid conditions");
    }
  } else if (diseaseName.includes("late blight")) {
    if (day.humidity >= 90 && avgT >= 10 && avgT <= 22 && day.rainProbability >= 50) {
      score += 20;
      reasons.push("Late blight explosive risk — cool, wet, high humidity");
    }
  } else if (diseaseName.includes("early blight")) {
    if (avgT >= 24 && avgT <= 30 && day.humidity >= 70) {
      score += 10;
      reasons.push("Early blight favours warm, humid weather");
    }
  } else if (diseaseName.includes("rust")) {
    if (day.humidity >= 70 && day.windSpeedMax >= 10) {
      score += 8;
      reasons.push("Rust spores spread via wind and humidity");
    }
  } else if (diseaseName.includes("leaf spot") || diseaseName.includes("bacterial")) {
    if (day.rainMm >= 5) {
      score += 12;
      reasons.push("Splash-dispersed pathogens thrive in rain");
    }
  }

  score = Math.max(0, Math.min(100, Math.round(score)));

  const reasoning = reasons.length
    ? reasons.join(" · ")
    : "Stable weather conditions with no strong disease-pressure signals.";

  return { score, reasoning };
}

function scoreToRisk(score: number): { risk: Risk; color: string } {
  if (score >= 75) return { risk: "Very High", color: "#dc2626" }; // red-600
  if (score >= 55) return { risk: "High", color: "#ea580c" };       // orange-600
  if (score >= 35) return { risk: "Moderate", color: "#ca8a04" };   // yellow-600
  return { risk: "Low", color: "#16a34a" };                         // green-600
}

function dayName(dateStr: string): string {
  const d = new Date(dateStr);
  return d.toLocaleDateString("en-US", { weekday: "long" });
}

export async function POST(req: Request) {
  let body: { daily?: DailyInput[]; disease?: DiseaseInput | null };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ success: false, error: "Invalid JSON" }, { status: 400 });
  }
  if (!body.daily || !Array.isArray(body.daily) || body.daily.length === 0) {
    return NextResponse.json(
      { success: false, error: "Missing daily forecast array" },
      { status: 400 }
    );
  }

  const disease = body.disease ?? null;
  const forecast: ForecastDay[] = body.daily.slice(0, 7).map((day) => {
    const { score, reasoning } = computeDayRisk(day, disease);
    const { risk, color } = scoreToRisk(score);
    return {
      date: day.date,
      dayName: dayName(day.date),
      tempMaxC: day.tempMaxC,
      tempMinC: day.tempMinC,
      rainProbability: day.rainProbability,
      rainMm: day.rainMm,
      windSpeedMax: day.windSpeedMax,
      humidity: day.humidity,
      diseaseRisk: risk,
      riskScore: score,
      riskColor: color,
      reasoning,
    };
  });

  // Trend: compare average risk of first 3 days vs last 4 days.
  const first3 = forecast.slice(0, 3).reduce((a, b) => a + b.riskScore, 0) / Math.min(3, forecast.length);
  const last4 = forecast.slice(3).reduce((a, b) => a + b.riskScore, 0) / Math.max(1, forecast.length - 3);
  const weeklyTrend: "improving" | "worsening" | "stable" =
    last4 < first3 - 5 ? "improving" : last4 > first3 + 5 ? "worsening" : "stable";

  return NextResponse.json({ success: true, forecast, weeklyTrend });
}
