/**
 * PlantMedic AI — Vercel-compatible Inference Engine
 * ===================================================
 * Uses onnxruntime-web (WASM backend) — pure JavaScript, no native binaries.
 * Works on Vercel serverless functions AND localhost.
 */

import * as ort from "onnxruntime-web";
import sharp from "sharp";
import path from "path";
import fs from "fs";

// ── Configuration ───────────────────────────────────────────────────────
const CONFIDENCE_THRESHOLD = 85;
const MODELS_DIR = path.join(process.cwd(), "public", "models");
const MODEL_PATH = path.join(MODELS_DIR, "plant_disease_model.onnx");
const LABELS_PATH = path.join(MODELS_DIR, "labels.json");
const WEIGHTS_PATH = path.join(MODELS_DIR, "classifier_weights.json");
const ORT_WASM_DIR = path.join(process.cwd(), "public", "ort-wasm");

// ── Plant knowledge base ────────────────────────────────────────────────
const PLANT_DB: Record<string, { scientific: string; family: string }> = {
  Apple: { scientific: "Malus domestica", family: "Rosaceae" },
  Blueberry: { scientific: "Vaccinium corymbosum", family: "Ericaceae" },
  Cherry: { scientific: "Prunus cerasus", family: "Rosaceae" },
  Corn: { scientific: "Zea mays", family: "Poaceae" },
  Grape: { scientific: "Vitis vinifera", family: "Vitaceae" },
  Orange: { scientific: "Citrus sinensis", family: "Rutaceae" },
  Peach: { scientific: "Prunus persica", family: "Rosaceae" },
  Pepper: { scientific: "Capsicum annuum", family: "Solanaceae" },
  Potato: { scientific: "Solanum tuberosum", family: "Solanaceae" },
  Raspberry: { scientific: "Rubus idaeus", family: "Rosaceae" },
  Soybean: { scientific: "Glycine max", family: "Fabaceae" },
  Squash: { scientific: "Cucurbita pepo", family: "Cucurbitaceae" },
  Strawberry: { scientific: "Fragaria ananassa", family: "Rosaceae" },
  Tomato: { scientific: "Solanum lycopersicum", family: "Solanaceae" },
};

const DISEASE_INFO: Record<string, { pathogen: string; type: string }> = {
  "Apple scab": { pathogen: "Venturia inaequalis", type: "Fungal" },
  "Black rot": { pathogen: "Botryosphaeria obtusa", type: "Fungal" },
  "Cedar apple rust": { pathogen: "Gymnosporangium juniperi-virginianae", type: "Fungal" },
  "Powdery mildew": { pathogen: "Podosphaera spp.", type: "Fungal" },
  "Cercospora leaf spot Gray leaf spot": { pathogen: "Cercospora zeae-maydis", type: "Fungal" },
  "Common rust": { pathogen: "Puccinia sorghi", type: "Fungal" },
  "Northern Leaf Blight": { pathogen: "Exserohilum turcicum", type: "Fungal" },
  "Esca (Black Measles)": { pathogen: "Phaeomoniella chlamydospora", type: "Fungal" },
  "Leaf blight (Isariopsis Leaf Spot)": { pathogen: "Pseudocercospora vitis", type: "Fungal" },
  "Haunglongbing (Citrus greening)": { pathogen: "Candidatus Liberibacter", type: "Bacterial" },
  "Bacterial spot": { pathogen: "Xanthomonas spp.", type: "Bacterial" },
  "Early blight": { pathogen: "Alternaria solani", type: "Fungal" },
  "Late blight": { pathogen: "Phytophthora infestans", type: "Oomycete" },
  "Leaf Mold": { pathogen: "Passalora fulva", type: "Fungal" },
  "Septoria leaf spot": { pathogen: "Septoria lycopersici", type: "Fungal" },
  "Spider mites Two-spotted spider mite": { pathogen: "Tetranychus urticae", type: "Pest" },
  "Target Spot": { pathogen: "Corynespora cassiicola", type: "Fungal" },
  "Tomato Yellow Leaf Curl Virus": { pathogen: "TYLCV", type: "Viral" },
  "Tomato mosaic virus": { pathogen: "ToMV", type: "Viral" },
  "Leaf scorch": { pathogen: "Diplocarpon earlianum", type: "Fungal" },
};

// ── Model singletons ────────────────────────────────────────────────────
let _session: ort.InferenceSession | null = null;
let _labels: string[] | null = null;
let _weights: Float32Array | null = null;
let _weightShape: [number, number] = [0, 0];

async function getModel() {
  if (_session && _labels && _weights) {
    return { session: _session, labels: _labels, weights: _weights, weightShape: _weightShape };
  }

  console.log("[ONNX] Loading model + labels + weights...");

  // Configure WASM backend — point to files in /public/ort-wasm/
  ort.env.wasm.numThreads = 1;
  ort.env.wasm.simd = true;
  ort.env.wasm.wasmPaths = ORT_WASM_DIR + "/";

  // Read model from filesystem
  const modelBuffer = fs.readFileSync(MODEL_PATH);
  _labels = JSON.parse(fs.readFileSync(LABELS_PATH, "utf-8"));
  const wData = JSON.parse(fs.readFileSync(WEIGHTS_PATH, "utf-8"));
  _weights = new Float32Array(wData.weight.flat());
  _weightShape = wData.shape as [number, number];

  // Create session with WASM backend
  _session = await ort.InferenceSession.create(modelBuffer, {
    executionProviders: ["wasm"],
    graphOptimizationLevel: "all",
  });

  console.log(`[ONNX] ✅ Model loaded: ${_labels.length} classes, outputs: ${_session.outputNames.join(", ")}`);
  return { session: _session, labels: _labels, weights: _weights!, weightShape: _weightShape };
}

// ── Image preprocessing ────────────────────────────────────────────────
async function preprocessImage(buffer: Buffer): Promise<Float32Array> {
  const { data } = await sharp(buffer)
    .resize(224, 224, { fit: "fill", kernel: "linear" })
    .removeAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });

  const mean = [0.485, 0.456, 0.406];
  const std = [0.229, 0.224, 0.225];
  const tensor = new Float32Array(3 * 224 * 224);
  for (let c = 0; c < 3; c++) {
    for (let i = 0; i < 224 * 224; i++) {
      tensor[c * 224 * 224 + i] = (data[i * 3 + c] / 255.0 - mean[c]) / std[c];
    }
  }
  return tensor;
}

function softmax(logits: Float32Array): number[] {
  const maxVal = Math.max(...logits);
  const expVals = Array.from(logits).map((v) => Math.exp(v - maxVal));
  const sumExp = expVals.reduce((a, b) => a + b, 0);
  return expVals.map((v) => v / sumExp);
}

function parseLabel(label: string): { plantName: string; diseaseName: string; isHealthy: boolean } {
  if (label.includes("___")) {
    const [plantRaw, diseaseRaw] = label.split("___");
    const isHealthy = diseaseRaw.toLowerCase() === "healthy";
    const diseaseName = isHealthy ? "Healthy" : diseaseRaw.replace(/_/g, " ").trim();
    let plantName = plantRaw.split("(")[0].replace(/_/g, " ").trim();
    if (plantRaw.startsWith("Pepper")) plantName = "Bell Pepper";
    if (plantRaw.includes("(")) {
      const paren = plantRaw.substring(plantRaw.indexOf("("));
      plantName = `${plantName} ${paren.replace(/_/g, " ").replace(/[()]/g, "").trim()}`;
    }
    return { plantName, diseaseName, isHealthy };
  }
  const lower = label.toLowerCase();
  if (lower.startsWith("healthy")) {
    return { plantName: label.slice(7).trim().replace(/plant$/i, "").trim(), diseaseName: "Healthy", isHealthy: true };
  }
  if (label.includes(" with ")) {
    const [plant, disease] = label.split(" with ", 2);
    return { plantName: plant.trim(), diseaseName: disease.trim(), isHealthy: false };
  }
  for (const pkey of Object.keys(PLANT_DB)) {
    if (lower.includes(pkey.toLowerCase())) return { plantName: pkey, diseaseName: label.replace(pkey, "").trim(), isHealthy: false };
  }
  return { plantName: "Unknown", diseaseName: label, isHealthy: false };
}

function lookupPlant(rawLabel: string, plantName: string) {
  const plantKey = rawLabel.split("___")[0];
  const firstWord = plantKey.split("_")[0].split("(")[0].trim();
  return PLANT_DB[plantName] || PLANT_DB[firstWord] || PLANT_DB[plantKey] || {};
}

async function checkImageQuality(buffer: Buffer): Promise<{ passed: boolean; issues: string[] }> {
  const { data, info } = await sharp(buffer)
    .resize(256, 256, { fit: "inside", kernel: "linear" })
    .removeAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });

  const issues: string[] = [];
  if (info.width < 100 || info.height < 100) issues.push("Resolution too low.");
  let sumBrightness = 0;
  for (let i = 0; i < data.length; i += 3) sumBrightness += (data[i] + data[i + 1] + data[i + 2]) / 3;
  const brightness = sumBrightness / (data.length / 3);
  if (brightness < 30) issues.push("Image is too dark.");
  if (brightness > 240) issues.push("Image is overexposed.");
  let greenPixels = 0;
  for (let i = 0; i < data.length; i += 3) {
    if (data[i + 1] > data[i] + 10 && data[i + 1] > data[i + 2] + 10 && data[i + 1] > 50) greenPixels++;
  }
  if (greenPixels / (info.width * info.height) < 0.01) issues.push("No plant leaf detected.");
  return { passed: issues.length === 0, issues };
}

async function generateMedicalCAM(
  featureMap: Float32Array, classifierWeights: Float32Array, weightShape: [number, number],
  predictedClass: number, originalBuffer: Buffer, isHealthy: boolean,
): Promise<{ gradcamImage: string; originalImage: string; diseaseMask: string; affectedArea: number; bbox: any }> {
  const channels = 768, fmH = 14, fmW = 14;
  const [, numFeatures] = weightShape;
  const camRaw = new Float32Array(fmH * fmW);
  for (let y = 0; y < fmH; y++) for (let x = 0; x < fmW; x++) {
    let sum = 0;
    for (let c = 0; c < channels; c++) sum += classifierWeights[predictedClass * numFeatures + c] * featureMap[c * fmH * fmW + y * fmW + x];
    camRaw[y * fmW + x] = Math.max(0, sum);
  }
  let camMax = 0;
  for (let i = 0; i < camRaw.length; i++) if (camRaw[i] > camMax) camMax = camRaw[i];
  if (camMax > 0) for (let i = 0; i < camRaw.length; i++) camRaw[i] /= camMax;

  const origMeta = await sharp(originalBuffer).metadata();
  const origW = origMeta.width || 224, origH = origMeta.height || 224;
  const originalPng = await sharp(originalBuffer).flatten({ background: { r: 255, g: 255, b: 255 } }).png().toBuffer();
  const originalImage = `data:image/png;base64,${originalPng.toString("base64")}`;
  if (isHealthy) return { gradcamImage: originalImage, originalImage, diseaseMask: "", affectedArea: 0, bbox: null };

  const camFull = new Float32Array(origW * origH);
  for (let y = 0; y < origH; y++) {
    const fy = (y / origH) * fmH, y0 = Math.floor(fy), y1 = Math.min(fmH - 1, y0 + 1), dy = fy - y0;
    for (let x = 0; x < origW; x++) {
      const fx = (x / origW) * fmW, x0 = Math.floor(fx), x1 = Math.min(fmW - 1, x0 + 1), dx = fx - x0;
      camFull[y * origW + x] = camRaw[y0 * fmW + x0] * (1-dx)*(1-dy) + camRaw[y0 * fmW + x1]*dx*(1-dy) + camRaw[y1 * fmW + x0]*(1-dx)*dy + camRaw[y1 * fmW + x1]*dx*dy;
    }
  }
  const THRESHOLD = 0.45;
  const binaryMask = new Uint8Array(origW * origH);
  for (let i = 0; i < camFull.length; i++) binaryMask[i] = camFull[i] > THRESHOLD ? 1 : 0;

  const minSize = Math.floor(origW * origH * 0.005);
  const visited = new Uint8Array(origW * origH), labels = new Int32Array(origW * origH);
  let curLabel = 0; const sizes = new Map<number, number>();
  for (let y = 0; y < origH; y++) for (let x = 0; x < origW; x++) {
    const idx = y * origW + x;
    if (binaryMask[idx] === 1 && visited[idx] === 0) {
      curLabel++; let sz = 0; const q = [idx]; visited[idx] = 1; labels[idx] = curLabel;
      while (q.length) { const c = q.shift()!; sz++; const cx = c%origW, cy = Math.floor(c/origW);
        for (const [dx,dy] of [[1,0],[-1,0],[0,1],[0,-1]]) { const nx=cx+dx, ny=cy+dy;
          if (nx>=0&&nx<origW&&ny>=0&&ny<origH) { const ni=ny*origW+nx; if (binaryMask[ni]===1&&visited[ni]===0){visited[ni]=1;labels[ni]=curLabel;q.push(ni);} } } }
      sizes.set(curLabel, sz);
    }
  }
  const cleaned = new Uint8Array(origW * origH);
  for (let i = 0; i < labels.length; i++) if (labels[i] > 0 && (sizes.get(labels[i])||0) >= minSize) cleaned[i] = 1;

  let minX=origW,minY=origH,maxX=0,maxY=0,affected=0;
  for (let y=0;y<origH;y++) for (let x=0;x<origW;x++) if (cleaned[y*origW+x]===1){if(x<minX)minX=x;if(x>maxX)maxX=x;if(y<minY)minY=y;if(y>maxY)maxY=y;affected++;}
  const bbox = affected > 0 ? {x:minX,y:minY,w:maxX-minX,h:maxY-minY} : null;
  const affectedArea = (affected/(origW*origH))*100;

  const origData = await sharp(originalPng).raw().toBuffer({resolveWithObject:true});
  const overlay = Buffer.from(origData.data);
  const A=0.35,R=[220,38,38],B=[255,0,0];
  for (let y=0;y<origH;y++) for (let x=0;x<origW;x++){
    const idx=y*origW+x,pi=idx*3;
    if(cleaned[idx]===1){overlay[pi]=Math.round(origData.data[pi]*(1-A)+R[0]*A);overlay[pi+1]=Math.round(origData.data[pi+1]*(1-A)+R[1]*A);overlay[pi+2]=Math.round(origData.data[pi+2]*(1-A)+R[2]*A);}
    let border=false;
    if(cleaned[idx]===1){for(const[dx,dy]of[[1,0],[-1,0],[0,1],[0,-1]]){const nx=x+dx,ny=y+dy;if(nx<0||nx>=origW||ny<0||ny>=origH||cleaned[ny*origW+nx]===0){border=true;break;}}}
    if(border){overlay[pi]=B[0];overlay[pi+1]=B[1];overlay[pi+2]=B[2];}
  }
  const overlayPng = await sharp(overlay,{raw:{width:origW,height:origH,channels:3}}).png().toBuffer();
  const gradcamImage = `data:image/png;base64,${overlayPng.toString("base64")}`;
  const maskBuf = Buffer.alloc(origW*origH*3);
  for (let i=0;i<cleaned.length;i++){const v=cleaned[i]===1?255:0;maskBuf[i*3]=v;maskBuf[i*3+1]=v;maskBuf[i*3+2]=v;}
  const maskPng = await sharp(maskBuf,{raw:{width:origW,height:origH,channels:3}}).png().toBuffer();
  return {gradcamImage,originalImage,diseaseMask:`data:image/png;base64,${maskPng.toString("base64")}`,affectedArea:Math.round(affectedArea*10)/10,bbox};
}

function calcSeverity(a:number,d:string):string{if(d==="Healthy")return"none";if(a<5)return"low";if(a<15)return"moderate";if(a<30)return"high";return"critical";}
function calcRecovery(s:string,t:string):number{const b:Record<string,number>={none:100,low:92,moderate:78,high:55,critical:35};let c=b[s]??50;if(t==="Viral")c=Math.floor(c*0.6);else if(t==="Bacterial")c=Math.floor(c*0.85);return Math.max(10,c);}
function calcDays(s:string):number{return{none:0,low:7,moderate:14,high:21,critical:30}[s]??14;}

export async function predictDisease(imageBuffer: Buffer): Promise<any> {
  const t0 = Date.now();
  const quality = await checkImageQuality(imageBuffer);
  if (!quality.passed) return { success: false, error: quality.issues[0] || "Image quality too low." };
  const inputTensor = await preprocessImage(imageBuffer);
  const { session, labels, weights, weightShape } = await getModel();
  const tensor = new ort.Tensor("float32", inputTensor, [1, 3, 224, 224]);
  const results = await session.run({ [session.inputNames[0]]: tensor });
  const logits = results[session.outputNames[0]].data as Float32Array;
  const featureMap = results[session.outputNames[1]].data as Float32Array;
  const probs = softmax(logits);
  const top5 = probs.map((p,i)=>({label:labels[i],confidence:p,classIndex:i})).sort((a,b)=>b.confidence-a.confidence).slice(0,5);
  const rawLabel = top5[0].label, confidence = top5[0].confidence, predictedClass = top5[0].classIndex;
  const { plantName, diseaseName, isHealthy } = parseLabel(rawLabel);
  const plantInfo = lookupPlant(rawLabel, plantName);
  const diseaseInfo = DISEASE_INFO[diseaseName] || {};
  const confidencePercent = Math.round(confidence * 1000) / 10;
  const lowConfidence = confidencePercent < CONFIDENCE_THRESHOLD;
  const top3Alternatives = lowConfidence ? top5.slice(0,3).map(p=>({classIndex:p.classIndex,label:p.label,confidence:Math.round(p.confidence*1000)/10})) : [];
  const camResult = await generateMedicalCAM(featureMap, weights, weightShape, predictedClass, imageBuffer, isHealthy);
  const severity = calcSeverity(camResult.affectedArea, diseaseName);
  return {
    success: true,
    plant: { name: plantName, scientificName: plantInfo.scientific || "Unknown", family: plantInfo.family || "Unknown", confidence: confidencePercent },
    health: { isHealthy, healthScore: isHealthy ? 100 : Math.max(0, 100 - Math.floor(camResult.affectedArea * 1.5)) },
    disease: { name: diseaseName, type: diseaseInfo.type || "Unknown", pathogen: diseaseInfo.pathogen || "Unknown", confidence: confidencePercent },
    severity: { level: severity, affectedAreaPercent: camResult.affectedArea, recoveryChance: calcRecovery(severity, diseaseInfo.type || ""), expectedRecoveryDays: calcDays(severity) },
    gradcam: camResult.gradcamImage, originalImage: camResult.originalImage, diseaseMask: camResult.diseaseMask, bbox: camResult.bbox, attentionZones: [],
    lowConfidence, confidenceThreshold: CONFIDENCE_THRESHOLD,
    top5Predictions: top5.map(p=>({label:p.label,confidence:Math.round(p.confidence*1000)/10})), top3Alternatives, leafDetection: null,
    modelInfo: { detectionModel: "Green-channel segmentation", classificationModel: "ViT ONNX (onnxruntime-web WASM) — PlantVillage 38-class", explainabilityModel: "Medical-grade CAM (45% threshold, connected components)", parameters: "86M", classes: 38 },
    timing: { total: Math.round((Date.now() - t0) / 10) / 100 },
  };
}
