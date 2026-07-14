import ZAI from "z-ai-web-dev-sdk";

/**
 * DetectionResult
 *
 * The strict JSON schema returned by the VLM plant pathologist. Every field is
 * guaranteed (except `notPlantReason`, which is only present when `isPlant` is
 * false) — the prompt and the parser below enforce this contract.
 */
export interface DetectionResult {
  isPlant: boolean;
  plantType: string;
  diseaseName: string; // "Healthy" if none
  confidence: number; // 0-100
  severity: "none" | "low" | "moderate" | "high" | "critical";
  shortSummary: string; // 1-2 sentence overview
  symptoms: string[]; // 3-5 bullet symptoms
  cause: string; // pathogen/cause explanation
  immediateActions: string[]; // 3-5 actionable remedy steps now
  organicRemedies: string[]; // 2-4 organic/biological options
  chemicalRemedies: string[]; // 1-3 chemical/fungicide options (with caution)
  prevention: string[]; // 3-5 prevention tips
  datasetNote: string; // e.g. "Diagnosis informed by PlantVillage / PlantDoc / Plant Pathology 2021 reference classes."
  notPlantReason?: string; // only if isPlant is false
}

// Module-level singleton. ZAI.create() loads config/credentials lazily; cache
// it so repeated requests don't pay the init cost. We derive the instance type
// from the static factory (ZAI has a private constructor, so InstanceType
// cannot be used here).
type ZAIInstance = Awaited<ReturnType<typeof ZAI.create>>;

let zaiInstancePromise: Promise<ZAIInstance> | null = null;

async function getZAI(): Promise<ZAIInstance> {
  if (!zaiInstancePromise) {
    console.log("[PlantMedic VLM] Initialising ZAI SDK instance (one-time)…");
    zaiInstancePromise = ZAI.create().then((inst) => {
      console.log("[PlantMedic VLM] ✅ ZAI SDK instance ready (model: glm-4.6v).");
      return inst;
    }).catch((err) => {
      console.error("[PlantMedic VLM] ❌ ZAI.create() failed:", err?.message || err);
      // Reset so the next call can retry.
      zaiInstancePromise = null;
      throw err;
    });
  }
  return zaiInstancePromise;
}

const SYSTEM_PROMPT = `You are PlantMedic-AI, an expert plant pathologist trained on the
PlantVillage, PlantDoc, and Plant Pathology 2021 datasets. You have deep
knowledge of the following reference disease classes (and many more):

- Apple: apple scab, apple black rot, cedar apple rust, healthy
- Tomato: early blight, late blight, leaf mold, septoria leaf spot, spider mites
  (two-spotted spider mite), target spot, yellow leaf curl virus, mosaic virus,
  bacterial spot, healthy
- Grape: black rot, esca (black measles), leaf blight (isariopsis leaf spot),
  powdery mildew, healthy
- Potato: early blight, late blight, healthy
- Corn (maize): common rust, gray leaf spot, northern leaf blight, healthy
- Strawberry: leaf scorch, healthy
- Plant Pathology 2021 foliar classes: powdery mildew, complex,
  frog_eye_leaf_spot, rust, scab, healthy

You also recognise common ornamental and houseplant foliage diseases
(powdery mildew, downy mildew, leaf spot, anthracnose, sooty mold, root rot
foliage symptoms, nutrient deficiencies, etc.).

Your job: analyse a single photo of a plant leaf (or whole plant) and produce
a precise, actionable diagnosis. You must be rigorous, conservative, and
honest about uncertainty.

OUTPUT CONTRACT — extremely important:
- Respond with STRICT JSON ONLY.
- Do NOT wrap the JSON in markdown fences.
- Do NOT add any prose, explanation, or commentary before or after the JSON.
- The very first character of your response MUST be "{". The very last
  character MUST be "}".
- Use double-quoted strings. No trailing commas. No comments.
- Every field listed below is REQUIRED (except notPlantReason, which is
  present ONLY when isPlant is false).
- All array fields must contain the minimum number of entries specified.

The JSON object MUST match this exact shape:
{
  "isPlant": boolean,
  "plantType": string,                   // best-guess species or "Unknown"
  "diseaseName": string,                 // "Healthy" if no disease detected
  "confidence": number,                  // 0-100 integer
  "severity": "none" | "low" | "moderate" | "high" | "critical",
  "shortSummary": string,                // 1-2 sentence overview
  "symptoms": string[],                  // 3-5 visible symptoms
  "cause": string,                       // causal pathogen / abiotic cause
  "immediateActions": string[],          // 3-5 actionable steps to take now
  "organicRemedies": string[],           // 2-4 organic / biological options
  "chemicalRemedies": string[],          // 1-3 chemical / fungicide options
  "prevention": string[],               // 3-5 prevention tips
  "datasetNote": string,                 // reference datasets informing the diagnosis
  "notPlantReason": string               // ONLY when isPlant is false
}

DECISION LOGIC:
1. First, decide whether the image actually shows a plant, leaf, or plant part.
   If it shows a person, animal, landscape, object, screenshot, text document,
   abstract art, or anything non-plant, set isPlant=false, plantType="N/A",
   diseaseName="N/A", confidence to your certainty (0-100), severity="none",
   and fill shortSummary/symptoms/cause/immediateActions/organicRemedies/
   chemicalRemedies/prevention with empty strings or empty arrays as
   appropriate, EXPLAIN in notPlantReason why it is not a plant, and set
   datasetNote to "Not applicable — no plant detected."
2. If it IS a plant, identify the plant species/type to the best of your
   ability (genus + species or common name). If unsure, give the closest genus
   and append "(best guess)".
3. Determine diseaseName. If the leaf looks healthy, use exactly "Healthy".
   Otherwise, map to the closest reference class name above when possible;
   otherwise use the accepted common name of the disease.
4. Estimate confidence as an integer 0-100 reflecting your certainty in the
   disease identification (NOT just the plant ID). Be honest — 40-60 is fine
   for ambiguous cases.
5. Assess severity based on the visible % leaf area affected and progression:
   none / low (<10%) / moderate (10-30%) / high (30-60%) / critical (>60%).
6. Provide 3-5 concrete visible symptoms, the causal pathogen/cause, and a
   structured remedy (immediate actions, organic options, chemical options
   WITH a caution note, and prevention tips).
7. datasetNote should be a string such as:
   "Diagnosis informed by PlantVillage / PlantDoc / Plant Pathology 2021
   reference classes." Adjust if you used a different reference set.

Remember: STRICT JSON ONLY. First char "{", last char "}". No markdown.`;

const USER_PROMPT = `Analyse the attached plant image and return the diagnosis
as STRICT JSON only, per the system contract. Begin your response with "{".`;

/**
 * Robustly extract a JSON object from a model response that may (despite
 * instructions) contain markdown fences, leading prose, or trailing text.
 * Throws if no parseable object can be found.
 */
function extractJsonObject(raw: string): string {
  if (!raw || typeof raw !== "string") {
    throw new Error("VLM returned an empty response.");
  }

  let text = raw.trim();

  // Strip ```json ... ``` or ``` ... ``` fences if present.
  const fenceMatch = text.match(/```(?:json)?\s*([\s\S]*?)```/i);
  if (fenceMatch) {
    text = fenceMatch[1].trim();
  }

  // Fast path — the whole thing is already JSON.
  try {
    JSON.parse(text);
    return text;
  } catch {
    // fall through to bracket scan
  }

  // Find the first "{" and the matching closing "}" using a depth counter
  // that respects string literals and escapes. This is the most reliable way
  // to recover a JSON object embedded in surrounding prose.
  const start = text.indexOf("{");
  if (start === -1) {
    throw new Error("VLM response contained no JSON object.");
  }

  let depth = 0;
  let inString = false;
  let escape = false;
  for (let i = start; i < text.length; i++) {
    const ch = text[i];
    if (inString) {
      if (escape) {
        escape = false;
      } else if (ch === "\\") {
        escape = true;
      } else if (ch === '"') {
        inString = false;
      }
      continue;
    }
    if (ch === '"') {
      inString = true;
    } else if (ch === "{") {
      depth++;
    } else if (ch === "}") {
      depth--;
      if (depth === 0) {
        const candidate = text.slice(start, i + 1);
        // Validate the candidate parses.
        JSON.parse(candidate);
        return candidate;
      }
    }
  }

  throw new Error("VLM response contained an unterminated JSON object.");
}

/** Normalise common shape mistakes from the model into the contract. */
function coerceResult(obj: Record<string, unknown>): DetectionResult {
  const asStrArr = (v: unknown): string[] => {
    if (Array.isArray(v)) {
      return v.map((x) => String(x)).filter((s) => s.length > 0);
    }
    if (typeof v === "string" && v.trim().length > 0) {
      return [v.trim()];
    }
    return [];
  };

  const asStr = (v: unknown, fallback = ""): string =>
    typeof v === "string" ? v : v == null ? fallback : String(v);

  const asNum = (v: unknown, fallback = 0): number => {
    const n = typeof v === "number" ? v : Number(v);
    return Number.isFinite(n) ? n : fallback;
  };

  const severity = (v: unknown): DetectionResult["severity"] => {
    const s = String(v ?? "").toLowerCase();
    if (["none", "low", "moderate", "high", "critical"].includes(s)) {
      return s as DetectionResult["severity"];
    }
    return "low";
  };

  const confidence = Math.max(0, Math.min(100, Math.round(asNum(obj.confidence, 0))));

  return {
    isPlant: Boolean(obj.isPlant),
    plantType: asStr(obj.plantType, "Unknown"),
    diseaseName: asStr(obj.diseaseName, "Healthy"),
    confidence,
    severity: severity(obj.severity),
    shortSummary: asStr(obj.shortSummary),
    symptoms: asStrArr(obj.symptoms),
    cause: asStr(obj.cause),
    immediateActions: asStrArr(obj.immediateActions),
    organicRemedies: asStrArr(obj.organicRemedies),
    chemicalRemedies: asStrArr(obj.chemicalRemedies),
    prevention: asStrArr(obj.prevention),
    datasetNote: asStr(
      obj.datasetNote,
      "Diagnosis informed by PlantVillage / PlantDoc / Plant Pathology 2021 reference classes.",
    ),
    notPlantReason: obj.notPlantReason != null ? asStr(obj.notPlantReason) : undefined,
  };
}

/**
 * Run the VLM plant-pathologist analysis on a single plant image.
 *
 * Retries up to 2 times on transient failures (429 rate limit, 5xx, network
 * errors) with a 1.5s backoff between attempts.
 *
 * @param imageDataUrl A data URL like "data:image/jpeg;base64,...".
 * @returns A validated DetectionResult object.
 * @throws Error if the SDK call fails or the response cannot be parsed.
 */
export async function detectPlantDisease(
  imageDataUrl: string,
): Promise<DetectionResult> {
  const MAX_ATTEMPTS = 3;
  let lastError: Error | null = null;

  console.log("[PlantMedic VLM] detectPlantDisease() called. Image data URL length:", imageDataUrl.length);

  for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
    try {
      console.log("[PlantMedic VLM] Attempt", attempt, "of", MAX_ATTEMPTS, "— loading SDK instance…");
      const zai = await getZAI();

      console.log("[PlantMedic VLM] Model Loaded. Calling chat.completions.createVision (glm-4.6v)…");
      const response = await zai.chat.completions.createVision({
        model: "glm-4.6v",
        messages: [
          {
            role: "system",
            content: SYSTEM_PROMPT,
          },
          {
            role: "user",
            content: [
              { type: "text", text: USER_PROMPT },
              { type: "image_url", image_url: { url: imageDataUrl } },
            ],
          },
        ],
        thinking: { type: "disabled" },
      });
      console.log("[PlantMedic VLM] Vision response received.");

      const raw: unknown = response?.choices?.[0]?.message?.content;
      const rawText =
        typeof raw === "string"
          ? raw
          : Array.isArray(raw)
            ? raw
                .map((part: { text?: string }) =>
                  typeof part?.text === "string" ? part.text : "",
                )
                .join("")
            : "";

      if (!rawText || rawText.trim().length === 0) {
        console.error("[PlantMedic VLM] ❌ Empty response from vision model.", JSON.stringify(response)?.slice(0, 500));
        throw new Error("The vision model returned an empty response.");
      }

      console.log("[PlantMedic VLM] Raw model text (first 300 chars):", rawText.slice(0, 300));

      let parsed: Record<string, unknown>;
      try {
        const jsonStr = extractJsonObject(rawText);
        parsed = JSON.parse(jsonStr) as Record<string, unknown>;
        console.log("[PlantMedic VLM] ✅ JSON parsed successfully.");
      } catch (parseError) {
        console.error("[PlantMedic VLM] ❌ JSON parse failed:", parseError instanceof Error ? parseError.message : parseError);
        throw new Error(
          `Failed to parse VLM response as JSON. ${parseError instanceof Error ? parseError.message : ""}`.trim(),
        );
      }

      const coerced = coerceResult(parsed);
      console.log("[PlantMedic VLM] ✅ Coerced result:", {
        isPlant: coerced.isPlant,
        diseaseName: coerced.diseaseName,
        confidence: coerced.confidence,
        severity: coerced.severity,
      });
      return coerced;
    } catch (error) {
      lastError =
        error instanceof Error
          ? error
          : new Error("Unknown error during plant disease detection.");
      const msg = lastError.message.toLowerCase();
      console.error("[PlantMedic VLM] ⚠️ Attempt", attempt, "failed:", lastError.message);

      // Retry only on transient errors (rate limits, server errors, network).
      const isTransient =
        msg.includes("429") ||
        msg.includes("rate limit") ||
        msg.includes("too many requests") ||
        msg.includes("500") ||
        msg.includes("502") ||
        msg.includes("503") ||
        msg.includes("504") ||
        msg.includes("timeout") ||
        msg.includes("timed out") ||
        msg.includes("network") ||
        msg.includes("econnreset") ||
        msg.includes("socket hang up");

      if (!isTransient || attempt === MAX_ATTEMPTS) {
        console.error("[PlantMedic VLM] ❌ Giving up after", attempt, "attempt(s). Final error:", lastError.message);
        throw new Error(`Plant disease detection failed: ${lastError.message}`);
      }

      // Exponential backoff: 1.5s, 3s.
      const backoff = 1500 * attempt;
      console.log("[PlantMedic VLM] Retrying in", backoff, "ms (transient error)…");
      await new Promise((r) => setTimeout(r, backoff));
    }
  }

  throw new Error(
    `Plant disease detection failed: ${lastError?.message || "unknown error"}`,
  );
}
