"use client";

import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import type { DetectionResult } from "@/lib/types";

interface DiagnosisState {
  result: DetectionResult | null;
  image: string | null;
  /** timestamp of last completed diagnosis — chat uses this as context anchor */
  at: number | null;
  /** True when a successful diagnosis exists — gates the Spray or Not module. */
  hasDiagnosis: boolean;
  /** increments every time someone requests the chat to open (e.g. the "Talk to
   * Doctor" CTA on the diagnosis report). The chat widget watches this counter
   * and opens itself whenever it changes. */
  openChatNonce: number;
  /** increments every time a new diagnosis completes — used by downstream
   * sections (Explainable AI, Treatment Timeline, Disease Forecast) to know
   * they should refresh their data. */
  diagnosisNonce: number;
  setDiagnosis: (result: DetectionResult, image: string) => void;
  clear: () => void;
  requestOpenChat: () => void;
}

const Ctx = createContext<DiagnosisState | null>(null);

export function DiagnosisProvider({ children }: { children: ReactNode }) {
  const [result, setResult] = useState<DetectionResult | null>(null);
  const [image, setImage] = useState<string | null>(null);
  const [at, setAt] = useState<number | null>(null);
  const [openChatNonce, setOpenChatNonce] = useState(0);
  const [diagnosisNonce, setDiagnosisNonce] = useState(0);

  const setDiagnosis = useCallback(
    (r: DetectionResult, img: string) => {
      setResult(r);
      setImage(img);
      setAt(Date.now());
      setDiagnosisNonce((n) => n + 1);
    },
    [],
  );

  const clear = useCallback(() => {
    setResult(null);
    setImage(null);
    setAt(null);
  }, []);

  const requestOpenChat = useCallback(() => {
    setOpenChatNonce((n) => n + 1);
  }, []);

  const hasDiagnosis = !!result && !!result.isPlant;

  const value = useMemo(
    () => ({
      result,
      image,
      at,
      hasDiagnosis,
      openChatNonce,
      diagnosisNonce,
      setDiagnosis,
      clear,
      requestOpenChat,
    }),
    [result, image, at, hasDiagnosis, openChatNonce, diagnosisNonce, setDiagnosis, clear, requestOpenChat],
  );

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useDiagnosis(): DiagnosisState {
  const ctx = useContext(Ctx);
  if (!ctx) {
    throw new Error("useDiagnosis must be used within a DiagnosisProvider");
  }
  return ctx;
}
