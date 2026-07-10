import Anthropic from "@anthropic-ai/sdk";
import { createClient } from "@/lib/supabase/server";
import { notConfiguredResponse } from "@/lib/fal";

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
  if (!process.env.ANTHROPIC_API_KEY) return notConfiguredResponse("anthropic");

  const { idea, genre, tone, minutes } = await req.json();
  if (!idea || !String(idea).trim()) {
    return Response.json({ error: "idea required" }, { status: 400 });
  }

  const client = new Anthropic();

  const prompt = `Develop this idea into a complete short film.

IDEA: ${String(idea).slice(0, 4000)}
${genre ? `GENRE: ${genre}` : ""}
${tone ? `TONE: ${tone}` : ""}
TARGET RUNTIME: about ${Math.min(Math.max(Number(minutes) || 1, 1), 3)} minute(s) of screen time.`;

  const encoder = new TextEncoder();

  const stream = new ReadableStream({
    async start(controller) {
      const send = (obj: object) =>
        controller.enqueue(encoder.encode(`data: ${JSON.stringify(obj)}\n\n`));
      try {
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
        } else {
          const text = final.content
            .filter((b): b is Anthropic.TextBlock => b.type === "text")
            .map((b) => b.text)
            .join("");
          try {
            const screenplay = JSON.parse(text);
            send({ done: true, screenplay });
          } catch {
            send({ error: "Failed to parse the screenplay. Please try again." });
          }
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
