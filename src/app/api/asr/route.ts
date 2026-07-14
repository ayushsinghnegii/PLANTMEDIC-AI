import { NextRequest, NextResponse } from "next/server";

import ZAI from "z-ai-web-dev-sdk";

export const runtime = "nodejs";
export const maxDuration = 60;

// Reject payloads whose base64 audio data exceeds ~8MB. 8 * 1024 * 1024 chars
// of base64 ≈ 6MB of raw audio bytes — plenty for a multi-utterance recording.
const MAX_BASE64_LENGTH = 8 * 1024 * 1024;

// Module-level singleton (local to this module). ZAI.create() loads config /
// credentials lazily; cache the promise so repeated requests don't pay the
// init cost. ZAI has a private constructor, so we derive the instance type
// from the static factory.
type ZAIInstance = Awaited<ReturnType<typeof ZAI.create>>;

let zaiInstancePromise: Promise<ZAIInstance> | null = null;

async function getZAI(): Promise<ZAIInstance> {
  if (!zaiInstancePromise) {
    zaiInstancePromise = ZAI.create();
  }
  return zaiInstancePromise;
}

interface AsrRequestBody {
  audio?: unknown;
}

export async function POST(request: NextRequest): Promise<NextResponse> {
  // 1. Parse & validate the body.
  let body: AsrRequestBody;
  try {
    body = (await request.json()) as AsrRequestBody;
  } catch {
    return NextResponse.json(
      { success: false, error: "Request body must be valid JSON." },
      { status: 400 },
    );
  }

  const { audio } = body;

  if (typeof audio !== "string" || audio.length === 0) {
    return NextResponse.json(
      { success: false, error: "Missing or empty 'audio' field." },
      { status: 400 },
    );
  }

  if (!audio.startsWith("data:audio/")) {
    return NextResponse.json(
      { success: false, error: "'audio' must be a data URL starting with 'data:audio/'." },
      { status: 400 },
    );
  }

  // Split off the data-URL prefix to get the raw base64 payload.
  const commaIndex = audio.indexOf(",");
  if (commaIndex === -1) {
    return NextResponse.json(
      { success: false, error: "'audio' data URL is missing the base64 payload (no comma)." },
      { status: 400 },
    );
  }

  const rawBase64 = audio.slice(commaIndex + 1);
  if (rawBase64.length === 0) {
    return NextResponse.json(
      { success: false, error: "'audio' base64 payload is empty." },
      { status: 400 },
    );
  }

  if (rawBase64.length > MAX_BASE64_LENGTH) {
    return NextResponse.json(
      {
        success: false,
        error: `Audio payload too large. Maximum allowed size is ~8MB (received ${(
          rawBase64.length /
          (1024 * 1024)
        ).toFixed(2)}MB).`,
      },
      { status: 413 },
    );
  }

  // 2. Call the ASR endpoint.
  try {
    const zai = await getZAI();
    const response = await zai.audio.asr.create({ file_base64: rawBase64 });
    const text = typeof response?.text === "string" ? response.text.trim() : "";
    return NextResponse.json({ success: true, text }, { status: 200 });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Unknown error during speech recognition.";
    return NextResponse.json({ success: false, error: message }, { status: 500 });
  }
}
