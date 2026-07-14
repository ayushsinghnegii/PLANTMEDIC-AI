// Shared client/server type for plant disease detection.
// Mirrors the Python CV service response (ConvNeXt + Grad-CAM pipeline).

export interface DetectionResult {
  // Plant identification
  isPlant: boolean;
  plantName: string;
  scientificName: string;
  plantFamily: string;

  // Disease classification
  diseaseName: string; // "Healthy" if no disease
  diseaseType: string; // Fungal, Bacterial, Viral, Oomycete, Pest, Unknown
  pathogen: string; // Scientific name of the pathogen
  confidence: number; // 0-100

  // Health status
  isHealthy: boolean;

  // Severity & prognosis
  severity: "none" | "low" | "moderate" | "high" | "critical";
  affectedAreaPercent: number; // 0-100
  recoveryChance: number; // 0-100
  expectedRecoveryDays: number;

  // Explainable AI
  gradcamImage: string; // base64 data URL of heatmap overlay (same dimensions as originalImage)
  originalImage: string; // base64 data URL of the original uploaded image (aligned reference)
  attentionZones: { x: number; y: number; intensity: number }[];

  // Model info
  modelInfo: {
    detectionModel: string;
    classificationModel: string;
    explainabilityModel: string;
    parameters: string;
    classes: number;
  };

  // Confidence threshold
  lowConfidence: boolean; // true if confidence < 85%
  confidenceThreshold: number; // the threshold value (85)

  // Top-5 predictions for transparency
  top5Predictions: {
    plant: string;
    disease: string;
    confidence: number;
  }[];

  // Top-3 alternatives (only populated when lowConfidence is true)
  top3Alternatives: {
    classIndex: number;
    label: string;
    confidence: number;
  }[];

  // Leaf detection
  leafDetection?: {
    x1: number;
    y1: number;
    x2: number;
    y2: number;
    method: string;
  } | null;

  // Legacy fields for backward compatibility with existing components
  plantType: string; // alias for plantName
  shortSummary: string;
  symptoms: string[];
  cause: string;
  immediateActions: string[];
  organicRemedies: string[];
  chemicalRemedies: string[];
  prevention: string[];
  datasetNote: string;
  notPlantReason?: string;
}
