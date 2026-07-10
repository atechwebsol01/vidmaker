import { createClient } from "@/lib/supabase/server";
import { falConfigured, falGet, FalError, notConfiguredResponse } from "@/lib/fal";

export const maxDuration = 30;

interface FalStatus {
  status: "IN_QUEUE" | "IN_PROGRESS" | "COMPLETED";
  queue_position?: number;
}

interface FalVideoResult {
  video?: { url: string };
  audio?: { url: string };
}

export async function POST(req: Request) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return Response.json({ error: "unauthorized" }, { status: 401 });
  if (!falConfigured()) return notConfiguredResponse("fal");

  const { status_url, response_url } = await req.json();
  if (!status_url) return Response.json({ error: "status_url required" }, { status: 400 });

  try {
    const status = await falGet<FalStatus>(status_url);
    if (status.status !== "COMPLETED") {
      return Response.json({
        status: status.status,
        queue_position: status.queue_position ?? null,
      });
    }
    const result = await falGet<FalVideoResult>(response_url);
    return Response.json({
      status: "COMPLETED",
      video_url: result.video?.url ?? null,
      audio_url: result.audio?.url ?? null,
    });
  } catch (e) {
    const status = e instanceof FalError ? e.status : 500;
    return Response.json(
      { error: e instanceof Error ? e.message : "poll failed" },
      { status: status >= 400 && status < 600 ? status : 500 }
    );
  }
}
