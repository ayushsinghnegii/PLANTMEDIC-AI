"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  X,
  Camera,
  RefreshCw,
  AlertTriangle,
  Leaf,
  Ruler,
  Sun,
  ScanLine,
  Check,
} from "lucide-react";

const EASE = [0.16, 1, 0.3, 1] as const;

interface GuidedCaptureProps {
  open: boolean;
  onClose: () => void;
  /** Called with a JPEG data URL when the user captures a photo. */
  onCapture: (dataUrl: string) => void;
}

const TIPS = [
  { icon: Leaf, text: "Frame one leaf only" },
  { icon: Ruler, text: "Hold 15–20 cm away" },
  { icon: Sun, text: "Use good natural light" },
];

type CamStatus = "idle" | "starting" | "live" | "error" | "denied";

export function GuidedCapture({ open, onClose, onCapture }: GuidedCaptureProps) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const [status, setStatus] = useState<CamStatus>("idle");
  const [errorMsg, setErrorMsg] = useState<string>("");
  const [flash, setFlash] = useState(false);
  const [captured, setCaptured] = useState<string | null>(null);

  /** Stop the camera stream and release the hardware. */
  const stopCamera = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
  }, []);

  /** Start the back camera. */
  const startCamera = useCallback(async () => {
    setStatus("starting");
    setErrorMsg("");
    setCaptured(null);
    if (!navigator.mediaDevices?.getUserMedia) {
      setStatus("error");
      setErrorMsg(
        "Your browser doesn't support camera access. Try the Browse option instead.",
      );
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: { ideal: "environment" },
          width: { ideal: 1920 },
          height: { ideal: 1080 },
        },
        audio: false,
      });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play().catch(() => {
          /* autoplay may be blocked; the play button / user gesture handles it */
        });
      }
      setStatus("live");
    } catch (err) {
      const e = err as { name?: string; message?: string };
      if (
        e?.name === "NotAllowedError" ||
        e?.name === "SecurityError"
      ) {
        setStatus("denied");
        setErrorMsg(
          "Camera permission was blocked. Allow camera access in your browser, or use Browse to upload a photo.",
        );
      } else if (e?.name === "NotFoundError" || e?.name === "OverconstrainedError") {
        setStatus("error");
        setErrorMsg("No camera was found on this device. Use Browse instead.");
      } else {
        setStatus("error");
        setErrorMsg(e?.message || "Couldn't start the camera.");
      }
    }
  }, []);

  // Start / stop the camera as the modal opens / closes. This effect talks to
  // an external system (the camera hardware via getUserMedia); the setState
  // calls inside startCamera are responses to that async external operation,
  // not derived state, so the set-state-in-effect rule is a false positive here.
  useEffect(() => {
    if (open) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      void startCamera();
    } else {
      stopCamera();
    }
    return () => {
      stopCamera();
    };
  }, [open, startCamera, stopCamera]);

  const capture = useCallback(() => {
    const video = videoRef.current;
    if (!video || status !== "live") return;
    const w = video.videoWidth;
    const h = video.videoHeight;
    if (w === 0 || h === 0) return;
    const canvas = document.createElement("canvas");
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.drawImage(video, 0, 0, w, h);
    // Crop to a centered square (matches the on-screen frame guide) so the
    // captured photo is already tightly framed on the leaf.
    const side = Math.min(w, h);
    const sx = (w - side) / 2;
    const sy = (h - side) / 2;
    const out = document.createElement("canvas");
    out.width = side;
    out.height = side;
    const octx = out.getContext("2d");
    if (!octx) return;
    octx.drawImage(canvas, sx, sy, side, side, 0, 0, side, side);
    const dataUrl = out.toDataURL("image/jpeg", 0.92);

    // Flash + brief preview, then hand off.
    setFlash(true);
    setCaptured(dataUrl);
    window.setTimeout(() => setFlash(false), 220);
  }, [status]);

  const confirmCapture = useCallback(() => {
    if (!captured) return;
    onCapture(captured);
    setCaptured(null);
    stopCamera();
    onClose();
  }, [captured, onCapture, onClose, stopCamera]);

  const retake = useCallback(() => {
    setCaptured(null);
  }, []);

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          key="guided-capture"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.25, ease: EASE }}
          className="fixed inset-0 z-[100] flex flex-col bg-black"
        >
          {/* Top bar */}
          <div className="flex items-center justify-between px-5 py-4 text-cream">
            <div className="flex items-center gap-2">
              <div className="flex h-9 w-9 items-center justify-center rounded-full bg-cream/10">
                <ScanLine className="h-5 w-5 text-sage" strokeWidth={2.4} />
              </div>
              <div>
                <p className="text-xs font-bold uppercase tracking-[0.18em]">
                  Guided scan
                </p>
                <p className="text-[10px] uppercase tracking-[0.15em] text-cream/50">
                  {status === "live" ? "Camera live" : status === "starting" ? "Starting…" : "Camera off"}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close camera"
              className="flex h-10 w-10 items-center justify-center rounded-full bg-cream/10 text-cream transition-colors hover:bg-cream/20"
            >
              <X className="h-5 w-5" strokeWidth={2.4} />
            </button>
          </div>

          {/* Camera viewport */}
          <div className="relative flex flex-1 items-center justify-center overflow-hidden">
            {/* Live video (hidden once a photo is captured, replaced by preview) */}
            <video
              ref={videoRef}
              autoPlay
              playsInline
              muted
              className={`absolute inset-0 h-full w-full object-cover ${
                captured ? "opacity-0" : "opacity-100"
              }`}
            />

            {/* Captured preview */}
            {captured && (
              <img
                src={captured}
                alt="Captured leaf preview"
                className="absolute inset-0 h-full w-full object-cover"
              />
            )}

            {/* Frame guide overlay — only while live, not while previewing */}
            {!captured && (
              <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
                <div className="relative aspect-square w-[78%] max-w-[26rem]">
                  {/* Dim the area outside the frame */}
                  <div className="absolute -inset-[100vw] -inset-y-[100vh] -z-10 bg-black/55" />
                  {/* Corner brackets */}
                  <CornerBracket className="-left-1 -top-1" rot={0} />
                  <CornerBracket className="-right-1 -top-1" rot={90} />
                  <CornerBracket className="-right-1 -bottom-1" rot={180} />
                  <CornerBracket className="-left-1 -bottom-1" rot={270} />
                  {/* Center crosshair */}
                  <div className="absolute left-1/2 top-1/2 h-8 w-8 -translate-x-1/2 -translate-y-1/2">
                    <div className="absolute left-1/2 top-0 h-3 w-[1.5px] -translate-x-1/2 bg-sage/70" />
                    <div className="absolute left-1/2 bottom-0 h-3 w-[1.5px] -translate-x-1/2 bg-sage/70" />
                    <div className="absolute top-1/2 left-0 w-3 h-[1.5px] -translate-y-1/2 bg-sage/70" />
                    <div className="absolute top-1/2 right-0 w-3 h-[1.5px] -translate-y-1/2 bg-sage/70" />
                  </div>
                </div>
              </div>
            )}

            {/* Capture flash */}
            <AnimatePresence>
              {flash && (
                <motion.div
                  key="flash"
                  initial={{ opacity: 0.9 }}
                  animate={{ opacity: 0 }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: 0.22, ease: "easeOut" }}
                  className="absolute inset-0 bg-white"
                />
              )}
            </AnimatePresence>

            {/* Error / denied state */}
            {(status === "error" || status === "denied") && (
              <div className="absolute inset-0 z-10 flex flex-col items-center justify-center px-8 text-center text-cream">
                <div className="flex h-16 w-16 items-center justify-center rounded-full bg-[#e6b8b8] text-[#5a1212]">
                  <AlertTriangle className="h-7 w-7" strokeWidth={2} />
                </div>
                <p className="font-display mt-5 text-3xl">Camera unavailable</p>
                <p className="mt-2 max-w-sm text-sm text-cream/70">{errorMsg}</p>
                <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
                  <button
                    type="button"
                    onClick={startCamera}
                    className="inline-flex items-center gap-2 rounded-full bg-cream px-5 py-3 text-[10px] font-bold uppercase tracking-[0.2em] text-forest transition-transform hover:scale-105"
                  >
                    <RefreshCw className="h-4 w-4" strokeWidth={2.5} />
                    Try again
                  </button>
                  <button
                    type="button"
                    onClick={onClose}
                    className="inline-flex items-center gap-2 rounded-full border border-cream/30 px-5 py-3 text-[10px] font-bold uppercase tracking-[0.2em] text-cream transition-colors hover:bg-cream/10"
                  >
                    <X className="h-4 w-4" strokeWidth={2.5} />
                    Close
                  </button>
                </div>
              </div>
            )}

            {/* Starting spinner */}
            {status === "starting" && (
              <div className="absolute inset-0 z-10 flex flex-col items-center justify-center text-cream">
                <RefreshCw className="h-8 w-8 animate-spin text-sage" strokeWidth={2.5} />
                <p className="mt-3 text-[11px] uppercase tracking-[0.2em] text-cream/70">
                  Starting camera…
                </p>
              </div>
            )}
          </div>

          {/* Bottom controls */}
          <div className="px-5 pb-8 pt-4">
            {/* Live tips — only while live, not while previewing */}
            {!captured && status === "live" && (
              <motion.div
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.4, ease: EASE }}
                className="mx-auto mb-6 flex max-w-md flex-wrap items-center justify-center gap-2"
              >
                {TIPS.map((t) => (
                  <div
                    key={t.text}
                    className="inline-flex items-center gap-1.5 rounded-full bg-cream/10 px-3 py-1.5 text-[10px] font-bold uppercase tracking-[0.12em] text-cream backdrop-blur-sm"
                  >
                    <t.icon className="h-3 w-3 text-sage" strokeWidth={2.5} />
                    {t.text}
                  </div>
                ))}
              </motion.div>
            )}

            {/* Action row */}
            <div className="flex items-center justify-center gap-6">
              {captured ? (
                <>
                  <button
                    type="button"
                    onClick={retake}
                    className="inline-flex items-center gap-2 rounded-full border border-cream/30 px-5 py-3 text-[10px] font-bold uppercase tracking-[0.2em] text-cream transition-colors hover:bg-cream/10"
                  >
                    <RefreshCw className="h-4 w-4" strokeWidth={2.5} />
                    Retake
                  </button>
                  <button
                    type="button"
                    onClick={confirmCapture}
                    className="inline-flex items-center gap-2 rounded-full bg-sage px-7 py-3.5 text-[10px] font-bold uppercase tracking-[0.2em] text-forest transition-transform hover:scale-105"
                  >
                    <Check className="h-4 w-4" strokeWidth={2.5} />
                    Use photo
                  </button>
                </>
              ) : (
                <button
                  type="button"
                  onClick={capture}
                  disabled={status !== "live"}
                  aria-label="Capture photo"
                  className="group relative flex h-20 w-20 items-center justify-center rounded-full transition-transform hover:scale-105 disabled:opacity-40 disabled:hover:scale-100"
                >
                  <span className="absolute inset-0 rounded-full border-2 border-cream/40" />
                  <span className="absolute inset-[6px] rounded-full border-2 border-cream/60" />
                  <span className="flex h-14 w-14 items-center justify-center rounded-full bg-cream text-forest shadow-[0_10px_30px_-5px_rgba(0,0,0,0.5)] transition-colors group-hover:bg-sage">
                    <Camera className="h-6 w-6" strokeWidth={2.4} />
                  </span>
                </button>
              )}
            </div>

            {!captured && status === "live" && (
              <p className="mt-4 text-center text-[10px] uppercase tracking-[0.2em] text-cream/40">
                Centre the leaf in the frame · tap to capture
              </p>
            )}
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

function CornerBracket({
  className,
  rot,
}: {
  className?: string;
  rot: number;
}) {
  return (
    <span
      className={`absolute h-8 w-8 ${className || ""}`}
      style={{ transform: `rotate(${rot}deg)` }}
    >
      <span className="absolute left-0 top-0 h-[3px] w-8 rounded-full bg-sage" />
      <span className="absolute left-0 top-0 h-8 w-[3px] rounded-full bg-sage" />
    </span>
  );
}
