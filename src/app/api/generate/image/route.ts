import { createClient } from "@/lib/supabase/server";
import { falConfigured, falRun, FalError, MODELS, notConfiguredResponse } from "@/lib/fal";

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
  if (!falConfigured()) return notConfiguredResponse("fal");

  const body = await req.json();
  const prompt: string = (body.prompt || "").slice(0, 2500);
  if (!prompt.trim()) {
    return Response.json({ error: "prompt required" }, { status: 400 });
  }
  const fast: boolean = Boolean(body.fast);

  try {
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
  } catch (e) {
    const status = e instanceof FalError ? e.status : 500;
    return Response.json(
      { error: e instanceof Error ? e.message : "generation failed" },
      { status: status >= 400 && status < 600 ? status : 500 }
    );
  }
}
