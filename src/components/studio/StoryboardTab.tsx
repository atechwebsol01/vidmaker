"use client";

import { useState } from "react";
import type { Shot } from "@/lib/types";
import { createClient } from "@/lib/supabase/client";
import {
  ApiError,
  generateImage,
  generateVoice,
  submitVideo,
  pollVideo,
} from "@/lib/studio-api";

type Busy = "frame" | "animate" | "direct" | "voice" | "upload" | null;

export default function StoryboardTab({
  shots,
  onUpdate,
  goToScreenplay,
}: {
  shots: Shot[];
  onUpdate: (id: string, patch: Partial<Shot>) => void;
  goToScreenplay: () => void;
}) {
  const [busy, setBusy] = useState<Record<string, Busy>>({});
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [batching, setBatching] = useState(false);
  const [banner, setBanner] = useState<string | null>(null);

  function note(id: string, text: string) {
    setNotes((n) => ({ ...n, [id]: text }));
  }

  async function persist(id: string, patch: Partial<Shot>) {
    const supabase = createClient();
    const { error } = await supabase.from("shots").update(patch).eq("id", id);
    if (error) throw new Error(error.message);
    onUpdate(id, patch);
  }

  function fail(id: string, e: unknown) {
    const msg =
      e instanceof ApiError && e.setup
        ? e.message
        : e instanceof Error
          ? e.message
          : "Generation failed";
    note(id, msg);
    persist(id, { status: "failed" }).catch(() => {});
  }

  async function frame(shot: Shot) {
    if (busy[shot.id]) return;
    setBusy((b) => ({ ...b, [shot.id]: "frame" }));
    note(shot.id, "");
    try {
      await persist(shot.id, { status: "framing" });
      const url = await generateImage(shot.image_prompt || shot.description);
      await persist(shot.id, { image_url: url, status: "framed" });
    } catch (e) {
      fail(shot.id, e);
    } finally {
      setBusy((b) => ({ ...b, [shot.id]: null }));
    }
  }

  async function animate(shot: Shot) {
    if (busy[shot.id] || !shot.image_url) return;
    setBusy((b) => ({ ...b, [shot.id]: "animate" }));
    note(shot.id, "Rolling camera…");
    try {
      await persist(shot.id, { status: "animating" });
      const job = await submitVideo({
        mode: "i2v",
        prompt: shot.video_prompt || shot.description,
        image_url: shot.image_url,
        duration: shot.duration_seconds,
      });
      const url = await pollVideo(job, (status, pos) =>
        note(
          shot.id,
          status === "IN_QUEUE"
            ? `In the queue${pos != null ? ` — position ${pos}` : ""}…`
            : "Rendering motion…"
        )
      );
      await persist(shot.id, { video_url: url, status: "animated" });
      note(shot.id, "");
    } catch (e) {
      fail(shot.id, e);
    } finally {
      setBusy((b) => ({ ...b, [shot.id]: null }));
    }
  }

  async function direct(shot: Shot) {
    if (busy[shot.id]) return;
    setBusy((b) => ({ ...b, [shot.id]: "direct" }));
    note(shot.id, "Directing from text…");
    try {
      await persist(shot.id, { status: "animating" });
      const prompt = [shot.image_prompt, shot.video_prompt]
        .filter(Boolean)
        .join(" — ") || shot.description;
      const job = await submitVideo({
        mode: "t2v",
        prompt,
        duration: shot.duration_seconds,
      });
      const url = await pollVideo(job, (status, pos) =>
        note(
          shot.id,
          status === "IN_QUEUE"
            ? `In the queue${pos != null ? ` — position ${pos}` : ""}…`
            : "Rendering motion…"
        )
      );
      await persist(shot.id, { video_url: url, status: "animated" });
      note(shot.id, "");
    } catch (e) {
      fail(shot.id, e);
    } finally {
      setBusy((b) => ({ ...b, [shot.id]: null }));
    }
  }

  async function voice(shot: Shot) {
    const text = shot.narration || shot.dialogue;
    if (busy[shot.id] || !text) return;
    setBusy((b) => ({ ...b, [shot.id]: "voice" }));
    note(shot.id, "Recording voiceover…");
    try {
      const url = await generateVoice(text);
      await persist(shot.id, { audio_url: url });
      note(shot.id, "");
    } catch (e) {
      fail(shot.id, e);
    } finally {
      setBusy((b) => ({ ...b, [shot.id]: null }));
    }
  }

  async function uploadClip(shot: Shot, file: File) {
    if (busy[shot.id]) return;
    if (file.size > 50 * 1024 * 1024) {
      note(shot.id, "File too large — keep uploads under 50MB.");
      return;
    }
    const isVideo = file.type.startsWith("video/");
    const isImage = file.type.startsWith("image/");
    if (!isVideo && !isImage) {
      note(shot.id, "Upload a video (mp4/webm) or an image.");
      return;
    }
    setBusy((b) => ({ ...b, [shot.id]: "upload" }));
    note(shot.id, "Uploading your footage…");
    try {
      const supabase = createClient();
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) throw new Error("Not signed in");
      const ext = file.name.split(".").pop()?.toLowerCase() || "bin";
      const path = `uploads/${user.id}/${shot.id}-${Date.now()}.${ext}`;
      const { error } = await supabase.storage
        .from("media")
        .upload(path, file, { contentType: file.type });
      if (error) throw new Error(error.message);
      const { data } = supabase.storage.from("media").getPublicUrl(path);
      if (isVideo) {
        await persist(shot.id, { video_url: data.publicUrl, status: "animated" });
      } else {
        await persist(shot.id, { image_url: data.publicUrl, status: "framed" });
      }
      note(shot.id, "");
    } catch (e) {
      fail(shot.id, e);
    } finally {
      setBusy((b) => ({ ...b, [shot.id]: null }));
    }
  }

  async function printAllFrames() {
    if (batching) return;
    setBatching(true);
    setBanner(null);
    const pending = shots.filter((s) => !s.image_url);
    let failures = 0;
    for (const shot of pending) {
      // sequential to be gentle on rate limits
      // eslint-disable-next-line no-await-in-loop
      await frame(shot).catch(() => {
        failures += 1;
      });
    }
    setBanner(
      failures > 0
        ? `Storyboard pass complete — ${failures} frame(s) failed, retry them individually.`
        : pending.length > 0
          ? "Storyboard pass complete. Every shot has its frame."
          : "Every shot already has a frame."
    );
    setBatching(false);
  }

  if (shots.length === 0) {
    return (
      <div className="card rounded-md py-24 px-8 text-center border-dashed">
        <p className="font-display text-2xl tracking-[0.15em] text-faint">
          NO SHOT LIST YET
        </p>
        <p className="font-serif italic text-muted mt-4 max-w-md mx-auto">
          Write and lock a screenplay first — the storyboard builds itself from
          the shot list.
        </p>
        <button
          onClick={goToScreenplay}
          className="btn-gold rounded-sm px-10 py-4 mt-8 text-xs uppercase tracking-[0.22em]"
        >
          Go Write It
        </button>
      </div>
    );
  }

  const scenes = new Map<number, Shot[]>();
  for (const s of shots) {
    const list = scenes.get(s.scene_no) ?? [];
    list.push(s);
    scenes.set(s.scene_no, list);
  }

  return (
    <div>
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-6">
        <div>
          <p className="font-serif italic text-gold text-lg">Act II</p>
          <h2 className="font-display text-2xl tracking-[0.08em] mt-1">
            THE PRODUCTION FLOOR
          </h2>
          <p className="text-muted text-sm mt-3 max-w-xl">
            Frame each shot, then set it in motion. <span className="text-gold">Frame</span> = text-to-image
            storyboard. <span className="text-gold">Animate</span> = image-to-video from the frame.{" "}
            <span className="text-gold">Direct</span> = text-to-video, no frame needed.
          </p>
        </div>
        <button
          onClick={printAllFrames}
          disabled={batching}
          className="btn-ghost rounded-sm px-6 py-3 text-xs uppercase tracking-[0.2em] shrink-0"
        >
          {batching ? "Printing frames…" : "⚡ Print All Frames"}
        </button>
      </div>

      {banner && (
        <p className="mt-5 text-sm text-gold-bright border border-gold/40 bg-gold/10 rounded-sm px-4 py-3">
          {banner}
        </p>
      )}

      <div className="hairline mt-8 mb-10" />

      {[...scenes.entries()].map(([sceneNo, sceneShots]) => (
        <div key={sceneNo} className="mb-14">
          <p className="slug font-sans text-[0.7rem] tracking-[0.25em] uppercase text-gold mb-5">
            Scene {sceneNo}
          </p>
          <div className="grid md:grid-cols-2 xl:grid-cols-3 gap-6">
            {sceneShots.map((shot) => {
              const b = busy[shot.id];
              const isWorking = Boolean(b);
              return (
                <div key={shot.id} className="card rounded-md overflow-hidden flex flex-col">
                  {/* preview */}
                  <div className="aspect-video bg-ink-2 relative overflow-hidden border-b border-line">
                    {shot.video_url ? (
                      <video
                        src={shot.video_url}
                        controls
                        loop
                        muted
                        playsInline
                        className="w-full h-full object-cover"
                      />
                    ) : shot.image_url ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={shot.image_url}
                        alt={shot.description}
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <div
                        className={`absolute inset-0 flex items-center justify-center ${
                          isWorking ? "shimmer" : ""
                        }`}
                      >
                        <span className="font-display text-faint tracking-[0.3em] text-sm">
                          {isWorking ? "ROLLING…" : "UNSHOT"}
                        </span>
                      </div>
                    )}
                    <span className="absolute top-2 left-2 text-[0.6rem] font-sans uppercase tracking-[0.2em] bg-ink/80 border border-line rounded-full px-2.5 py-1 text-gold">
                      {shot.scene_no}.{shot.shot_no} · {shot.duration_seconds}s
                    </span>
                    {shot.status === "animated" && (
                      <span className="absolute top-2 right-2 text-[0.6rem] uppercase tracking-[0.2em] bg-gold text-ink font-bold rounded-full px-2.5 py-1">
                        Motion
                      </span>
                    )}
                  </div>

                  {/* body */}
                  <div className="p-5 flex-1 flex flex-col">
                    <p className="text-sm text-ivory leading-relaxed">
                      {shot.description}
                    </p>
                    {shot.camera && (
                      <p className="text-[0.7rem] text-faint mt-2 uppercase tracking-wider">
                        {shot.camera}
                      </p>
                    )}
                    {(shot.narration || shot.dialogue) && (
                      <p className="font-serif italic text-muted text-sm mt-3 line-clamp-2">
                        “{shot.narration || shot.dialogue}”
                      </p>
                    )}
                    {shot.audio_url && (
                      <audio src={shot.audio_url} controls className="mt-3 w-full h-9" />
                    )}

                    {notes[shot.id] && (
                      <p className="text-xs text-gold-bright mt-3">{notes[shot.id]}</p>
                    )}
                    {shot.status === "failed" && !notes[shot.id] && (
                      <p className="text-xs text-crimson mt-3">
                        Last generation failed — try again.
                      </p>
                    )}

                    {/* actions */}
                    <div className="mt-auto pt-4 grid grid-cols-2 gap-2">
                      <button
                        onClick={() => frame(shot)}
                        disabled={isWorking}
                        className="btn-ghost rounded-sm py-2 text-[0.62rem] uppercase tracking-[0.15em]"
                      >
                        {b === "frame"
                          ? "Framing…"
                          : shot.image_url
                            ? "Re-Frame"
                            : "① Frame"}
                      </button>
                      <button
                        onClick={() => animate(shot)}
                        disabled={isWorking || !shot.image_url}
                        title={!shot.image_url ? "Generate a frame first" : ""}
                        className="btn-ghost rounded-sm py-2 text-[0.62rem] uppercase tracking-[0.15em]"
                      >
                        {b === "animate" ? "Animating…" : "② Animate"}
                      </button>
                      <button
                        onClick={() => direct(shot)}
                        disabled={isWorking}
                        className="btn-ghost rounded-sm py-2 text-[0.62rem] uppercase tracking-[0.15em]"
                      >
                        {b === "direct" ? "Directing…" : "Direct (T2V)"}
                      </button>
                      <button
                        onClick={() => voice(shot)}
                        disabled={isWorking || (!shot.narration && !shot.dialogue)}
                        title={
                          !shot.narration && !shot.dialogue
                            ? "This shot has no narration or dialogue"
                            : ""
                        }
                        className="btn-ghost rounded-sm py-2 text-[0.62rem] uppercase tracking-[0.15em]"
                      >
                        {b === "voice" ? "Recording…" : shot.audio_url ? "Re-Voice" : "Voice"}
                      </button>
                      <label
                        className={`btn-ghost rounded-sm py-2 text-[0.62rem] uppercase tracking-[0.15em] col-span-2 text-center cursor-pointer ${
                          isWorking ? "opacity-40 pointer-events-none" : ""
                        }`}
                        title="Bring your own footage — e.g. a Veo clip rendered in Google Flow"
                      >
                        {b === "upload" ? "Uploading…" : "⬆ Upload Your Own Clip / Frame"}
                        <input
                          type="file"
                          accept="video/mp4,video/webm,image/*"
                          className="hidden"
                          onChange={(e) => {
                            const f = e.target.files?.[0];
                            e.target.value = "";
                            if (f) uploadClip(shot, f);
                          }}
                        />
                      </label>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      ))}
    </div>
  );
}
