import Anthropic from "@anthropic-ai/sdk";
import { createClient } from "@/lib/supabase/server";
import { geminiConfigured, geminiJson } from "@/lib/gemini";
import type { Screenplay } from "@/lib/types";

export const maxDuration = 300;

const SCREENPLAY_SCHEMA = {
  type: "object",
  additionalProperties: false,
  required: ["title", "logline", "genre", "tone", "treatment", "visual_style", "scenes"],
  properties: {
    title: { type: "string", description: "Evocative film title, 1-5 words" },
    logline: { type: "string", description: "One-sentence hook" },
    genre: { type: "string" },
    tone: { type: "string" },
    treatment: {
      type: "string",
      description: "A 2-3 paragraph treatment covering the arc of the film",
    },
    visual_style: {
      type: "string",
      description:
        "The film's consistent visual grammar: film stock, palette, lighting, lensing, era. Every image prompt must inherit this.",
    },
    scenes: {
      type: "array",
      items: {
        type: "object",
        additionalProperties: false,
        required: ["number", "title", "setting", "time_of_day", "description", "shots"],
        properties: {
          number: { type: "integer" },
          title: { type: "string" },
          setting: { type: "string", description: "INT./EXT. location" },
          time_of_day: { type: "string" },
          description: { type: "string" },
          shots: {
            type: "array",
            items: {
              type: "object",
              additionalProperties: false,
              required: [
                "description",
                "camera",
                "duration_seconds",
                "dialogue",
                "narration",
                "image_prompt",
                "video_prompt",
              ],
              properties: {
                description: { type: "string", description: "What happens in this shot" },
                camera: {
                  type: "string",
                  description: "Shot type + movement, e.g. 'Slow dolly-in, medium close-up'",
                },
                duration_seconds: { type: "integer", description: "5 or 10" },
                dialogue: {
                  type: ["string", "null"],
                  description: "Spoken line in this shot, or null",
                },
                narration: {
                  type: ["string", "null"],
                  description: "Voiceover narration for this shot, or null",
                },
                image_prompt: {
                  type: "string",
                  description:
                    "Complete, self-contained text-to-image prompt for the storyboard frame. Must embed the film's visual style, characters' consistent appearance, cinematic 16:9 framing.",
                },
                video_prompt: {
                  type: "string",
                  description:
                    "Motion prompt for animating this frame: subject movement, camera movement, atmosphere. Present tense.",
                },
              },
            },
          },
        },
      },
    },
  },
} as const;

const SYSTEM = `You are the head of development at a prestige film studio, an award-winning screenwriter and cinematographer in one. You turn a raw idea into a production-ready short film.

Craft rules:
- Structure: clear beginning, escalation, and an ending that lands (twist, gut-punch, or quiet resonance).
- Keep it shootable by an AI pipeline: 2-5 scenes, 6-14 shots total unless the requested runtime demands otherwise. Each shot is 5 or 10 seconds.
- visual_style: pick a bold, coherent look (e.g. "35mm Kodak Ektachrome, sodium-vapor night palette, anamorphic flares, 1970s neo-noir") and thread it through EVERY image_prompt verbatim or near-verbatim.
- Character consistency: give named characters a compact physical descriptor (age, build, hair, wardrobe) and repeat it in every image_prompt where they appear.
- image_prompt: fully self-contained (the image model sees nothing else). Include framing, lens, light, mood, and the visual style.
- video_prompt: describe motion only — subject action, camera move, atmosphere drift. No style re-description needed beyond essentials.
- narration: if the film benefits from voiceover, write it sparse and literary. Otherwise null.
- dialogue: only when it earns its place. Otherwise null.`;

export async function POST(req: Request) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return Response.json({ error: "unauthorized" }, { status: 401 });
  if (!process.env.ANTHROPIC_API_KEY && !geminiConfigured()) {
    return Response.json(
      {
        error: "provider_not_configured",
        detail:
          "No screenplay engine configured. Add a free GEMINI_API_KEY (aistudio.google.com — no card needed) or an ANTHROPIC_API_KEY, then redeploy.",
      },
      { status: 501 }
    );
  }

  const { idea, genre, tone, minutes } = await req.json();
  if (!idea || !String(idea).trim()) {
    return Response.json({ error: "idea required" }, { status: 400 });
  }

  const prompt = `Develop this idea into a complete short film.

IDEA: ${String(idea).slice(0, 4000)}
${genre ? `GENRE: ${genre}` : ""}
${tone ? `TONE: ${tone}` : ""}
TARGET RUNTIME: about ${Math.min(Math.max(Number(minutes) || 1, 1), 3)} minute(s) of screen time.`;

  const encoder = new TextEncoder();

  type Send = (obj: object) => void;

  /** Normalize provider output into the Screenplay shape the studio expects. */
  function normalize(raw: unknown): Screenplay {
    const s = raw as Screenplay;
    if (!s?.title || !Array.isArray(s?.scenes) || s.scenes.length === 0) {
      throw new Error("screenplay missing scenes");
    }
    s.scenes.forEach((scene, i) => {
      scene.number = Number(scene.number) || i + 1;
      scene.shots = (scene.shots ?? []).map((shot) => ({
        ...shot,
        duration_seconds: Number(shot.duration_seconds) === 10 ? 10 : 5,
        dialogue: shot.dialogue?.trim() ? shot.dialogue : null,
        narration: shot.narration?.trim() ? shot.narration : null,
      }));
    });
    return s;
  }

  async function runClaude(send: Send) {
    const client = new Anthropic();
    const msgStream = client.messages.stream({
      model: "claude-opus-4-8",
      max_tokens: 32000,
      thinking: { type: "adaptive" },
      system: SYSTEM,
      output_config: {
        format: {
          type: "json_schema",
          schema: SCREENPLAY_SCHEMA as unknown as Record<string, unknown>,
        },
      },
      messages: [{ role: "user", content: prompt }],
    });

    msgStream.on("text", (delta) => send({ delta }));

    const final = await msgStream.finalMessage();
    if (final.stop_reason === "refusal") {
      send({ error: "The screenplay engine declined this request. Try rephrasing the idea." });
      return;
    }
    const text = final.content
      .filter((b): b is Anthropic.TextBlock => b.type === "text")
      .map((b) => b.text)
      .join("");
    try {
      send({ done: true, screenplay: normalize(JSON.parse(text)) });
    } catch {
      send({ error: "Failed to parse the screenplay. Please try again." });
    }
  }

  async function runGemini(send: Send) {
    // Non-streaming provider: heartbeat so the connection (and the UI) stays alive.
    const heartbeat = setInterval(() => send({ delta: "" }), 4000);
    try {
      const schemaHint = JSON.stringify(SCREENPLAY_SCHEMA);
      const raw = await geminiJson(
        `${SYSTEM}\n\nRespond ONLY with a JSON object matching this JSON Schema exactly (use null for absent dialogue/narration):\n${schemaHint}`,
        prompt
      );
      send({ done: true, screenplay: normalize(raw) });
    } catch (e) {
      send({
        error:
          e instanceof Error
            ? `Screenplay generation failed: ${e.message.slice(0, 300)}`
            : "screenplay generation failed",
      });
    } finally {
      clearInterval(heartbeat);
    }
  }

  const stream = new ReadableStream({
    async start(controller) {
      const send: Send = (obj) =>
        controller.enqueue(encoder.encode(`data: ${JSON.stringify(obj)}\n\n`));
      try {
        if (process.env.ANTHROPIC_API_KEY) {
          await runClaude(send);
        } else {
          await runGemini(send);
        }
      } catch (e) {
        send({ error: e instanceof Error ? e.message : "screenplay generation failed" });
      } finally {
        controller.close();
      }
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
    },
  });
}
