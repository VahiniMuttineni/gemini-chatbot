import { createGoogleGenerativeAI } from "@ai-sdk/google";
import { experimental_wrapLanguageModel as wrapLanguageModel } from "ai";

import { customMiddleware } from "./custom-middleware";

const PRIMARY_MODEL = "gemini-3.1-flash-lite";
const FALLBACK_MODELS = [
  "gemini-3.1-flash-lite",
  "gemini-3.5-flash-lite",
  "gemini-3.1-flash-lite-preview",
  "gemini-flash-lite-latest",
] as const;

const HEADER_TIMEOUT_MS = 10_000;
const RETRYABLE_STATUS_CODES = new Set([429, 500, 502, 503, 504]);

/**
 * Attach Google's documented fallback thoughtSignature to replayed functionCall
 * parts because @ai-sdk/google@0.0.51 omits thought signatures on multi-step tool calls.
 */
function withThoughtSignatures(body: BodyInit | null | undefined): BodyInit | null | undefined {
  if (typeof body !== "string") return body;

  try {
    const payload = JSON.parse(body);
    if (!Array.isArray(payload.contents)) return body;

    let modified = false;
    for (const content of payload.contents) {
      if (!Array.isArray(content?.parts)) continue;
      for (const part of content.parts) {
        if (
          part?.functionCall &&
          !part.thoughtSignature &&
          !part.thought_signature
        ) {
          part.thoughtSignature = "skip_thought_signature_validator";
          modified = true;
        }
      }
    }

    return modified ? JSON.stringify(payload) : body;
  } catch {
    return body;
  }
}

function buildAttemptSignal(callerSignal?: AbortSignal | null): AbortSignal {
  const timeoutSignal = AbortSignal.timeout(HEADER_TIMEOUT_MS);
  if (callerSignal && typeof AbortSignal.any === "function") {
    return AbortSignal.any([callerSignal, timeoutSignal]);
  }
  return timeoutSignal;
}

function getCandidateUrls(rawUrl: string): string[] {
  const match = rawUrl.match(/\/models\/([^:/?]+)/);
  if (!match) return [rawUrl];

  const requestedModel = match[1];
  const candidates = [
    requestedModel,
    ...FALLBACK_MODELS.filter((m) => m !== requestedModel),
  ];

  return candidates.map((model) =>
    rawUrl.replace(`/models/${requestedModel}`, `/models/${model}`),
  );
}

/**
 * Wraps fetch to inject fallback thought signatures and immediately fail over
 * across fast Flash-Lite models on 429/5xx or stalled response headers.
 */
const fetchWithGeminiCompat: typeof fetch = async (input, init) => {
  const rawUrl =
    typeof input === "string"
      ? input
      : input instanceof Request
        ? input.url
        : input.toString();
  const body = withThoughtSignatures(init?.body);
  const candidateUrls = getCandidateUrls(rawUrl);

  let lastResponse: Response | undefined;
  let lastError: unknown;

  for (const url of candidateUrls) {
    if (init?.signal?.aborted) {
      throw init.signal.reason ?? new DOMException("Aborted", "AbortError");
    }

    try {
      const response = await fetch(url, {
        ...init,
        body,
        signal: buildAttemptSignal(init?.signal),
      });

      if (!RETRYABLE_STATUS_CODES.has(response.status)) {
        return response;
      }

      lastResponse = response;
      await response.body?.cancel().catch(() => {});
    } catch (error) {
      if (init?.signal?.aborted) throw error;
      lastError = error;
    }
  }

  if (lastResponse) return lastResponse;
  throw lastError;
};

const google = createGoogleGenerativeAI({
  fetch: fetchWithGeminiCompat,
});

export const geminiFlashModel = wrapLanguageModel({
  model: google(PRIMARY_MODEL),
  middleware: customMiddleware,
});

// Reuse the fast Flash-Lite configuration because legacy 2.5-pro is unavailable
// to new keys and 3.5-flash / 3.8-flash frequently stall or hit low free-tier caps.
export const geminiProModel = geminiFlashModel;
