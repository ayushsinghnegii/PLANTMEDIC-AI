import ZAI from "z-ai-web-dev-sdk";

/**
 * Shared ZAI helpers for the PlantMedic API routes.
 *
 * The AI provider (ZAI / glm) rate-limits aggressive parallel calls — when a
 * diagnosis completes, the frontend fires explainable + treatment-plan +
 * spray-recommendation + medicine-comparator simultaneously, which frequently
 * triggers `429 Too many requests`. The plant-ai.ts VLM path already had its
 * own retry loop; these helpers give the lighter LLM routes the same
 * resilience so a transient 429 no longer floods the dev log with stack
 * traces and silently falls back to the deterministic copy.
 */

type ZAIInstance = Awaited<ReturnType<typeof ZAI.create>>;

let zaiInstancePromise: Promise<ZAIInstance> | null = null;

/** Lazily create and cache a single ZAI instance across all API routes. */
export async function getZAI(): Promise<ZAIInstance> {
  if (!zaiInstancePromise) {
    zaiInstancePromise = ZAI.create().catch((err) => {
      // Reset so the next request can retry.
      zaiInstancePromise = null;
      throw err;
    });
  }
  return zaiInstancePromise;
}

const TRANSIENT_HINTS = [
  "429",
  "rate limit",
  "too many requests",
  "500",
  "502",
  "503",
  "504",
  "timeout",
  "timed out",
  "network",
  "econnreset",
  "socket hang up",
  "fetch failed",
];

function isTransientError(err: unknown): boolean {
  const msg = (err instanceof Error ? err.message : String(err ?? "")).toLowerCase();
  return TRANSIENT_HINTS.some((h) => msg.includes(h));
}

interface RunWithRetryOptions {
  /** Human-readable label, e.g. "treatment-plan" — used in logs. */
  label: string;
  /** Max attempts including the first. Default 3. */
  maxAttempts?: number;
  /** Base backoff in ms; actual backoff = base * attempt. Default 1200. */
  baseBackoffMs?: number;
}

/**
 * Run an async LLM call with automatic retry on transient provider errors
 * (429 / 5xx / network). Non-transient errors (bad JSON, 4xx other than 429)
 * are returned immediately so the caller can fall back to deterministic copy
 * without spamming the log.
 *
 * Returns `{ ok: true, data }` on success, or `{ ok: false, error }` after all
 * retries are exhausted — callers should treat `ok: false` as a signal to use
 * the fallback string, NOT as a fatal error.
 */
export async function runWithRetry<T>(
  fn: (zai: ZAIInstance) => Promise<T>,
  opts: RunWithRetryOptions,
): Promise<{ ok: true; data: T } | { ok: false; error: string }> {
  const { label } = opts;
  const maxAttempts = opts.maxAttempts ?? 3;
  const baseBackoffMs = opts.baseBackoffMs ?? 1200;

  let lastError: unknown = null;

  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      const zai = await getZAI();
      const data = await fn(zai);
      return { ok: true, data };
    } catch (err) {
      lastError = err;
      const transient = isTransientError(err);
      const msg = err instanceof Error ? err.message : String(err ?? "");
      if (!transient || attempt === maxAttempts) {
        if (transient) {
          // Provider overload after all retries — degrade gracefully, log as
          // a warning (not an error) so the dev console isn't flooded.
          console.warn(
            `[${label}] AI provider rate-limited after ${attempt} attempt(s); using fallback. (last: ${msg})`,
          );
        } else {
          console.warn(`[${label}] AI call failed (non-transient): ${msg}`);
        }
        return { ok: false, error: msg };
      }
      const backoff = baseBackoffMs * attempt;
      console.warn(
        `[${label}] transient error on attempt ${attempt}/${maxAttempts}: ${msg} — retrying in ${backoff}ms`,
      );
      await new Promise((r) => setTimeout(r, backoff));
    }
  }

  const msg = lastError instanceof Error ? lastError.message : "unknown error";
  return { ok: false, error: msg };
}
