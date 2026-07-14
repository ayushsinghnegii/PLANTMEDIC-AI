import { NextRequest, NextResponse } from "next/server";

import ZAI from "z-ai-web-dev-sdk";

export const runtime = "nodejs";
export const maxDuration = 60;

const MAX_INPUT_LENGTH = 2000;
// TTS API hard limit is 1024 chars; leave a small headroom and append "…" if
// we have to truncate.
const TTS_CHAR_LIMIT = 1000;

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

interface TtsRequestBody {
  text?: unknown;
}

export async function POST(request: NextRequest): Promise<NextResponse> {
  // 1. Parse & validate the body.
  let body: TtsRequestBody;
  try {
    body = (await request.json()) as TtsRequestBody;
  } catch {
    return NextResponse.json(
      { success: false, error: "Request body must be valid JSON." },
      { status: 400 },
    );
  }

  const { text } = body;

  if (typeof text !== "string" || text.trim().length === 0) {
    return NextResponse.json(
      { success: false, error: "Missing or empty 'text' field." },
      { status: 400 },
    );
  }

  if (text.length > MAX_INPUT_LENGTH) {
    return NextResponse.json(
      {
        success: false,
        error: `'text' must be at most ${MAX_INPUT_LENGTH} characters (received ${text.length}).`,
      },
      { status: 400 },
    );
  }

  // 2. Truncate to the TTS API limit, appending an ellipsis if we cut.
  const truncatedText =
    text.length > TTS_CHAR_LIMIT ? `${text.slice(0, TTS_CHAR_LIMIT)}\u2026` : text;

  // 3. Call the TTS endpoint.
  try {
    const zai = await getZAI();
    const response = await zai.audio.tts.create({
      input: truncatedText,
      voice: "tongtong",
      speed: 1.0,
      response_format: "wav",
      stream: false,
    });

    const arrayBuffer = await response.arrayBuffer();
    const buffer = Buffer.from(new Uint8Array(arrayBuffer));

    return new NextResponse(buffer, {
      status: 200,
      headers: {
        "Content-Type": "audio/wav",
        "Content-Length": String(buffer.length),
        "Cache-Control": "no-cache",
      },
    });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Unknown error during text-to-speech.";
    return NextResponse.json({ success: false, error: message }, { status: 500 });
  }
}
