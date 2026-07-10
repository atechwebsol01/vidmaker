import { createClient } from "@/lib/supabase/server";
import { falConfigured, falRun, FalError, MODELS } from "@/lib/fal";
import { geminiConfigured, geminiImage, GeminiError } from "@/lib/gemini";
import { uploadMedia } from "@/lib/storage";

export const maxDuration = 120;

interface FluxOutput {
  images: { url: string; width: number; height: number }[];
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
          "No image provider configured. Add a free GEMINI_API_KEY (aistudio.google.com — no card needed) or a FAL_KEY, then redeploy.",
      },
      { status: 501 }
    );
  }

  const body = await req.json();
  const prompt: string = (body.prompt || "").slice(0, 2500);
  if (!prompt.trim()) {
    return Response.json({ error: "prompt required" }, { status: 400 });
  }

  try {
    if (falConfigured()) {
      const fast: boolean = Boolean(body.fast);
      const out = await falRun<FluxOutput>(fast ? MODELS.imageFast : MODELS.image, {
        prompt,
        image_size: body.aspect === "square" ? "square_hd" : "landscape_16_9",
        num_images: 1,
        enable_safety_checker: true,
      });
      const image = out.images?.[0];
      if (!image?.url) {
        return Response.json({ error: "no image returned" }, { status: 502 });
      }
      return Response.json({ url: image.url });
    }

    // Gemini free tier path — bytes come back inline; persist to Supabase Storage.
    const { bytes, mimeType } = await geminiImage(
      `Cinematic 16:9 film frame. ${prompt}`
    );
    const url = await uploadMedia(bytes, mimeType, `frames/${user.id}`);
    return Response.json({ url });
  } catch (e) {
    const status =
      e instanceof FalError || e instanceof GeminiError ? e.status : 500;
    return Response.json(
      { error: e instanceof Error ? e.message : "generation failed" },
      { status: status >= 400 && status < 600 ? status : 500 }
    );
  }
}
