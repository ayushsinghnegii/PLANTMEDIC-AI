import { NextRequest, NextResponse } from "next/server";
import { predictDisease } from "@/lib/onnx-ai";

export const runtime = "nodejs";
export const maxDuration = 30;

// ── Disease knowledge base for enrichment (symptoms, remedies) ──────────
const DISEASE_KB: Record<string, {
  symptoms: string[];
  cause: string;
  immediateActions: string[];
  organicRemedies: string[];
  chemicalRemedies: string[];
  prevention: string[];
  shortSummary: string;
}> = {
  "Early Blight": {
    shortSummary: "Early blight is a fungal disease causing brown spots with concentric rings on leaves, stems, and fruits.",
    symptoms: ["Brown circular spots with concentric rings (target pattern)", "Yellow halos around affected areas", "Spots start on older, lower leaves", "Premature leaf drop in severe cases"],
    cause: "Alternaria solani — a soil-borne fungus that thrives in warm, humid conditions (24-29°C).",
    immediateActions: ["Remove and destroy infected lower leaves immediately", "Avoid overhead watering — water at the base only", "Improve air circulation by staking and pruning", "Apply mulch to prevent soil splash onto leaves"],
    organicRemedies: ["Copper-based fungicide (organic-approved, apply every 7-10 days)", "Neem oil spray (1% solution, apply in early morning or evening)", "Baking soda spray (1 tbsp per gallon + 1 tsp oil, weekly)", "Compost tea foliar spray to boost plant immunity"],
    chemicalRemedies: ["Chlorothalonil (broad-spectrum protectant, rotate modes of action)", "Mancozeb (protectant fungicide, apply every 7-10 days)", "Azoxystrobin (systemic, rotate every 14 days)"],
    prevention: ["Rotate crops (3-year cycle, avoid solanaceous plants)", "Use disease-free certified seeds/transplants", "Space plants for good airflow (60-90cm apart)", "Remove plant debris at end of season", "Use resistant varieties when available"],
  },
  "Late Blight": {
    shortSummary: "Late blight is a devastating oomycete disease causing water-soaked lesions that rapidly destroy foliage and tubers.",
    symptoms: ["Water-soaked dark green to brown lesions on leaves", "White fuzzy growth on leaf undersides (humid conditions)", "Rapid defoliation in 7-10 days under favorable conditions", "Dark, sunken lesions on stems and fruits/tubers"],
    cause: "Phytophthora infestans — an oomycete pathogen that spreads rapidly in cool, wet weather (15-20°C, high humidity).",
    immediateActions: ["Remove and destroy ALL infected plant parts immediately", "Do NOT compost infected material — burn or bag it", "Avoid working with plants when wet", "Apply fungicide immediately if disease is caught early"],
    organicRemedies: ["Copper fungicide (most effective organic option, apply every 5-7 days)", "Horsetail extract (silica-rich, strengthens plant cell walls)", "Compost tea as preventive immune booster"],
    chemicalRemedies: ["Mancozeb or Chlorothalonil (protectant, apply before infection)", "Metalaxyl-M (systemic, specific for oomycetes)", "Cymoxanil (locally systemic, use in rotation)"],
    prevention: ["Plant certified disease-free seed tubers", "Ensure good drainage — avoid waterlogged soil", "Space plants for airflow", "Destroy volunteer plants and cull piles", "Monitor weather for blight-favorable conditions"],
  },
  "Apple Scab": {
    shortSummary: "Apple scab is a fungal disease causing olive-green to black velvety spots on leaves, fruits, and flowers.",
    symptoms: ["Olive-green to dark brown velvety spots on leaves", "Distorted, puckered, or curled leaves", "Scabby, cracked lesions on fruit surface", "Premature leaf and fruit drop"],
    cause: "Venturia inaequalis — a fungus that overwinters on fallen leaves and infects in spring during wet conditions.",
    immediateActions: ["Rake and destroy fallen leaves under the tree", "Prune infected shoots and water sprouts", "Apply fungicide at bud break (green tip stage)", "Improve air circulation by pruning for open canopy"],
    organicRemedies: ["Sulfur-based fungicide (apply from green tip through petal fall)", "Neem oil (suppresses spore germination)", "Potassium bicarbonate spray (changes leaf surface pH)"],
    chemicalRemedies: ["Captan (protectant, apply every 7-10 days from bud break)", "Myclobutanil (systemic, every 10-14 days)", "Difenoconazole (systemic, rotate with protectants)"],
    prevention: ["Rake and destroy all fallen leaves in autumn", "Apply dormant oil in late winter", "Prune for open canopy and airflow", "Choose scab-resistant varieties (e.g., Liberty, Freedom)", "Apply fungicide preventively from green tip stage"],
  },
  "Common Rust": {
    shortSummary: "Common rust is a fungal disease causing reddish-brown pustules on leaves, reducing photosynthesis and yield.",
    symptoms: ["Small, reddish-brown raised pustules on leaf surfaces", "Pustules may coalesce into larger blotches", "Yellowing of tissue around pustules", "Premature senescence of heavily infected leaves"],
    cause: "Puccinia sorghi — a fungus requiring living plant tissue to survive, spread by wind-blown spores.",
    immediateActions: ["Remove and destroy infected leaves", "Avoid overhead irrigation", "Apply fungicide if infection is severe", "Control volunteer corn plants"],
    organicRemedies: ["Sulfur-based fungicide (apply at first sign of pustules)", "Neem oil spray (antifungal properties)", "Baking soda + horticultural oil (alkaline environment inhibits rust)"],
    chemicalRemedies: ["Mancozeb (protectant, every 7 days during risk period)", "Azoxystrobin (systemic, every 14-21 days)", "Propiconazole (systemic, every 14 days)"],
    prevention: ["Plant resistant hybrids", "Avoid late planting (rust favors mature plants)", "Maintain balanced nitrogen fertilization", "Control weeds and volunteer corn"],
  },
  "Powdery Mildew": {
    shortSummary: "Powdery mildew is a fungal disease covering leaf surfaces with a white to grayish powdery growth.",
    symptoms: ["White to grayish powdery patches on upper leaf surfaces", "Yellowing and browning of affected tissue", "Stunted, distorted new growth", "Premature leaf drop in severe cases"],
    cause: "Podosphaera spp. — a fungus that thrives in warm, dry days and cool, humid nights.",
    immediateActions: ["Remove and destroy heavily infected leaves", "Improve air circulation by pruning", "Avoid excess nitrogen fertilization", "Apply organic or chemical fungicide"],
    organicRemedies: ["Potassium bicarbonate (1 tbsp per gallon, weekly)", "Neem oil (1% solution, every 7-14 days)", "Milk spray (1:9 milk:water, weekly)", "Sulfur-based fungicide (organic-approved)"],
    chemicalRemedies: ["Myclobutanil (systemic, every 10-14 days)", "Trifloxystrobin (locally systemic)", "Triadimefon (systemic, rotate)"],
    prevention: ["Space plants for good airflow", "Avoid shade — plant in full sun", "Avoid overhead watering", "Use resistant varieties", "Remove infected plant debris"],
  },
  "Leaf Scorch": {
    shortSummary: "Leaf scorch is a fungal disease causing purple to brown spots with dark borders on strawberry leaves.",
    symptoms: ["Small purple spots on upper leaf surface", "Spots enlarge into V-shaped lesions with dark borders", "Lesions coalesce causing leaf scorch appearance", "Premature leaf death"],
    cause: "Diplocarpon earlianum — a fungus spread by splashing water, favored by wet, humid conditions.",
    immediateActions: ["Remove and destroy infected leaves", "Avoid overhead irrigation", "Apply mulch to reduce water splash", "Thin plants for better air circulation"],
    organicRemedies: ["Copper-based fungicide (apply at first sign)", "Neem oil spray", "Compost tea to boost plant immunity"],
    chemicalRemedies: ["Captan (protectant, every 7-10 days)", "Thiophanate-methyl (systemic, rotate)"],
    prevention: ["Use disease-free planting stock", "Renovate beds after harvest", "Space plants adequately", "Remove old leaves in spring before new growth"],
  },
  "Bacterial Spot": {
    shortSummary: "Bacterial spot is a bacterial disease causing water-soaked spots on leaves and fruits that turn brown and scabbed.",
    symptoms: ["Water-soaked spots on leaves that turn brown/black", "Spots on fruits are raised, scab-like, and brown", "Yellow halos around leaf spots", "Defoliation in severe cases"],
    cause: "Xanthomonas spp. — bacteria spread by splashing water, contaminated seed, and tools.",
    immediateActions: ["Remove and destroy infected plant parts", "Disinfect tools between plants (10% bleach solution)", "Avoid overhead watering", "Do NOT work with plants when wet"],
    organicRemedies: ["Copper-based bactericide (most effective organic option)", "Plant extracts (garlic, neem) for suppression"],
    chemicalRemedies: ["Copper + mancozeb tank mix (every 7-10 days)", "Streptomycin (for tomatoes, early in season)"],
    prevention: ["Use disease-free certified seed", "Treat seed with hot water (122°F for 25 min)", "Rotate crops (2-year minimum)", "Avoid working with wet plants", "Control weeds and volunteer hosts"],
  },
  "Septoria Leaf Spot": {
    shortSummary: "Septoria leaf spot is a fungal disease causing small circular spots with dark borders and gray centers on tomato leaves.",
    symptoms: ["Small circular spots (3-6mm) with dark borders", "Gray to white centers with tiny black pycnidia", "Spots start on lower, older leaves", "Progressive defoliation from bottom up"],
    cause: "Septoria lycopersici — a fungus spread by splashing rain, favored by wet, humid conditions.",
    immediateActions: ["Remove infected lower leaves immediately", "Mulch around plants to prevent soil splash", "Stake plants to keep foliage off ground", "Avoid overhead watering"],
    organicRemedies: ["Copper fungicide (every 7-10 days)", "Potassium bicarbonate spray", "Neem oil (antifungal)"],
    chemicalRemedies: ["Chlorothalonil (protectant, every 7 days)", "Mancozeb (protectant, rotate)", "Azoxystrobin (systemic, rotate)"],
    prevention: ["Rotate crops (2-3 year cycle)", "Remove plant debris at season end", "Space plants for airflow", "Use mulch barrier", "Avoid overhead irrigation"],
  },
  "Black Rot": {
    shortSummary: "Black rot is a fungal disease causing brown lesions with black fruiting bodies on grape leaves and berries.",
    symptoms: ["Brown circular lesions with dark borders on leaves", "Black fruiting bodies (pycnidia) in lesion centers", "Shriveling and mummification of infected berries", "Tan to brown irregular spots on leaves"],
    cause: "Guignardia bidwellii — a fungus overwintering on mummified berries and infected canes.",
    immediateActions: ["Remove and destroy mummified berries", "Prune out infected canes", "Remove infected leaves", "Apply fungicide from bud break through veraison"],
    organicRemedies: ["Copper-based fungicide", "Potassium bicarbonate spray"],
    chemicalRemedies: ["Mancozeb (protectant, every 7-10 days)", "Myclobutanil (systemic)", "Captan (protectant)"],
    prevention: ["Remove all mummified berries and fallen leaves", "Prune for airflow", "Apply dormant fungicide in early spring", "Use resistant varieties if available"],
  },
  "Healthy": {
    shortSummary: "Your plant appears healthy with no visible disease symptoms detected.",
    symptoms: [],
    cause: "No pathogen detected",
    immediateActions: [],
    organicRemedies: [],
    chemicalRemedies: [],
    prevention: ["Maintain proper watering (deep, infrequent)", "Ensure good air circulation around plants", "Monitor regularly for early signs of disease", "Use balanced organic fertilizer", "Mulch to retain moisture and suppress weeds"],
  },
};

const DEFAULT_DISEASE_INFO = {
  shortSummary: "A plant disease has been detected. Follow the treatment recommendations below.",
  symptoms: ["Visible lesions or discoloration on the leaf"],
  cause: "Pathogen detected — see disease name for details.",
  immediateActions: ["Remove and destroy infected plant parts", "Avoid overhead watering", "Improve air circulation", "Monitor spread daily"],
  organicRemedies: ["Neem oil spray (1% solution)", "Copper-based fungicide", "Baking soda spray (1 tbsp/gal)"],
  chemicalRemedies: ["Chlorothalonil (broad-spectrum protectant)", "Mancozeb (protectant fungicide)"],
  prevention: ["Practice crop rotation", "Use disease-free seeds", "Space plants for airflow", "Remove plant debris"],
};

function lookupDiseaseInfo(diseaseName: string) {
  if (DISEASE_KB[diseaseName]) return DISEASE_KB[diseaseName];
  const lower = diseaseName.toLowerCase();
  for (const key of Object.keys(DISEASE_KB)) {
    if (key.toLowerCase() === lower) return DISEASE_KB[key];
  }
  return DEFAULT_DISEASE_INFO;
}

interface DetectRequestBody {
  image?: unknown;
}

export async function POST(request: NextRequest): Promise<NextResponse> {
  console.log("[PlantMedic API /api/detect] POST received → running ONNX model in-process.");

  let body: DetectRequestBody;
  try {
    body = (await request.json()) as DetectRequestBody;
  } catch {
    return NextResponse.json({ success: false, error: "Request body must be valid JSON." }, { status: 400 });
  }

  const { image } = body;
  if (typeof image !== "string" || image.length === 0 || !image.startsWith("data:image/")) {
    return NextResponse.json({ success: false, error: "Missing or invalid 'image' field (expected data URL)." }, { status: 400 });
  }

  try {
    // Convert data URL to Buffer
    const commaIdx = image.indexOf(",");
    const base64Data = image.slice(commaIdx + 1);
    const imageBuffer = Buffer.from(base64Data, "base64");

    // Run the ONNX model IN-PROCESS — in-process ONNX Runtime
    const cvData = await predictDisease(imageBuffer);

    if (!cvData.success) {
      return NextResponse.json({ success: false, error: cvData.error || "Diagnosis failed." }, { status: 500 });
    }

    // Enrich with disease knowledge base
    const diseaseName = cvData.disease?.name || "Unknown";
    const diseaseInfo = lookupDiseaseInfo(diseaseName);

    const result = {
      isPlant: true,
      plantName: cvData.plant?.name || "Unknown",
      scientificName: cvData.plant?.scientificName || "Unknown",
      plantFamily: cvData.plant?.family || "Unknown",
      diseaseName: diseaseName,
      diseaseType: cvData.disease?.type || "Unknown",
      pathogen: cvData.disease?.pathogen || "Unknown",
      confidence: cvData.plant?.confidence || 0,
      isHealthy: cvData.health?.isHealthy ?? false,
      severity: cvData.severity?.level || "none",
      affectedAreaPercent: cvData.severity?.affectedAreaPercent || 0,
      recoveryChance: cvData.severity?.recoveryChance || 0,
      expectedRecoveryDays: cvData.severity?.expectedRecoveryDays || 0,
      gradcamImage: cvData.gradcam || "",
      originalImage: cvData.originalImage || "",
      attentionZones: cvData.attentionZones || [],
      top5Predictions: cvData.top5Predictions || [],
      top3Alternatives: cvData.top3Alternatives || [],
      leafDetection: cvData.leafDetection || null,
      modelInfo: cvData.modelInfo || {},
      lowConfidence: cvData.lowConfidence || false,
      confidenceThreshold: cvData.confidenceThreshold || 85,
      // Legacy compatibility fields
      plantType: cvData.plant?.name || "Unknown",
      shortSummary: diseaseInfo.shortSummary,
      symptoms: diseaseInfo.symptoms,
      cause: diseaseInfo.cause,
      immediateActions: diseaseInfo.immediateActions,
      organicRemedies: diseaseInfo.organicRemedies,
      chemicalRemedies: diseaseInfo.chemicalRemedies,
      prevention: diseaseInfo.prevention,
      datasetNote: "Diagnosis by MobileNetV2 ONNX (PlantVillage 38-class, 14 plant species). In-process inference — no external service.",
    };

    console.log("[PlantMedic API /api/detect] ✅ Diagnosis complete:", {
      plant: result.plantName, disease: result.diseaseName, confidence: result.confidence, severity: result.severity, timing: cvData.timing,
    });

    return NextResponse.json({ success: true, result }, { status: 200 });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unknown error.";
    console.error("[PlantMedic API /api/detect] ❌ Error:", message);
    return NextResponse.json({ success: false, error: `AI diagnosis failed: ${message}` }, { status: 500 });
  }
}
