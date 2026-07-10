// Client-side helpers for talking to the generation API routes.

export class ApiError extends Error {
  setup: boolean;
  constructor(message: string, setup = false) {
    super(message);
    this.setup = setup;
  }
}

async function parseError(res: Response): Promise<never> {
  let msg = `Request failed (${res.status})`;
  let setup = false;
  try {
    const data = await res.json();
    if (data.detail) {
      msg = data.detail;
      setup = data.error === "provider_not_configured";
    } else if (data.error) {
      msg = data.error;
    }
  } catch {
    // keep default
  }
  throw new ApiError(msg, setup);
}

export async function generateImage(prompt: string): Promise<string> {
  const res = await fetch("/api/generate/image", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ prompt }),
  });
  if (!res.ok) await parseError(res);
  const data = await res.json();
  return data.url;
}

export async function generateVoice(text: string): Promise<string> {
  const res = await fetch("/api/generate/voice", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ text }),
  });
  if (!res.ok) await parseError(res);
  const data = await res.json();
  return data.url;
}

interface VideoJob {
  request_id: string;
  status_url: string;
  response_url: string;
}

export async function submitVideo(params: {
  mode: "t2v" | "i2v";
  prompt: string;
  image_url?: string;
  duration?: number;
}): Promise<VideoJob> {
  const res = await fetch("/api/generate/video", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(params),
  });
  if (!res.ok) await parseError(res);
  return res.json();
}

/** Poll a queued video job until it completes (or ~12 minutes elapse). */
export async function pollVideo(
  job: VideoJob,
  onTick?: (status: string, queuePos: number | null) => void
): Promise<string> {
  const deadline = Date.now() + 12 * 60 * 1000;
  while (Date.now() < deadline) {
    await new Promise((r) => setTimeout(r, 6000));
    const res = await fetch("/api/generate/status", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        status_url: job.status_url,
        response_url: job.response_url,
      }),
    });
    if (!res.ok) await parseError(res);
    const data = await res.json();
    if (data.status === "COMPLETED") {
      if (!data.video_url) throw new ApiError("The model returned no video.");
      return data.video_url;
    }
    onTick?.(data.status, data.queue_position ?? null);
  }
  throw new ApiError("Video generation timed out. Try again.");
}

export interface ScreenplayStreamHandlers {
  onDelta: (accumulated: string) => void;
  onDone: (screenplay: unknown) => void;
  onError: (message: string, setup?: boolean) => void;
}

export async function streamScreenplay(
  params: { idea: string; genre?: string; tone?: string; minutes?: number },
  handlers: ScreenplayStreamHandlers
) {
  const res = await fetch("/api/screenplay", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(params),
  });

  if (!res.ok || !res.body) {
    try {
      const data = await res.json();
      handlers.onError(
        data.detail || data.error || `Request failed (${res.status})`,
        data.error === "provider_not_configured"
      );
    } catch {
      handlers.onError(`Request failed (${res.status})`);
    }
    return;
  }

  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  let accumulated = "";

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });

    const events = buffer.split("\n\n");
    buffer = events.pop() ?? "";

    for (const evt of events) {
      const line = evt.trim();
      if (!line.startsWith("data: ")) continue;
      try {
        const payload = JSON.parse(line.slice(6));
        if (payload.delta) {
          accumulated += payload.delta;
          handlers.onDelta(accumulated);
        } else if (payload.done) {
          handlers.onDone(payload.screenplay);
        } else if (payload.error) {
          handlers.onError(payload.error);
        }
      } catch {
        // partial frame; ignore
      }
    }
  }
}
