import { createClient } from "@/lib/supabase/server";
import { falConfigured, falSubmit, FalError, MODELS } from "@/lib/fal";

export const maxDuration = 60;

export async function POST(req: Request) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return Response.json({ error: "unauthorized" }, { status: 401 });
  if (!falConfigured()) {
    return Response.json(
      {
        error: "provider_not_configured",
        detail:
          "Video generation needs a FAL_KEY (pay-per-clip — no free video API exists anywhere yet). Your film still works free: frames + voice play as a full movie in the Screening Room.",
      },
      { status: 501 }
    );
  }

  const body = await req.json();
  const mode: "t2v" | "i2v" = body.mode === "i2v" ? "i2v" : "t2v";
  const prompt: string = (body.prompt || "").slice(0, 2500);
  if (!prompt.trim()) {
    return Response.json({ error: "prompt required" }, { status: 400 });
  }

  const duration = Math.min(Math.max(Number(body.duration) || 5, 5), 10);

  try {
    let submission;
    if (mode === "i2v") {
      const imageUrl: string = body.image_url;
      if (!imageUrl || !/^https:\/\//.test(imageUrl)) {
        return Response.json({ error: "image_url required for image-to-video" }, { status: 400 });
      }
      submission = await falSubmit(MODELS.i2v, {
        prompt,
        image_url: imageUrl,
        duration: String(duration),
        aspect_ratio: "16:9",
      });
    } else {
      submission = await falSubmit(MODELS.t2v, {
        prompt,
        duration: String(duration),
        aspect_ratio: "16:9",
      });
    }
    return Response.json(submission);
  } catch (e) {
    const status = e instanceof FalError ? e.status : 500;
    return Response.json(
      { error: e instanceof Error ? e.message : "submit failed" },
      { status: status >= 400 && status < 600 ? status : 500 }
    );
  }
}
