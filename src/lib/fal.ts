// fal.ai provider layer — REST queue API, no SDK needed.
// Model IDs are env-overridable so new model generations can be adopted without code changes.

export const FAL_QUEUE = "https://queue.fal.run";
export const FAL_SYNC = "https://fal.run";

export const MODELS = {
  image: process.env.FAL_IMAGE_MODEL || "fal-ai/flux/dev",
  imageFast: process.env.FAL_IMAGE_FAST_MODEL || "fal-ai/flux/schnell",
  t2v:
    process.env.FAL_T2V_MODEL ||
    "fal-ai/kling-video/v2.1/standard/text-to-video",
  i2v:
    process.env.FAL_I2V_MODEL ||
    "fal-ai/kling-video/v2.1/standard/image-to-video",
  tts: process.env.FAL_TTS_MODEL || "fal-ai/elevenlabs/tts/turbo-v2.5",
};

export function falConfigured() {
  return Boolean(process.env.FAL_KEY);
}

function authHeaders() {
  return {
    Authorization: `Key ${process.env.FAL_KEY}`,
    "Content-Type": "application/json",
  };
}

export class FalError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

/** Run a model synchronously (fast models: images, TTS). */
export async function falRun<T>(model: string, input: object): Promise<T> {
  const res = await fetch(`${FAL_SYNC}/${model}`, {
    method: "POST",
    headers: authHeaders(),
    body: JSON.stringify(input),
  });
  if (!res.ok) {
    const text = await res.text();
    throw new FalError(`fal ${model} failed: ${text.slice(0, 400)}`, res.status);
  }
  return res.json();
}

export interface QueueSubmission {
  request_id: string;
  status_url: string;
  response_url: string;
}

/** Submit a long-running job (video) to the fal queue. */
export async function falSubmit(
  model: string,
  input: object
): Promise<QueueSubmission> {
  const res = await fetch(`${FAL_QUEUE}/${model}`, {
    method: "POST",
    headers: authHeaders(),
    body: JSON.stringify(input),
  });
  if (!res.ok) {
    const text = await res.text();
    throw new FalError(`fal ${model} submit failed: ${text.slice(0, 400)}`, res.status);
  }
  const data = await res.json();
  return {
    request_id: data.request_id,
    status_url: data.status_url,
    response_url: data.response_url,
  };
}

/** Guard: only allow polling URLs that live on the fal queue host. */
export function assertFalUrl(url: string) {
  const parsed = new URL(url);
  if (parsed.origin !== FAL_QUEUE) {
    throw new FalError("Invalid poll URL", 400);
  }
}

export async function falGet<T>(url: string): Promise<T> {
  assertFalUrl(url);
  const res = await fetch(url, { headers: authHeaders(), cache: "no-store" });
  if (!res.ok) {
    const text = await res.text();
    throw new FalError(`fal poll failed: ${text.slice(0, 400)}`, res.status);
  }
  return res.json();
}

export function notConfiguredResponse(provider: "fal" | "anthropic") {
  const detail =
    provider === "fal"
      ? "Add FAL_KEY to your environment to unlock image, video, and voice generation. Get a key at https://fal.ai/dashboard/keys"
      : "Add ANTHROPIC_API_KEY to your environment to unlock the screenplay engine. Get a key at https://console.anthropic.com";
  return Response.json({ error: "provider_not_configured", detail }, { status: 501 });
}
