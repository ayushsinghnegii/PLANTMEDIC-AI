"use client";

import { useCallback, useRef, useState } from "react";
import {
  UploadCloud,
  Camera,
  ImageIcon,
  Loader2,
  RefreshCw,
  ScanLine,
  Leaf,
  AlertTriangle,
  ShieldCheck,
  FlaskConical,
  Sprout,
  Ban,
  CheckCircle2,
  Activity,
  Download,
  MessageCircle,
} from "lucide-react";
import type { DetectionResult } from "@/lib/types";
import { useToast } from "@/hooks/use-toast";
import { useDiagnosis } from "./diagnosis-context";
import { GuidedCapture } from "./guided-capture";
import { AIScanModal } from "./ai-scan-modal";

type Status = "idle" | "preview" | "analyzing" | "done" | "error";

const SEVERITY_STYLE: Record<
  DetectionResult["severity"],
  { label: string; cls: string; dot: string }
> = {
  none: {
    label: "Healthy",
    cls: "bg-moss/25 text-forest border-moss/40",
    dot: "bg-moss",
  },
  low: {
    label: "Low severity",
    cls: "bg-sage/60 text-forest border-moss/40",
    dot: "bg-moss",
  },
  moderate: {
    label: "Moderate severity",
    cls: "bg-olive text-forest border-moss/50",
    dot: "bg-[#b08930]",
  },
  high: {
    label: "High severity",
    cls: "bg-[#e8c39b] text-[#5a3a0f] border-[#b8742a]/40",
    dot: "bg-[#b8742a]",
  },
  critical: {
    label: "Critical severity",
    cls: "bg-[#e6b8b8] text-[#5a1212] border-[#9a3412]/40",
    dot: "bg-[#9a3412]",
  },
};

export function Detector() {
  const { toast } = useToast();
  const [status, setStatus] = useState<Status>("idle");
  const [image, setImage] = useState<string | null>(null);
  const [result, setResult] = useState<DetectionResult | null>(null);
  const [errorMsg, setErrorMsg] = useState<string>("");
  const [dragOver, setDragOver] = useState(false);
  const [downloading, setDownloading] = useState(false);
  const [guidedOpen, setGuidedOpen] = useState(false);
  const [scanOpen, setScanOpen] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const pendingResultRef = useRef<{ result: DetectionResult; image: string } | null>(null);
  const detectionPromiseRef = useRef<Promise<DetectionResult> | null>(null);
  const { setDiagnosis, clear, requestOpenChat } = useDiagnosis();

  const handleFile = useCallback(
    (file: File | undefined) => {
      if (!file) {
        console.warn("[PlantMedic] handleFile: no file provided");
        return;
      }
      console.log("[PlantMedic] Image Selected:", {
        name: file.name,
        type: file.type,
        size: file.size,
      });
      if (!file.type.startsWith("image/")) {
        console.error("[PlantMedic] ❌ Invalid image type:", file.type);
        toast({
          title: "Not an image",
          description: "Please upload a JPEG, PNG or WebP photo of a leaf.",
          variant: "destructive",
        });
        return;
      }
      if (file.size > 12 * 1024 * 1024) {
        console.error("[PlantMedic] ❌ Image too large:", file.size);
        toast({
          title: "Image too large",
          description: "Please keep the photo under 12 MB.",
          variant: "destructive",
        });
        return;
      }
      const reader = new FileReader();
      reader.onload = () => {
        const dataUrl = reader.result as string;
        console.log("[PlantMedic] Image Uploaded (preview generated):", {
          dataUrlLength: dataUrl.length,
          prefix: dataUrl.slice(0, 40),
        });
        setImage(dataUrl);
        setResult(null);
        setErrorMsg("");
        setStatus("preview");
      };
      reader.onerror = () => {
        console.error("[PlantMedic] ❌ FileReader error:", reader.error);
        toast({
          title: "Could not read file",
          description: "Try a different image.",
          variant: "destructive",
        });
      };
      reader.readAsDataURL(file);
    },
    [toast]
  );

  /** Accept a captured photo (JPEG data URL) from the guided capture overlay. */
  const handleCapturedImage = useCallback(
    (dataUrl: string) => {
      if (!dataUrl || !dataUrl.startsWith("data:image/")) return;
      setImage(dataUrl);
      setResult(null);
      setErrorMsg("");
      setStatus("preview");
      toast({
        title: "Photo captured",
        description: "Looking good. Press Analyze leaf to diagnose.",
      });
    },
    [toast]
  );

  const onDrop = useCallback(
    (e: React.DragEvent) => {
      e.preventDefault();
      setDragOver(false);
      handleFile(e.dataTransfer.files?.[0]);
    },
    [handleFile]
  );

  const analyze = useCallback(async () => {
    if (!image) {
      console.warn("[PlantMedic] analyze() called with no image — aborting.");
      return;
    }
    console.log("[PlantMedic] API Request Started -> POST /api/detect");
    setStatus("analyzing");
    setErrorMsg("");
    setResult(null);
    setScanOpen(true);
    pendingResultRef.current = null;

    // Start the real detection request. The Python CV service (YOLOv11 +
    // ConvNeXt + Grad-CAM) runs on port 3003 and typically completes in 1-3s.
    // The Next.js /api/detect route proxies to it. No polling needed — the
    // inference is fast enough to fit within a single request.
    const promise = (async (): Promise<DetectionResult> => {
      let res: Response;
      try {
        console.log("[PlantMedic] POST /api/detect — sending image to Python CV service", {
          imageBytes: Math.round((image.length * 3) / 4),
        });
        res = await fetch("/api/detect", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ image }),
        });
        console.log("[PlantMedic] Backend Response Received:", {
          status: res.status,
          ok: res.ok,
          contentType: res.headers.get("content-type"),
        });
      } catch (networkErr) {
        console.error("[PlantMedic] ❌ Network error reaching /api/detect:", networkErr);
        throw new Error(
          "Network error — couldn't reach the AI diagnosis service. Check your connection and try again."
        );
      }

      const contentType = res.headers.get("content-type") || "";
      const bodyText = await res.text().catch(() => "");

      if (!contentType.includes("application/json") || bodyText.trimStart().startsWith("<")) {
        console.error("[PlantMedic] ❌ Non-JSON response. Status:", res.status, "body:", bodyText.slice(0, 200));
        if (res.status === 502 || res.status === 504 || res.status === 503) {
          throw new Error("The AI vision service is starting up. Please try again in a moment.");
        }
        throw new Error(`Diagnosis service error (status ${res.status}). Please retry.`);
      }

      let data: { success?: boolean; result?: DetectionResult; error?: string };
      try {
        data = JSON.parse(bodyText);
      } catch {
        throw new Error("Diagnosis service returned malformed data. Please retry.");
      }

      if (!res.ok || !data.success) {
        throw new Error(data.error || `The diagnosis failed (status ${res.status}). Please retry.`);
      }

      const r = data.result as DetectionResult;
      console.log("[PlantMedic] Prediction Generated:", {
        plantName: r.plantName,
        scientificName: r.scientificName,
        diseaseName: r.diseaseName,
        confidence: r.confidence,
        severity: r.severity,
        isHealthy: r.isHealthy,
        affectedArea: r.affectedAreaPercent,
        hasGradcam: !!r.gradcamImage,
      });
      pendingResultRef.current = { result: r, image };
      console.log("[PlantMedic] Pending result stored; awaiting scan animation to reveal.");
      return r;
    })();
    detectionPromiseRef.current = promise;

    promise.catch((err) => {
      const msg =
        err instanceof Error ? err.message : "Something went wrong.";
      console.error("[PlantMedic] ❌ Detection promise rejected:", msg);
      setErrorMsg(msg);
      pendingResultRef.current = null;
    });
  }, [image, toast, setDiagnosis]);

  /** Called by AIScanModal when its animation completes. */
  const handleScanComplete = useCallback(() => {
    console.log("[PlantMedic] handleScanComplete FIRED (scan animation ended).");
    setScanOpen(false);
    const pending = pendingResultRef.current;
    const promise = detectionPromiseRef.current;
    console.log("[PlantMedic] handleScanComplete state:", {
      hasPending: !!pending,
      hasPromise: !!promise,
      errorMsg,
    });
    if (pending) {
      const { result: r, image: img } = pending;
      console.log("[PlantMedic] Revealing ready diagnosis from pending ref:", r.diseaseName);
      setResult(r);
      setStatus("done");
      setDiagnosis(r, img);
      pendingResultRef.current = null;
      detectionPromiseRef.current = null;
      toast({
        title: r.isPlant
          ? r.isHealthy || r.diseaseName === "Healthy"
            ? "All clear — plant looks healthy"
            : `Diagnosis: ${r.diseaseName}`
          : "Hmm, that doesn't look like a plant",
        description: r.isPlant
          ? `${r.plantName} (${r.scientificName}) · ${r.confidence}% confidence`
          : r.notPlantReason,
      });
      console.log("[PlantMedic] UI Updated -> status=done, diagnosis broadcast to context.");
    } else if (errorMsg) {
      // Error already captured during the scan animation.
      console.log("[PlantMedic] Revealing pre-captured error:", errorMsg);
      setStatus("error");
    } else if (promise) {
      // Detection still running — wait for it to resolve, then surface result.
      console.log("[PlantMedic] Detection still running. Holding on 'analyzing' until promise settles.");
      setStatus("analyzing");
      promise
        .then((r) => {
          console.log("[PlantMedic] Late prediction resolved:", r.diseaseName);
          setResult(r);
          setStatus("done");
          setDiagnosis(r, image);
          pendingResultRef.current = null;
          detectionPromiseRef.current = null;
          toast({
            title: r.isPlant
              ? r.isHealthy || r.diseaseName === "Healthy"
                ? "All clear — plant looks healthy"
                : `Diagnosis: ${r.diseaseName}`
              : "Hmm, that doesn't look like a plant",
            description: r.isPlant
              ? `${r.plantName} (${r.scientificName}) · ${r.confidence}% confidence`
              : r.notPlantReason,
          });
          console.log("[PlantMedic] UI Updated -> status=done (late path).");
        })
        .catch((err) => {
          const msg =
            err instanceof Error ? err.message : "Something went wrong.";
          console.error("[PlantMedic] ❌ Late prediction rejected:", msg);
          setErrorMsg(msg);
          setStatus("error");
        });
    } else {
      console.error("[PlantMedic] ❌ handleScanComplete: no pending result, no promise, no error — diagnosis pipeline lost.");
      setStatus("error");
      setErrorMsg("Diagnosis could not complete. Please try again.");
    }
  }, [errorMsg, image, setDiagnosis, toast]);

  const reset = useCallback(() => {
    console.log("[PlantMedic] reset() — clearing all diagnosis state.");
    setStatus("idle");
    setImage(null);
    setResult(null);
    setErrorMsg("");
    pendingResultRef.current = null;
    detectionPromiseRef.current = null;
    clear();
    if (inputRef.current) inputRef.current.value = "";
  }, [clear]);

  const downloadReport = useCallback(async () => {
    if (!result || !image) return;
    setDownloading(true);
    try {
      const res = await fetch("/api/report", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ result, image }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error || "Could not build the report.");
      }
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      const cd = res.headers.get("content-disposition") || "";
      const m = cd.match(/filename="([^"]+)"/);
      a.download = m ? m[1] : "plantmedic-report.pdf";
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      toast({
        title: "Report ready",
        description: "Your PDF diagnosis report has been downloaded.",
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Download failed.";
      toast({ title: "Report failed", description: msg, variant: "destructive" });
    } finally {
      setDownloading(false);
    }
  }, [result, image, toast]);

  return (
    <section
      id="detect"
      className="relative -mt-[3rem] rounded-t-[5rem] bg-sage px-5 pb-24 pt-16 sm:px-8 sm:pt-24"
    >
      <div className="mx-auto max-w-7xl">
        {/* Heading */}
        <div className="flex flex-col items-start justify-between gap-6 sm:flex-row sm:items-end">
          <div>
            <span className="pm-reveal label-eyebrow block text-forest/60">
              The Lab — Live diagnosis
            </span>
            <h2
              className="pm-reveal font-display mt-3 text-forest"
              style={{
                fontSize: "clamp(2.5rem, 13vw, 13rem)",
                lineHeight: 0.8,
                letterSpacing: "-0.05em",
              }}
            >
              Diagnose.
            </h2>
          </div>
          <p className="pm-reveal max-w-sm text-pretty text-sm text-forest/70 sm:text-right sm:text-base">
            One photo is all it takes. The model will tell you what's wrong and
            exactly how to fix it.
          </p>
        </div>

        {/* Lab panel */}
        <div className="pm-reveal mt-12 grid grid-cols-1 gap-6 lg:grid-cols-2">
          {/* LEFT — capture / preview */}
          <div className="flex flex-col gap-4">
            <div
              onDragOver={(e) => {
                e.preventDefault();
                setDragOver(true);
              }}
              onDragLeave={() => setDragOver(false)}
              onDrop={onDrop}
              className={`relative flex min-h-[26rem] flex-col items-center justify-center overflow-hidden rounded-[2.5rem] border-2 border-dashed p-6 text-center transition-colors ${
                dragOver
                  ? "border-forest bg-forest/5"
                  : "border-forest/30 bg-cream/70"
              }`}
            >
              {!image ? (
                <div className="flex flex-col items-center gap-4">
                  <div className="relative">
                    <div className="pm-pulse-ring flex h-20 w-20 items-center justify-center rounded-full bg-forest text-cream">
                      <UploadCloud className="h-8 w-8" strokeWidth={2} />
                    </div>
                  </div>
                  <div>
                    <p className="font-display text-2xl text-forest">
                      Drop a leaf here
                    </p>
                    <p className="mt-1 text-xs uppercase tracking-[0.2em] text-forest/55">
                      or choose a method
                    </p>
                  </div>
                  <div className="mt-2 flex flex-wrap items-center justify-center gap-3">
                    <button
                      type="button"
                      onClick={() => inputRef.current?.click()}
                      className="inline-flex items-center gap-2 rounded-full bg-forest px-5 py-3 text-[10px] font-bold uppercase tracking-[0.2em] text-cream transition-transform hover:scale-105"
                    >
                      <ImageIcon className="h-4 w-4" strokeWidth={2.5} />
                      Browse
                    </button>
                    <button
                      type="button"
                      onClick={() => setGuidedOpen(true)}
                      className="inline-flex items-center gap-2 rounded-full border border-forest/30 bg-cream px-5 py-3 text-[10px] font-bold uppercase tracking-[0.2em] text-forest transition-colors hover:bg-olive"
                    >
                      <Camera className="h-4 w-4" strokeWidth={2.5} />
                      Scan live
                    </button>
                  </div>
                  <p className="mt-1 text-[11px] text-forest/45">
                    JPEG · PNG · WebP — up to 12 MB
                  </p>
                </div>
              ) : (
                <div className="relative flex w-full flex-col items-center gap-4">
                  <div className="relative w-full max-w-sm overflow-hidden rounded-[2rem] shadow-[0_20px_40px_-15px_rgba(1,71,46,0.4)]">
                    <img
                      src={image}
                      alt="Uploaded leaf for diagnosis"
                      className="aspect-square w-full object-cover"
                    />
                    {status === "analyzing" && (
                      <>
                        <div className="absolute inset-0 bg-forest/25 backdrop-blur-[1px]" />
                        <div className="pm-scan-line absolute inset-x-0 h-[2px] bg-sage shadow-[0_0_20px_4px_rgba(204,213,174,0.8)]" />
                        <div className="absolute inset-x-0 bottom-3 flex items-center justify-center gap-2 text-cream">
                          <Loader2 className="h-4 w-4 animate-spin" />
                          <span className="label-eyebrow">Reading leaf…</span>
                        </div>
                      </>
                    )}
                  </div>

                  {status !== "analyzing" && (
                    <div className="flex flex-wrap items-center justify-center gap-3">
                      <button
                        type="button"
                        onClick={analyze}
                        disabled={status === "analyzing"}
                        className="inline-flex items-center gap-2 rounded-full bg-forest px-7 py-3.5 text-[10px] font-bold uppercase tracking-[0.2em] text-cream transition-transform hover:scale-105 disabled:opacity-60"
                      >
                        <ScanLine className="h-4 w-4" strokeWidth={2.5} />
                        Analyze leaf
                      </button>
                      <button
                        type="button"
                        onClick={reset}
                        className="inline-flex items-center gap-2 rounded-full border border-forest/30 bg-cream px-5 py-3.5 text-[10px] font-bold uppercase tracking-[0.2em] text-forest transition-colors hover:bg-olive"
                      >
                        <RefreshCw className="h-4 w-4" strokeWidth={2.5} />
                        Change
                      </button>
                    </div>
                  )}
                </div>
              )}

              <input
                ref={inputRef}
                type="file"
                accept="image/*"
                className="sr-only"
                onChange={(e) => handleFile(e.target.files?.[0])}
              />
            </div>

            {/* privacy note */}
            <p className="flex items-center gap-2 px-2 text-[11px] text-forest/55">
              <ShieldCheck className="h-3.5 w-3.5" strokeWidth={2.5} />
              Your photo is analyzed once and never stored.
            </p>
          </div>

          {/* RIGHT — results */}
          <div className="min-h-[26rem] rounded-[2.5rem] bg-cream p-6 shadow-[0_20px_40px_-20px_rgba(1,71,46,0.35)] sm:p-8">
            {status === "idle" && <ResultsEmpty />}
            {status === "preview" && <ResultsPreview />}
            {status === "analyzing" && <ResultsAnalyzing />}
            {status === "error" && <ResultsError message={errorMsg} onRetry={analyze} />}
            {status === "done" && result && (
              <ResultsDisplay
                result={result}
                onReset={reset}
                onDownload={downloadReport}
                downloading={downloading}
                onTalkToDoctor={requestOpenChat}
              />
            )}
          </div>
        </div>
      </div>

      {/* Guided camera capture overlay */}
      <GuidedCapture
        open={guidedOpen}
        onClose={() => setGuidedOpen(false)}
        onCapture={handleCapturedImage}
      />

      {/* AI Vision Lab — immersive scan animation overlay */}
      <AIScanModal
        open={scanOpen}
        image={image}
        onComplete={handleScanComplete}
      />
    </section>
  );
}

/* --------------------------- result sub-states --------------------------- */

function ResultsEmpty() {
  return (
    <div className="flex h-full min-h-[22rem] flex-col items-center justify-center text-center">
      <div className="flex h-16 w-16 items-center justify-center rounded-full bg-olive text-forest">
        <Leaf className="h-7 w-7" strokeWidth={2} />
      </div>
      <p className="font-display mt-5 text-3xl text-forest">Awaiting a leaf</p>
      <p className="mt-2 max-w-xs text-sm text-forest/60">
        Upload a photo and the diagnosis — disease, severity and remedy — will
        appear right here.
      </p>
    </div>
  );
}

function ResultsPreview() {
  return (
    <div className="flex h-full min-h-[22rem] flex-col items-center justify-center text-center">
      <div className="flex h-16 w-16 items-center justify-center rounded-full bg-forest text-cream">
        <ScanLine className="h-7 w-7" strokeWidth={2} />
      </div>
      <p className="font-display mt-5 text-3xl text-forest">Ready to read</p>
      <p className="mt-2 max-w-xs text-sm text-forest/60">
        Press <span className="font-bold text-forest">Analyze leaf</span> to
        begin the diagnosis.
      </p>
    </div>
  );
}

function ResultsAnalyzing() {
  return (
    <div className="flex h-full min-h-[22rem] flex-col items-center justify-center text-center">
      <Loader2 className="h-10 w-10 animate-spin text-forest" strokeWidth={2} />
      <p className="font-display mt-5 text-3xl text-forest">
        Reading the leaf
      </p>
      <p className="mt-2 max-w-xs text-sm text-forest/60">
        Cross-referencing lesions, colour and pattern against 38+ disease
        classes…
      </p>
    </div>
  );
}

function ResultsError({
  message,
  onRetry,
}: {
  message: string;
  onRetry: () => void;
}) {
  return (
    <div className="flex h-full min-h-[22rem] flex-col items-center justify-center text-center">
      <div className="flex h-16 w-16 items-center justify-center rounded-full bg-[#e6b8b8] text-[#5a1212]">
        <AlertTriangle className="h-7 w-7" strokeWidth={2} />
      </div>
      <p className="font-display mt-5 text-3xl text-forest">Couldn't diagnose</p>
      <p className="mt-2 max-w-xs text-sm text-forest/60">{message}</p>
      <button
        type="button"
        onClick={onRetry}
        className="mt-5 inline-flex items-center gap-2 rounded-full bg-forest px-5 py-3 text-[10px] font-bold uppercase tracking-[0.2em] text-cream transition-transform hover:scale-105"
      >
        <RefreshCw className="h-4 w-4" strokeWidth={2.5} />
        Retry
      </button>
    </div>
  );
}

/* ----------------------------- the diagnosis ----------------------------- */

function ResultsDisplay({
  result,
  onReset,
  onDownload,
  downloading,
  onTalkToDoctor,
}: {
  result: DetectionResult;
  onReset: () => void;
  onDownload: () => void;
  downloading: boolean;
  onTalkToDoctor: () => void;
}) {
  // Not a plant
  if (!result.isPlant) {
    return (
      <div className="flex h-full min-h-[22rem] flex-col">
        <div className="flex items-center gap-3">
          <Ban className="h-6 w-6 text-forest" strokeWidth={2.5} />
          <span className="label-eyebrow text-forest/60">Verdict</span>
        </div>
        <h3 className="font-display mt-3 text-4xl text-forest sm:text-5xl">
          Not a plant
        </h3>
        <p className="mt-4 text-sm text-forest/70">
          {result.notPlantReason ||
            "The model couldn't identify a plant or leaf in this image. Try a clearer close-up of a single leaf."}
        </p>
        <button
          type="button"
          onClick={onReset}
          className="mt-6 inline-flex w-fit items-center gap-2 rounded-full bg-forest px-5 py-3 text-[10px] font-bold uppercase tracking-[0.2em] text-cream transition-transform hover:scale-105"
        >
          <RefreshCw className="h-4 w-4" strokeWidth={2.5} />
          Try another photo
        </button>
      </div>
    );
  }

  const healthy = result.isHealthy || result.diseaseName === "Healthy";
  const sev = SEVERITY_STYLE[result.severity];

  return (
    <div className="flex h-full flex-col">
      {/* Header */}
      <div className="flex flex-wrap items-center gap-2">
        <span className="label-eyebrow text-forest/60">Diagnosis</span>
        <span
          className={`ml-auto inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-[10px] font-bold uppercase tracking-[0.18em] ${sev.cls}`}
        >
          <span className={`h-1.5 w-1.5 rounded-full ${sev.dot}`} />
          {sev.label}
        </span>
      </div>

      <h3 className="font-display mt-3 text-4xl leading-[0.85] text-forest sm:text-5xl">
        {result.diseaseName}
      </h3>

      {/* Low Confidence Warning */}
      {result.lowConfidence && (
        <div className="mt-3 flex items-start gap-3 rounded-[1.2rem] border border-[#b8742a]/40 bg-[#e8c39b] p-4">
          <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-[#5a3a0f]" strokeWidth={2.5} />
          <div>
            <p className="font-bold text-[#5a3a0f]">Low Confidence Prediction</p>
            <p className="mt-1 text-sm text-[#5a3a0f]/80">
              The model's confidence is {result.confidence}% (below the {result.confidenceThreshold}% threshold).
              The prediction may not be reliable. Try uploading a clearer, closer photo of the leaf
              for a more accurate diagnosis.
            </p>
          </div>
        </div>
      )}

      <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-2 text-xs uppercase tracking-[0.15em] text-forest/60">
        <span className="inline-flex items-center gap-1.5">
          <Sprout className="h-3.5 w-3.5" strokeWidth={2.5} />
          {result.plantName || "Unknown species"}
        </span>
        <span className="inline-flex items-center gap-1.5 italic normal-case tracking-normal">
          {result.scientificName || ""}
        </span>
        <span className="inline-flex items-center gap-1.5">
          <Activity className="h-3.5 w-3.5" strokeWidth={2.5} />
          {result.confidence}% confidence
          {result.lowConfidence && (
            <span className="ml-1 rounded-full bg-[#e8c39b] px-2 py-0.5 text-[9px] font-bold text-[#5a3a0f]">
              LOW
            </span>
          )}
        </span>
      </div>

      {/* Confidence bar */}
      <div className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-forest/10">
        <div
          className="h-full rounded-full transition-all duration-1000"
          style={{
            width: `${Math.max(6, Math.min(100, result.confidence))}%`,
            transitionTimingFunction: "var(--ease-premium)",
            background: result.lowConfidence
              ? "linear-gradient(90deg, #b8742a, #e8c39b)"
              : undefined,
          }}
        />
      </div>

      {/* Grad-CAM heatmap */}
      {result.gradcamImage && (
        <div className="mt-5 overflow-hidden rounded-[1.5rem] border border-forest/15 bg-cream/60 p-3">
          <div className="mb-2 flex items-center gap-2">
            <ScanLine className="h-4 w-4 text-forest" strokeWidth={2.5} />
            <span className="label-eyebrow text-forest/60">AI Attention Heatmap (Grad-CAM)</span>
          </div>
          <img
            src={result.gradcamImage}
            alt="Grad-CAM heatmap showing which leaf regions the AI focused on"
            className="aspect-square w-full rounded-xl object-cover"
          />
        </div>
      )}

      {/* Severity metrics */}
      {!healthy && (
        <div className="mt-5 grid grid-cols-3 gap-3">
          <div className="rounded-[1rem] bg-olive/70 p-3 text-center">
            <p className="text-[10px] font-bold uppercase tracking-[0.15em] text-forest/60">Affected</p>
            <p className="font-display mt-1 text-2xl text-forest">{result.affectedAreaPercent}%</p>
          </div>
          <div className="rounded-[1rem] bg-olive/70 p-3 text-center">
            <p className="text-[10px] font-bold uppercase tracking-[0.15em] text-forest/60">Recovery</p>
            <p className="font-display mt-1 text-2xl text-forest">{result.recoveryChance}%</p>
          </div>
          <div className="rounded-[1rem] bg-olive/70 p-3 text-center">
            <p className="text-[10px] font-bold uppercase tracking-[0.15em] text-forest/60">Timeline</p>
            <p className="font-display mt-1 text-2xl text-forest">{result.expectedRecoveryDays}d</p>
          </div>
        </div>
      )}

      <p className="mt-5 text-pretty text-sm text-forest/80 sm:text-base">
        {result.shortSummary}
      </p>

      {healthy ? (
        <div className="mt-6 flex items-start gap-3 rounded-[1.5rem] bg-moss/25 p-5">
          <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-forest" strokeWidth={2.5} />
          <div>
            <p className="font-bold text-forest">No disease detected.</p>
            <p className="mt-1 text-sm text-forest/70">
              Keep up the good care. Follow the prevention tips below to keep it
              this way.
            </p>
          </div>
        </div>
      ) : (
        <div className="mt-6 flex items-start gap-3 rounded-[1.5rem] bg-olive/70 p-5">
          <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-forest" strokeWidth={2.5} />
          <div>
            <p className="font-bold text-forest">Cause — {result.diseaseType}</p>
            <p className="mt-1 text-sm text-forest/75">{result.cause}</p>
            {result.pathogen && result.pathogen !== "Unknown" && (
              <p className="mt-1 text-xs italic text-forest/55">Pathogen: {result.pathogen}</p>
            )}
          </div>
        </div>
      )}

      {/* Scrollable remedy body */}
      <div className="pm-scroll mt-6 max-h-[28rem] space-y-5 overflow-y-auto pr-2">
        {result.symptoms.length > 0 && !healthy && (
          <RemedyBlock
            icon={Leaf}
            title="Visible symptoms"
            items={result.symptoms}
          />
        )}
        {result.immediateActions.length > 0 && !healthy && (
          <RemedyBlock
            icon={FlaskConical}
            title="Immediate actions"
            items={result.immediateActions}
            numbered
          />
        )}
        {result.organicRemedies.length > 0 && (
          <RemedyBlock
            icon={Sprout}
            title="Organic & biological options"
            items={result.organicRemedies}
          />
        )}
        {result.chemicalRemedies.length > 0 && !healthy && (
          <RemedyBlock
            icon={FlaskConical}
            title="Chemical options (use with care)"
            items={result.chemicalRemedies}
          />
        )}
        {result.prevention.length > 0 && (
          <RemedyBlock
            icon={ShieldCheck}
            title="Prevention"
            items={result.prevention}
          />
        )}
      </div>

      {/* Footer */}
      <div className="mt-6 flex flex-col gap-3 border-t border-forest/10 pt-4">
        <p className="text-[11px] text-forest/50">{result.datasetNote}</p>

        {/* Primary next-action: talk to the AI doctor about this diagnosis */}
        <button
          type="button"
          onClick={onTalkToDoctor}
          className="group flex items-center gap-4 rounded-[1.5rem] bg-sage px-5 py-4 text-left transition-all hover:bg-sage/80 hover:shadow-[0_12px_28px_-10px_rgba(1,71,46,0.45)]"
        >
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-forest text-cream transition-transform group-hover:scale-105">
            <MessageCircle className="h-5 w-5" strokeWidth={2.4} />
          </span>
          <span className="flex-1">
            <span className="block text-[11px] font-bold uppercase tracking-[0.2em] text-forest">
              Talk to Doctor
            </span>
            <span className="mt-0.5 block text-xs text-forest/65">
              Ask follow-up questions — the doctor can see your photo
            </span>
          </span>
          <span className="font-display text-2xl text-forest/40 transition-transform group-hover:translate-x-1">
            →
          </span>
        </button>

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={onDownload}
            disabled={downloading}
            className="inline-flex items-center gap-2 rounded-full bg-forest px-5 py-2.5 text-[10px] font-bold uppercase tracking-[0.2em] text-cream transition-transform hover:scale-105 disabled:opacity-60"
          >
            {downloading ? (
              <Loader2 className="h-4 w-4 animate-spin" strokeWidth={2.5} />
            ) : (
              <Download className="h-4 w-4" strokeWidth={2.5} />
            )}
            {downloading ? "Building…" : "Download report"}
          </button>
          <button
            type="button"
            onClick={onReset}
            className="inline-flex items-center gap-2 rounded-full border border-forest/30 px-5 py-2.5 text-[10px] font-bold uppercase tracking-[0.2em] text-forest transition-colors hover:bg-olive"
          >
            <RefreshCw className="h-4 w-4" strokeWidth={2.5} />
            Scan another
          </button>
        </div>
      </div>
    </div>
  );
}

function RemedyBlock({
  icon: Icon,
  title,
  items,
  numbered = false,
}: {
  icon: React.ComponentType<{ className?: string; strokeWidth?: number }>;
  title: string;
  items: string[];
  numbered?: boolean;
}) {
  return (
    <div>
      <div className="flex items-center gap-2">
        <Icon className="h-4 w-4 text-forest" strokeWidth={2.5} />
        <h4 className="label-eyebrow-lg text-forest">{title}</h4>
      </div>
      <ul className="mt-3 space-y-2">
        {items.map((item, i) => (
          <li
            key={i}
            className="flex gap-3 text-sm text-forest/80"
          >
            <span className="font-display shrink-0 text-moss">
              {numbered ? String(i + 1).padStart(2, "0") : "✶"}
            </span>
            <span className="text-pretty">{item}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
