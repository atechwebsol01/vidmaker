// Gemini provider — Google AI Studio free tier friendly.
// Every model ID is env-overridable so newer generations can be adopted without code changes.

const BASE = "https://generativelanguage.googleapis.com/v1beta";

export const GEMINI_MODELS = {
  // Rolling alias — survives Google's model retirements.
  text: process.env.GEMINI_TEXT_MODEL || "gemini-flash-latest",
  // Fallback when the primary text model is overloaded (503s are common on free tier).
  textFallback: process.env.GEMINI_TEXT_FALLBACK_MODEL || "gemini-flash-lite-latest",
  image: process.env.GEMINI_IMAGE_MODEL || "gemini-3.1-flash-image",
  tts: process.env.GEMINI_TTS_MODEL || "gemini-2.5-flash-preview-tts",
};

export function geminiConfigured() {
  return Boolean(process.env.GEMINI_API_KEY);
}

export class GeminiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

interface GeminiPart {
  text?: string;
  inlineData?: { mimeType: string; data: string };
}

interface GeminiResponse {
  candidates?: { content?: { parts?: GeminiPart[] }; finishReason?: string }[];
}

async function generateContent(
  model: string,
  body: object
): Promise<GeminiResponse> {
  const res = await fetch(`${BASE}/models/${model}:generateContent`, {
    method: "POST",
    headers: {
      "x-goog-api-key": process.env.GEMINI_API_KEY!,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(body),
  });
  if (!res.ok) {
    const text = await res.text();
    throw new GeminiError(
      `Gemini ${model} failed: ${text.slice(0, 400)}`,
      res.status
    );
  }
  return res.json();
}

function firstText(r: GeminiResponse): string {
  return (
    r.candidates?.[0]?.content?.parts
      ?.map((p) => p.text ?? "")
      .join("") ?? ""
  );
}

function firstInline(r: GeminiResponse): { mimeType: string; data: string } | null {
  for (const p of r.candidates?.[0]?.content?.parts ?? []) {
    if (p.inlineData?.data) return p.inlineData;
  }
  return null;
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/**
 * Free-tier resilient text call: retry the primary model on 503/429,
 * then drop to the lighter fallback model.
 */
async function generateTextResilient(body: object): Promise<GeminiResponse> {
  const attempts: { model: string; delayMs: number }[] = [
    { model: GEMINI_MODELS.text, delayMs: 0 },
    { model: GEMINI_MODELS.text, delayMs: 5000 },
    { model: GEMINI_MODELS.textFallback, delayMs: 2000 },
    { model: GEMINI_MODELS.textFallback, delayMs: 15000 },
  ];
  let lastError: unknown = null;
  for (const attempt of attempts) {
    if (attempt.delayMs) await sleep(attempt.delayMs);
    try {
      return await generateContent(attempt.model, body);
    } catch (e) {
      lastError = e;
      const retryable =
        e instanceof GeminiError && (e.status === 503 || e.status === 429);
      if (!retryable) throw e;
    }
  }
  throw lastError;
}

/** Generate a JSON document (screenplay). Returns the parsed object. */
export async function geminiJson(
  system: string,
  prompt: string
): Promise<unknown> {
  const r = await generateTextResilient({
    systemInstruction: { parts: [{ text: system }] },
    contents: [{ role: "user", parts: [{ text: prompt }] }],
    generationConfig: {
      responseMimeType: "application/json",
      maxOutputTokens: 32000,
    },
  });
  const text = firstText(r);
  if (!text) throw new GeminiError("Gemini returned no text", 502);
  // Tolerate accidental code fences
  const cleaned = text.replace(/^```(?:json)?\s*/i, "").replace(/```\s*$/, "");
  return JSON.parse(cleaned);
}

/** Generate an image. Returns raw bytes + mime type. */
export async function geminiImage(
  prompt: string
): Promise<{ bytes: Buffer; mimeType: string }> {
  const request = (withAspect: boolean) =>
    generateContent(GEMINI_MODELS.image, {
      contents: [{ role: "user", parts: [{ text: prompt }] }],
      generationConfig: {
        responseModalities: ["IMAGE"],
        ...(withAspect ? { imageConfig: { aspectRatio: "16:9" } } : {}),
      },
    });

  let r: GeminiResponse;
  try {
    r = await request(true);
  } catch (e) {
    // Older API versions reject imageConfig — retry without it.
    if (e instanceof GeminiError && e.status === 400) {
      r = await request(false);
    } else {
      throw e;
    }
  }
  const inline = firstInline(r);
  if (!inline) throw new GeminiError("Gemini returned no image", 502);
  return {
    bytes: Buffer.from(inline.data, "base64"),
    mimeType: inline.mimeType || "image/png",
  };
}

/** Wrap raw 16-bit PCM in a WAV container. */
function pcmToWav(pcm: Buffer, sampleRate: number): Buffer {
  const header = Buffer.alloc(44);
  header.write("RIFF", 0);
  header.writeUInt32LE(36 + pcm.length, 4);
  header.write("WAVE", 8);
  header.write("fmt ", 12);
  header.writeUInt32LE(16, 16); // fmt chunk size
  header.writeUInt16LE(1, 20); // PCM
  header.writeUInt16LE(1, 22); // mono
  header.writeUInt32LE(sampleRate, 24);
  header.writeUInt32LE(sampleRate * 2, 28); // byte rate
  header.writeUInt16LE(2, 32); // block align
  header.writeUInt16LE(16, 34); // bits per sample
  header.write("data", 36);
  header.writeUInt32LE(pcm.length, 40);
  return Buffer.concat([header, pcm]);
}

/** Generate speech. Returns a playable WAV file. */
export async function geminiSpeech(
  text: string,
  voiceName = "Kore"
): Promise<{ bytes: Buffer; mimeType: string }> {
  const r = await generateContent(GEMINI_MODELS.tts, {
    contents: [{ role: "user", parts: [{ text }] }],
    generationConfig: {
      responseModalities: ["AUDIO"],
      speechConfig: {
        voiceConfig: { prebuiltVoiceConfig: { voiceName } },
      },
    },
  });
  const inline = firstInline(r);
  if (!inline) throw new GeminiError("Gemini returned no audio", 502);
  const pcm = Buffer.from(inline.data, "base64");
  // mimeType like "audio/L16;codec=pcm;rate=24000"
  const rateMatch = /rate=(\d+)/.exec(inline.mimeType || "");
  const rate = rateMatch ? Number(rateMatch[1]) : 24000;
  if ((inline.mimeType || "").includes("wav")) {
    return { bytes: pcm, mimeType: "audio/wav" };
  }
  return { bytes: pcmToWav(pcm, rate), mimeType: "audio/wav" };
}
