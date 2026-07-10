import { createClient } from "@/lib/supabase/server";
import { falConfigured, falRun, FalError, MODELS } from "@/lib/fal";
import { geminiConfigured, geminiSpeech, GeminiError } from "@/lib/gemini";
import { uploadMedia } from "@/lib/storage";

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

  if (!falConfigured() && !geminiConfigured()) {
    return Response.json(
      {
        error: "provider_not_configured",
        detail:
          "No voice provider configured. Add a free GEMINI_API_KEY (aistudio.google.com — no card needed) or a FAL_KEY, then redeploy.",
      },
      { status: 501 }
    );
  }

  const body = await req.json();
  const text: string = (body.text || "").slice(0, 2000);
  if (!text.trim()) {
    return Response.json({ error: "text required" }, { status: 400 });
  }

  try {
    if (falConfigured()) {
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
    }

    const { bytes, mimeType } = await geminiSpeech(text, body.voice || "Kore");
    const url = await uploadMedia(bytes, mimeType, `voice/${user.id}`);
    return Response.json({ url });
  } catch (e) {
    const status =
      e instanceof FalError || e instanceof GeminiError ? e.status : 500;
    return Response.json(
      { error: e instanceof Error ? e.message : "tts failed" },
      { status: status >= 400 && status < 600 ? status : 500 }
    );
  }
}
