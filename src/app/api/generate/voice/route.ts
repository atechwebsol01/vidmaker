import { createClient } from "@/lib/supabase/server";
import { falConfigured, falRun, FalError, MODELS, notConfiguredResponse } from "@/lib/fal";

export const maxDuration = 120;

interface TtsOutput {
  audio: { url: string };
}

export async function POST(req: Request) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return Response.json({ error: "unauthorized" }, { status: 401 });
  if (!falConfigured()) return notConfiguredResponse("fal");

  const body = await req.json();
  const text: string = (body.text || "").slice(0, 2000);
  if (!text.trim()) {
    return Response.json({ error: "text required" }, { status: 400 });
  }

  try {
    const out = await falRun<TtsOutput>(MODELS.tts, {
      text,
      voice: body.voice || "Rachel",
      stability: 0.5,
      similarity_boost: 0.75,
    });
    if (!out.audio?.url) {
      return Response.json({ error: "no audio returned" }, { status: 502 });
    }
    return Response.json({ url: out.audio.url });
  } catch (e) {
    const status = e instanceof FalError ? e.status : 500;
    return Response.json(
      { error: e instanceof Error ? e.message : "tts failed" },
      { status: status >= 400 && status < 600 ? status : 500 }
    );
  }
}
