import { NextRequest, NextResponse } from "next/server";

import { askPlantDoctorStream } from "@/lib/plant-doctor";
import type { DetectionResult } from "@/lib/types";

export const runtime = "nodejs";
export const maxDuration = 60;

const MAX_QUESTION_LENGTH = 2000;
const MAX_IMAGE_BYTES = 8 * 1024 * 1024;

interface ChatRequestBody {
  question?: unknown;
  diagnosis?: unknown;
  history?: unknown;
  image?: unknown;
}

function isDetectionResult(v: unknown): v is DetectionResult {
  if (!v || typeof v !== "object") return false;
  const o = v as Record<string, unknown>;
  return (
    typeof o.isPlant === "boolean" &&
    typeof o.plantType === "string" &&
    typeof o.diseaseName === "string" &&
    typeof o.confidence === "number" &&
    typeof o.shortSummary === "string"
  );
}

function isHistoryEntry(v: unknown): v is { role: "user" | "assistant"; content: string } {
  if (!v || typeof v !== "object") return false;
  const o = v as Record<string, unknown>;
  return (
    (o.role === "user" || o.role === "assistant") &&
    typeof o.content === "string" &&
    o.content.length > 0
  );
}

/** Validate an image data URL; returns the cleaned string or null. */
function normaliseImage(v: unknown): string | null {
  if (typeof v !== "string") return null;
  const trimmed = v.trim();
  if (!trimmed.startsWith("data:image/")) return null;
  const commaIdx = trimmed.indexOf(",");
  if (commaIdx === -1) return null;
  const payload = trimmed.slice(commaIdx + 1);
  if (payload.length === 0) return null;
  if (payload.length > MAX_IMAGE_BYTES) return null;
  return trimmed;
}

export async function POST(request: NextRequest): Promise<NextResponse> {
  // 1. Parse & validate the body.
  let body: ChatRequestBody;
  try {
    body = (await request.json()) as ChatRequestBody;
  } catch {
    return NextResponse.json(
      { success: false, error: "Request body must be valid JSON." },
      { status: 400 },
    );
  }

  const { question, diagnosis, history, image } = body;

  if (typeof question !== "string" || question.trim().length === 0) {
    return NextResponse.json(
      { success: false, error: "Missing or empty 'question' field." },
      { status: 400 },
    );
  }

  if (question.length > MAX_QUESTION_LENGTH) {
    return NextResponse.json(
      {
        success: false,
        error: `'question' must be at most ${MAX_QUESTION_LENGTH} characters (received ${question.length}).`,
      },
      { status: 400 },
    );
  }

  const safeDiagnosis = isDetectionResult(diagnosis) ? (diagnosis as DetectionResult) : null;

  let safeHistory: { role: "user" | "assistant"; content: string }[] | undefined;
  if (Array.isArray(history)) {
    const filtered = history.filter(isHistoryEntry);
    if (filtered.length > 0) {
      safeHistory = filtered;
    }
  }

  const safeImage = normaliseImage(image);

  // 2. Start the streaming completion. If the SDK call fails before the stream
  //    can begin, surface it as a normal JSON error so the client can toast it.
  let stream: ReadableStream<Uint8Array>;
  try {
    stream = await askPlantDoctorStream(
      question,
      safeDiagnosis,
      safeHistory,
      safeImage,
    );
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Unknown error during plant-doctor chat.";
    return NextResponse.json({ success: false, error: message }, { status: 500 });
  }

  // 3. Return the stream as an SSE response.
  return new NextResponse(stream, {
    status: 200,
    headers: {
      "Content-Type": "text/event-stream; charset=utf-8",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
      "X-Accel-Buffering": "no", // disable proxy buffering (nginx etc.)
    },
  });
}
