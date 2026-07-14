import { NextRequest, NextResponse } from "next/server";
import { jsPDF } from "jspdf";
import type { DetectionResult } from "@/lib/types";

export const runtime = "nodejs";
export const maxDuration = 30;

const FOREST: [number, number, number] = [1, 71, 46];
const SAGE: [number, number, number] = [204, 213, 174];
const MOSS: [number, number, number] = [163, 177, 138];
const GRAY: [number, number, number] = [136, 136, 136];
const DARK: [number, number, number] = [51, 51, 51];
const SEVERITY_RGB: Record<string, [number, number, number]> = {
  none: [163, 177, 138], low: [163, 177, 138], moderate: [184, 116, 42], high: [154, 52, 18], critical: [122, 16, 16],
};
const SEVERITY_LABEL: Record<string, string> = {
  none: "Healthy", low: "Low", moderate: "Moderate", high: "High", critical: "Critical",
};

function generatePdf(result: DetectionResult, image: string | null): Buffer {
  const doc = new jsPDF({ unit: "mm", format: "a4" });
  const pageW = 210, margin = 14, contentW = pageW - margin * 2;
  let y = 0;
  const healthy = result.isPlant && (result.isHealthy || result.diseaseName === "Healthy");
  const setFill = (c: [number, number, number]) => doc.setFillColor(c[0], c[1], c[2]);
  const setText = (c: [number, number, number]) => doc.setTextColor(c[0], c[1], c[2]);

  setFill(FOREST); doc.circle(margin + 5, 15, 5, "F");
  doc.setFontSize(12); setText(SAGE); doc.setFont("helvetica", "bold"); doc.text("P", margin + 3.5, 16.5);
  setText(FOREST); doc.setFontSize(18); doc.text("PlantMedic", margin + 13, 16);
  doc.setFont("helvetica", "normal"); doc.setFontSize(7); setText(GRAY);
  doc.text("AI PLANT DISEASE DETECTION", margin + 13, 21);
  const dateStr = new Date().toLocaleString("en-IN", { dateStyle: "long", timeStyle: "short" });
  doc.setFontSize(7); doc.text(dateStr, pageW - margin, 16, { align: "right" });
  doc.setDrawColor(FOREST[0], FOREST[1], FOREST[2]); doc.setLineWidth(0.8);
  doc.line(margin, 25, pageW - margin, 25); y = 32;

  setText(GRAY); doc.setFontSize(7); doc.setFont("helvetica", "bold"); doc.text("DIAGNOSIS", margin, y); y += 7;
  setText(FOREST); doc.setFontSize(22); doc.text(result.diseaseName || "Unknown", margin, y); y += 9;
  setText(DARK); doc.setFontSize(10); doc.setFont("helvetica", "normal");
  const plantLine = result.plantName || result.plantType || "Unknown";
  doc.text(plantLine, margin, y);
  if (result.scientificName && result.scientificName !== "Unknown") {
    doc.setFont("helvetica", "italic");
    doc.text(`  ·  ${result.scientificName}`, margin + doc.getTextWidth(plantLine), y);
  }
  y += 6;

  const barW = 80;
  doc.setFillColor(220, 220, 220); doc.roundedRect(margin, y, barW, 3, 1.5, 1.5, "F");
  const confW = Math.max(3, (result.confidence / 100) * barW);
  const confColor = result.lowConfidence ? [184, 116, 42] : FOREST;
  doc.setFillColor(confColor[0], confColor[1], confColor[2]); doc.roundedRect(margin, y, confW, 3, 1.5, 1.5, "F");
  setText(DARK); doc.setFontSize(8);
  doc.text(`${result.confidence}% confidence${result.lowConfidence ? " (Low)" : ""}`, margin, y + 6); y += 12;

  const sevColor = SEVERITY_RGB[result.severity] || FOREST;
  doc.setFillColor(sevColor[0], sevColor[1], sevColor[2]); doc.roundedRect(margin, y, 40, 8, 4, 4, "F");
  doc.setTextColor(255, 255, 255); doc.setFontSize(8); doc.setFont("helvetica", "bold");
  doc.text(SEVERITY_LABEL[result.severity] || "Unknown", margin + 20, y + 5.5, { align: "center" });

  if (!healthy) {
    setText(GRAY); doc.setFontSize(7); doc.setFont("helvetica", "normal");
    const mx = 85;
    doc.text("AFFECTED", mx, y); doc.text("RECOVERY", mx + 40, y); doc.text("TIMELINE", mx + 80, y);
    setText(FOREST); doc.setFontSize(13); doc.setFont("helvetica", "bold");
    doc.text(`${result.affectedAreaPercent || 0}%`, mx, y + 6);
    doc.text(`${result.recoveryChance || 0}%`, mx + 40, y + 6);
    doc.text(`${result.expectedRecoveryDays || 0}d`, mx + 80, y + 6);
  }
  y += 14;

  if (image && result.gradcamImage) {
    try {
      const halfW = (contentW - 5) / 2;
      setText(GRAY); doc.setFontSize(7); doc.setFont("helvetica", "bold");
      doc.text("ORIGINAL", margin, y); doc.text("GRAD-CAM", margin + halfW + 5, y); y += 3;
      const imgData = image.split(",")[1]; const camData = result.gradcamImage.split(",")[1];
      doc.addImage(imgData, "PNG", margin, y, halfW, 50, undefined, "FAST");
      doc.addImage(camData, "PNG", margin + halfW + 5, y, halfW, 50, undefined, "FAST");
      y += 54;
    } catch {}
  }

  if (healthy) {
    setFill(MOSS); doc.roundedRect(margin, y, contentW, 14, 3, 3, "F");
    doc.setTextColor(255, 255, 255); doc.setFontSize(10); doc.setFont("helvetica", "bold");
    doc.text("No disease detected. Your plant looks healthy!", margin + 4, y + 6);
    doc.setFont("helvetica", "normal"); doc.setFontSize(8);
    doc.text("Keep up the good care. Follow the prevention tips below.", margin + 4, y + 10.5); y += 20;
  } else if (result.cause) {
    doc.setFillColor(245, 240, 224); doc.roundedRect(margin, y, contentW, 18, 3, 3, "F");
    setText(GRAY); doc.setFontSize(7); doc.setFont("helvetica", "bold"); doc.text("CAUSE", margin + 4, y + 5);
    setText(FOREST); doc.setFontSize(8); doc.setFont("helvetica", "normal");
    const causeLines = doc.splitTextToSize(result.cause, contentW - 8);
    doc.text(causeLines, margin + 4, y + 10);
    if (result.pathogen && result.pathogen !== "Unknown") {
      setText(GRAY); doc.setFontSize(7); doc.text(`Pathogen: ${result.pathogen}`, margin + 4, y + 15);
    }
    y += 24;
  }

  const addSection = (title: string, items: string[], numbered = false) => {
    if (!items || items.length === 0) return;
    if (y > 260) { doc.addPage(); y = 20; }
    setText(GRAY); doc.setFontSize(7); doc.setFont("helvetica", "bold"); doc.text(title.toUpperCase(), margin, y); y += 5;
    doc.setFont("helvetica", "normal"); doc.setFontSize(8.5); setText(DARK);
    items.forEach((it, i) => {
      if (y > 275) { doc.addPage(); y = 20; }
      const prefix = numbered ? `${String(i + 1).padStart(2, "0")}` : "•";
      setText(FOREST); doc.setFont("helvetica", "bold"); doc.text(prefix, margin, y);
      setText(DARK); doc.setFont("helvetica", "normal");
      const lines = doc.splitTextToSize(it, contentW - 8); doc.text(lines, margin + 6, y);
      y += lines.length * 4 + 2;
    }); y += 4;
  };

  if (!healthy && result.symptoms?.length) addSection("Visible Symptoms", result.symptoms);
  if (!healthy && result.immediateActions?.length) addSection("Immediate Actions", result.immediateActions, true);
  if (result.organicRemedies?.length) addSection("Organic & Biological Options", result.organicRemedies);
  if (!healthy && result.chemicalRemedies?.length) addSection("Chemical Options (use with care)", result.chemicalRemedies);
  if (result.prevention?.length) addSection("Prevention", result.prevention);

  if (y > 270) { doc.addPage(); y = 20; }
  y = Math.max(y + 5, 275);
  doc.setDrawColor(220, 220, 220); doc.setLineWidth(0.3); doc.line(margin, y, pageW - margin, y); y += 4;
  setText([180, 180, 180]); doc.setFontSize(6.5); doc.setFont("helvetica", "normal");
  const footerText = result.datasetNote || "Diagnosis by PlantMedic AI.";
  doc.text(doc.splitTextToSize(footerText, contentW), margin, y); y += 5;
  setText([190, 190, 190]);
  doc.text(doc.splitTextToSize("This report is generated by PlantMedic's AI vision model and is intended for general guidance only.", contentW), margin, y);

  return Buffer.from(doc.output("arraybuffer"));
}

export async function POST(request: NextRequest) {
  let body: { result?: DetectionResult; image?: string | null };
  try { body = await request.json(); }
  catch { return NextResponse.json({ success: false, error: "Invalid JSON body." }, { status: 400 }); }

  const result = body.result;
  if (!result || typeof result.isPlant !== "boolean") {
    return NextResponse.json({ success: false, error: "Missing or invalid 'result'." }, { status: 400 });
  }
  const image = typeof body.image === "string" && body.image.startsWith("data:image/") ? body.image : null;

  try {
    const pdfBuffer = generatePdf(result, image);
    const safeName = (result.isPlant ? result.diseaseName : "report")
      .toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 40);
    return new NextResponse(pdfBuffer, {
      status: 200,
      headers: {
        "Content-Type": "application/pdf",
        "Content-Length": String(pdfBuffer.length),
        "Content-Disposition": `attachment; filename="plantmedic-${safeName || "report"}.pdf"`,
        "Cache-Control": "no-cache",
      },
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unknown error.";
    console.error("[Report] PDF generation failed:", message);
    return NextResponse.json({ success: false, error: `Could not build the report: ${message}` }, { status: 500 });
  }
}
