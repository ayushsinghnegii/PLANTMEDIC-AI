import { NextResponse } from "next/server";
import { findDiseasePlan } from "@/lib/disease-plans";

/**
 * POST /api/treatment-plan
 *
 * Returns a disease-specific treatment timeline + medicine comparison data.
 *
 * As of the PyTorch CV pipeline migration (Task 5), the structured plan
 * (timeline + medicines) comes from `src/lib/disease-plans.ts`
 * (deterministic, curated per disease) and the introductory sentence is
 * generated deterministically from the disease name + recovery timeframe.
 *
 * Body:
 *   { disease?: { diseaseName, plantType, severity } | null }
 *
 * Response:
 *   {
 *     success: true,
 *     plan: {
 *       diseaseName: string,
 *       plantType: string,
 *       recoveryDays: number,
 *       aiIntro: string,            // natural-language intro
 *       timeline: TimelineStep[],
 *       medicines: Medicine[]
 *     }
 *   }
 */

interface DiseaseInput {
  diseaseName: string;
  plantType: string;
  severity: "none" | "low" | "moderate" | "high" | "critical";
}

/** Compose a warm, disease-specific opening sentence for the treatment plan. */
function composeIntro(disease: DiseaseInput | null, recoveryDays: number): string {
  if (!disease) {
    return `Here is a ${recoveryDays}-day general treatment plan. Follow each step in order for the best chance of full recovery.`;
  }

  const { diseaseName, plantType, severity } = disease;
  const lower = diseaseName.toLowerCase();

  // Healthy plant — no treatment needed.
  if (lower === "healthy" || severity === "none") {
    return `Great news — your ${plantType} is healthy. No treatment is required; follow the preventive steps below to keep it that way.`;
  }

  // Disease-aware encouraging opener referencing the specific disease + timeframe.
  const severityPhrase =
    severity === "critical"
      ? "This is a serious case — act now to save the plant"
      : severity === "high"
        ? "The infection is advanced — prompt action will turn it around"
        : severity === "moderate"
          ? "Caught in time — your plant can fully recover"
          : "Early-stage infection — quick action will clear it up";

  // Reference disease family for specificity.
  let diseasePhrase: string;
  if (lower.includes("mildew")) {
    diseasePhrase = `powdery mildew on your ${plantType}`;
  } else if (lower.includes("blight")) {
    diseasePhrase = `${diseaseName} on your ${plantType} — a fast-moving pathogen`;
  } else if (lower.includes("rust")) {
    diseasePhrase = `${diseaseName} on your ${plantType}`;
  } else if (lower.includes("spot")) {
    diseasePhrase = `the leaf spot infection on your ${plantType}`;
  } else if (lower.includes("rot")) {
    diseasePhrase = `${diseaseName} on your ${plantType} — tissue decay needs immediate containment`;
  } else if (lower.includes("mosaic") || lower.includes("virus")) {
    diseasePhrase = `the viral infection on your ${plantType}`;
  } else {
    diseasePhrase = `${diseaseName} on your ${plantType}`;
  }

  return `Let's tackle ${diseasePhrase} together. ${severityPhrase}; follow the ${recoveryDays}-day plan below and your ${plantType} should bounce back.`;
}

export async function POST(req: Request) {
  let body: { disease?: DiseaseInput | null };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ success: false, error: "Invalid JSON" }, { status: 400 });
  }

  const disease = body.disease ?? null;
  const plan = findDiseasePlan(disease?.diseaseName);
  const aiIntro = composeIntro(disease, plan.recoveryDays);

  return NextResponse.json({
    success: true,
    plan: {
      diseaseName: disease?.diseaseName || "Unknown",
      plantType: disease?.plantType || "your plant",
      recoveryDays: plan.recoveryDays,
      aiIntro,
      timeline: plan.timeline,
      medicines: plan.medicines,
    },
  });
}
