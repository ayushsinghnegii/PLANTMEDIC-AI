import ZAI from "z-ai-web-dev-sdk";

import type { DetectionResult } from "./types";

// Module-level singleton (local to this module). ZAI.create() loads config /
// credentials lazily; cache the promise so repeated requests don't pay the
// init cost. We derive the instance type from the static factory because ZAI
// has a private constructor (InstanceType<typeof ZAI> cannot be used).
type ZAIInstance = Awaited<ReturnType<typeof ZAI.create>>;

let zaiInstancePromise: Promise<ZAIInstance> | null = null;

async function getZAI(): Promise<ZAIInstance> {
  if (!zaiInstancePromise) {
    zaiInstancePromise = ZAI.create();
  }
  return zaiInstancePromise;
}

const SYSTEM_PROMPT = `You are PlantMedic's AI Plant Doctor, a friendly expert plant pathologist. Answer the user's follow-up question concisely (max ~180 words), practically, in plain language. If a diagnosis context is provided, ground your answer in it. If a plant photo is attached, look at it carefully and refer to what you actually see — the lesions, spots, discolouration, edges, or affected areas — so your answer is specific to THIS leaf, not generic. If the user points at something in the photo (e.g. "this dark spot"), identify and explain that exact feature. If the user writes in Hindi or Hinglish, reply in the same style. Be honest about uncertainty. Never recommend unsafe chemical use on edible crops within their pre-harvest interval.`;

/** Cap conversation history to the last N messages to keep token cost bounded. */
const MAX_HISTORY_MESSAGES = 6;

/** Hard cap on a single user question length (defence-in-depth; route also enforces). */
const MAX_QUESTION_CHARS = 2000;

/** Hard cap on an image data URL (~8 MB base64 payload). */
const MAX_IMAGE_BYTES = 8 * 1024 * 1024;

type ChatRole = "user" | "assistant";

interface TextChatMessage {
  role: "system" | "user" | "assistant";
  content: string;
}

// A vision user message uses the multi-part content shape.
type VisionContentPart =
  | { type: "text"; text: string }
  | { type: "image_url"; image_url: { url: string } };

interface VisionChatMessage {
  role: "system" | "user" | "assistant";
  content: string | VisionContentPart[];
}

/**
 * Build a compact, line-delimited context block from a DetectionResult.
 * Intentionally avoids dumping the full object — keeps the system message small
 * and focused on what the doctor actually needs to answer follow-ups.
 */
function buildDiagnosisContext(d: DetectionResult): string {
  const lines: string[] = [
    `plantType: ${d.plantType}`,
    `diseaseName: ${d.diseaseName}`,
    `severity: ${d.severity}`,
    `confidence: ${d.confidence}%`,
  ];
  if (d.cause && d.cause.trim().length > 0) {
    lines.push(`cause: ${d.cause.trim()}`);
  }
  if (d.shortSummary && d.shortSummary.trim().length > 0) {
    lines.push(`shortSummary: ${d.shortSummary.trim()}`);
  }
  if (Array.isArray(d.symptoms) && d.symptoms.length > 0) {
    lines.push(`visibleSymptoms: ${d.symptoms.join("; ")}`);
  }
  if (!d.isPlant && d.notPlantReason) {
    lines.push(`notPlantReason: ${d.notPlantReason.trim()}`);
  }
  return lines.join("\n");
}

/** Validate & normalise an image data URL; returns null if unusable. */
function normaliseImage(image: unknown): string | null {
  if (typeof image !== "string") return null;
  const trimmed = image.trim();
  if (!trimmed.startsWith("data:image/")) return null;
  const commaIdx = trimmed.indexOf(",");
  if (commaIdx === -1) return null;
  const payload = trimmed.slice(commaIdx + 1);
  if (payload.length === 0) return null;
  // Base64 payload size guard (defence-in-depth; route also enforces).
  if (payload.length > MAX_IMAGE_BYTES) return null;
  return trimmed;
}

/** Extract a plain-text answer from either a text or vision completion. */
function extractAnswer(raw: unknown): string {
  if (!raw) return "";
  if (typeof raw === "string") return raw.trim();
  if (Array.isArray(raw)) {
    return raw
      .map((part: { text?: string }) =>
        typeof part?.text === "string" ? part.text : "",
      )
      .join("")
      .trim();
  }
  return "";
}

type HistoryTurn = { role: "user" | "assistant"; content: string };

/** Validate & cap the rolling chat history. */
function buildTrimmedHistory(history?: HistoryTurn[]): {
  role: ChatRole;
  content: string;
}[] {
  const out: { role: ChatRole; content: string }[] = [];
  if (history && Array.isArray(history) && history.length > 0) {
    const recent = history.slice(-MAX_HISTORY_MESSAGES);
    for (const turn of recent) {
      if (
        turn &&
        typeof turn === "object" &&
        (turn.role === "user" || turn.role === "assistant") &&
        typeof turn.content === "string" &&
        turn.content.length > 0
      ) {
        out.push({ role: turn.role as ChatRole, content: turn.content });
      }
    }
  }
  return out;
}

/**
 * Build the messages array + a flag for which model path to use (vision vs text).
 * Shared by both the streaming and non-streaming callers so their behaviour
 * stays identical.
 */
function buildDoctorMessages(
  question: string,
  diagnosis: DetectionResult | null,
  history: { role: ChatRole; content: string }[],
  image: string | null,
):
  | { kind: "vision"; messages: VisionChatMessage[] }
  | { kind: "text"; messages: TextChatMessage[] } {
  const safeQuestion = question.slice(0, MAX_QUESTION_CHARS);

  if (image) {
    const systemContent = diagnosis
      ? `${SYSTEM_PROMPT}\n\nDiagnosis context (use this to ground your answer):\n${buildDiagnosisContext(diagnosis)}`
      : SYSTEM_PROMPT;
    const messages: VisionChatMessage[] = [
      { role: "system", content: systemContent },
      ...history.map((m) => ({ role: m.role, content: m.content })),
      {
        role: "user",
        content: [
          {
            type: "text",
            text: `${safeQuestion}\n\n(The attached photo is the plant leaf the user is asking about. Examine it and answer specifically based on what you see.)`,
          },
          { type: "image_url", image_url: { url: image } },
        ],
      },
    ];
    return { kind: "vision", messages };
  }

  const systemContent = diagnosis
    ? `${SYSTEM_PROMPT}\n\nNOTE: No plant photo is attached to this message — answer using the diagnosis context below only. Do NOT claim to see or describe specific visual features you cannot actually see; if the user asks about something only visible in a photo, tell them to scan/upload the leaf first.\n\nDiagnosis context (use this to ground your answer):\n${buildDiagnosisContext(diagnosis)}`
    : `${SYSTEM_PROMPT}\n\nNOTE: No plant photo is attached to this message. If the user asks about something only visible in a photo, ask them to scan or upload the leaf first.`;
  const messages: TextChatMessage[] = [
    { role: "system", content: systemContent },
    ...history.map((m) => ({ role: m.role, content: m.content })),
    { role: "user", content: safeQuestion },
  ];
  return { kind: "text", messages };
}

/**
 * Parse ONE upstream SSE event block (the text between two `\n\n` boundaries)
 * and return the delta content string it carries, or null if it carries no
 * content (e.g. role-only deltas, usage events, or [DONE]).
 *
 * Upstream events look like:
 *   data: {"choices":[{"delta":{"content":"Hello"}}]}
 *   data: {"choices":[{"delta":{"content":" world"}}]}
 *   data: [DONE]
 */
function parseUpstreamSseEvent(block: string): string | null {
  // An event block is one or more lines; we only care about `data:` lines.
  const lines = block.split("\n");
  for (const line of lines) {
    const trimmed = line.trimStart();
    if (!trimmed.startsWith("data:")) continue;
    const payload = trimmed.slice(5).trim();
    if (payload.length === 0) continue;
    if (payload === "[DONE]") return null; // sentinel — caller handles via stream end
    try {
      const obj = JSON.parse(payload) as {
        choices?: Array<{
          delta?: { content?: string };
          message?: { content?: string | Array<{ text?: string }> };
        }>;
      };
      // Streaming deltas:
      const deltaContent = obj?.choices?.[0]?.delta?.content;
      if (typeof deltaContent === "string" && deltaContent.length > 0) {
        return deltaContent;
      }
      // Some upstreams send the full message object instead of deltas — extract.
      const msgContent = obj?.choices?.[0]?.message?.content;
      if (typeof msgContent === "string" && msgContent.length > 0) {
        return msgContent;
      }
      if (Array.isArray(msgContent)) {
        const joined = msgContent
          .map((p) => (typeof p?.text === "string" ? p.text : ""))
          .join("");
        if (joined.length > 0) return joined;
      }
    } catch {
      // Not valid JSON — ignore this event.
    }
  }
  return null;
}

/** Encode a normalized SSE event for the client: `data: {"content":"X"}\n\n`. */
function encodeClientEvent(obj: { content: string } | { error: string }): Uint8Array {
  return new TextEncoder().encode(`data: ${JSON.stringify(obj)}\n\n`);
}

/**
 * Ask the AI Plant Doctor a follow-up question, optionally grounded in a
 * prior diagnosis, a rolling chat history, and the actual plant photo — and
 * return the answer as a STREAM of normalized SSE events for token-by-token
 * rendering.
 *
 * The returned ReadableStream emits lines like:
 *   data: {"content":"Hello"}
 *   data: {"content":" world"}
 *   data: [DONE]
 * or, on error:
 *   data: {"error":"..."}
 *
 * When an image data URL is supplied, the vision model is used so the doctor
 * can SEE the leaf. When no image is supplied, the text model is used with
 * an honest "no photo attached" system note.
 *
 * @throws Error if the SDK call fails before streaming can begin.
 */
export async function askPlantDoctorStream(
  question: string,
  diagnosis: DetectionResult | null,
  history?: HistoryTurn[],
  image?: string | null,
): Promise<ReadableStream<Uint8Array>> {
  const zai = await getZAI();
  const safeImage = normaliseImage(image);
  const trimmedHistory = buildTrimmedHistory(history);
  const built = buildDoctorMessages(
    question,
    diagnosis,
    trimmedHistory,
    safeImage,
  );

  // Kick off the upstream call with stream:true. The SDK returns either a
  // ReadableStream<Uint8Array> (when the upstream honours SSE) or a parsed
  // JSON object (fallback when it doesn't). We normalise both to a stream of
  // `data: {"content":"..."}` events so the client has one simple contract.
  const upstream: unknown = built.kind === "vision"
    ? await zai.chat.completions.createVision({
        model: "glm-4.6v",
        messages: built.messages,
        thinking: { type: "disabled" },
        stream: true,
      })
    : await zai.chat.completions.create({
        messages: built.messages,
        thinking: { type: "disabled" },
        stream: true,
      });

  // --- JSON fallback: upstream didn't stream, so emit the full answer as one event ---
  if (
    upstream == null ||
    typeof (upstream as ReadableStream<Uint8Array>).getReader !== "function"
  ) {
    const answer = extractAnswer(
      (upstream as { choices?: Array<{ message?: { content?: unknown } }> })
        ?.choices?.[0]?.message?.content,
    );
    return new ReadableStream<Uint8Array>({
      start(controller) {
        if (answer.length > 0) {
          controller.enqueue(encodeClientEvent({ content: answer }));
        } else {
          controller.enqueue(
            encodeClientEvent({
              error: "The model returned an empty response.",
            }),
          );
        }
        controller.enqueue(new TextEncoder().encode("data: [DONE]\n\n"));
        controller.close();
      },
    });
  }

  // --- SSE path: parse upstream events and re-emit normalized content events ---
  const reader = (upstream as ReadableStream<Uint8Array>).getReader();
  const decoder = new TextDecoder();

  return new ReadableStream<Uint8Array>({
    async start(controller) {
      let buffer = "";
      let emittedAny = false;
      try {
        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          buffer += decoder.decode(value, { stream: true });
          // SSE events are separated by a blank line (\n\n).
          let sepIdx: number;
          while ((sepIdx = buffer.indexOf("\n\n")) !== -1) {
            const block = buffer.slice(0, sepIdx);
            buffer = buffer.slice(sepIdx + 2);
            const content = parseUpstreamSseEvent(block);
            if (content) {
              controller.enqueue(encodeClientEvent({ content }));
              emittedAny = true;
            }
          }
        }
        // Flush any trailing event.
        if (buffer.trim().length > 0) {
          const content = parseUpstreamSseEvent(buffer);
          if (content) {
            controller.enqueue(encodeClientEvent({ content }));
            emittedAny = true;
          }
        }
        if (!emittedAny) {
          controller.enqueue(
            encodeClientEvent({
              error: "The model returned an empty response.",
            }),
          );
        }
        controller.enqueue(new TextEncoder().encode("data: [DONE]\n\n"));
        controller.close();
      } catch (err) {
        const message =
          err instanceof Error ? err.message : "Stream failed mid-response.";
        try {
          controller.enqueue(encodeClientEvent({ error: message }));
          controller.enqueue(new TextEncoder().encode("data: [DONE]\n\n"));
        } catch {
          /* controller may be errored already */
        }
        controller.close();
      } finally {
        try {
          reader.releaseLock();
        } catch {
          /* noop */
        }
      }
    },
    cancel() {
      try {
        reader.cancel();
      } catch {
        /* noop */
      }
    },
  });
}

/**
 * Non-streaming variant. Kept as a fallback / for any future non-streaming
 * callers. The streaming route (askPlantDoctorStream) is the primary path.
 */
export async function askPlantDoctor(
  question: string,
  diagnosis: DetectionResult | null,
  history?: HistoryTurn[],
  image?: string | null,
): Promise<string> {
  try {
    const zai = await getZAI();
    const safeImage = normaliseImage(image);
    const trimmedHistory = buildTrimmedHistory(history);
    const built = buildDoctorMessages(
      question,
      diagnosis,
      trimmedHistory,
      safeImage,
    );

    let completion: unknown;
    if (built.kind === "vision") {
      completion = await zai.chat.completions.createVision({
        model: "glm-4.6v",
        messages: built.messages,
        thinking: { type: "disabled" },
      });
    } else {
      completion = await zai.chat.completions.create({
        messages: built.messages,
        thinking: { type: "disabled" },
      });
    }

    const answer = extractAnswer(
      (completion as { choices?: Array<{ message?: { content?: unknown } }> })
        ?.choices?.[0]?.message?.content,
    );
    if (answer.length === 0) {
      throw new Error("The model returned an empty response.");
    }
    return answer;
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Unknown error during plant-doctor chat.";
    throw new Error(`Plant doctor failed: ${message}`);
  }
}
