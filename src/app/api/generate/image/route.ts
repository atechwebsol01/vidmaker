import { createClient } from "@/lib/supabase/server";
import { falConfigured, falRun, MODELS } from "@/lib/fal";
import { geminiConfigured, geminiImage } from "@/lib/gemini";
import { pollinationsImage } from "@/lib/free-image";
import { uploadMedia } from "@/lib/storage";

export const maxDuration = 120;

interface FluxOutput {
  images: { url: string; width: number; height: number }[];
}

// Provider ladder: fal (premium) → Gemini (if the account has image quota)
// → pollinations (keyless, always available). Storyboarding never dead-ends.
export async function POST(req: Request) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return Response.json({ error: "unauthorized" }, { status: 401 });

  const body = await req.json();
  const prompt: string = (body.prompt || "").slice(0, 2500);
  if (!prompt.trim()) {
    return Response.json({ error: "prompt required" }, { status: 400 });
  }

  const errors: string[] = [];

  if (falConfigured()) {
    try {
      const fast: boolean = Boolean(body.fast);
      const out = await falRun<FluxOutput>(fast ? MODELS.imageFast : MODELS.image, {
        prompt,
        image_size: body.aspect === "square" ? "square_hd" : "landscape_16_9",
        num_images: 1,
        enable_safety_checker: true,
      });
      if (out.images?.[0]?.url) return Response.json({ url: out.images[0].url });
      errors.push("fal returned no image");
    } catch (e) {
      errors.push(e instanceof Error ? e.message : "fal failed");
    }
  }

  if (geminiConfigured()) {
    try {
      const { bytes, mimeType } = await geminiImage(
        `Cinematic 16:9 film frame. ${prompt}`
      );
      const url = await uploadMedia(bytes, mimeType, `frames/${user.id}`);
      return Response.json({ url });
    } catch (e) {
      errors.push(e instanceof Error ? e.message.slice(0, 200) : "gemini failed");
    }
  }

  try {
    const { bytes, mimeType } = await pollinationsImage(
      `Cinematic 16:9 film frame, professional cinematography. ${prompt}`
    );
    const url = await uploadMedia(bytes, mimeType, `frames/${user.id}`);
    return Response.json({ url });
  } catch (e) {
    errors.push(e instanceof Error ? e.message : "free image service failed");
  }

  return Response.json(
    { error: `All image providers failed: ${errors.join(" | ").slice(0, 500)}` },
    { status: 502 }
  );
}
