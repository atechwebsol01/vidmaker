"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { Project, Shot } from "@/lib/types";

type Slide =
  | { kind: "title" }
  | { kind: "shot"; shot: Shot }
  | { kind: "credits" };

const TITLE_MS = 3500;
const CREDITS_MS = 6000;

export default function ScreeningRoom({
  project,
  shots,
}: {
  project: Project;
  shots: Shot[];
}) {
  const playable = shots.filter((s) => s.video_url || s.image_url);
  const slides: Slide[] = [
    { kind: "title" },
    ...playable.map((shot) => ({ kind: "shot" as const, shot })),
    { kind: "credits" },
  ];

  const [index, setIndex] = useState(0);
  const [rolling, setRolling] = useState(false);
  const [exporting, setExporting] = useState<string | null>(null);
  const [exportError, setExportError] = useState<string | null>(null);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  const current = slides[index];

  const advance = useCallback(() => {
    setIndex((i) => {
      if (i + 1 >= slides.length) {
        setRolling(false);
        return 0;
      }
      return i + 1;
    });
  }, [slides.length]);

  // Drive still-image and card durations with a timer; videos advance onEnded.
  useEffect(() => {
    if (!rolling) return;
    if (timerRef.current) clearTimeout(timerRef.current);

    if (current.kind === "title") {
      timerRef.current = setTimeout(advance, TITLE_MS);
    } else if (current.kind === "credits") {
      timerRef.current = setTimeout(() => {
        setRolling(false);
        setIndex(0);
      }, CREDITS_MS);
    } else if (current.kind === "shot" && !current.shot.video_url) {
      timerRef.current = setTimeout(
        advance,
        (current.shot.duration_seconds || 5) * 1000
      );
    }

    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, [rolling, index, current, advance]);

  // Voiceover for the active shot.
  useEffect(() => {
    audioRef.current?.pause();
    audioRef.current = null;
    if (rolling && current.kind === "shot" && current.shot.audio_url) {
      const a = new Audio(current.shot.audio_url);
      audioRef.current = a;
      a.play().catch(() => {});
    }
    return () => {
      audioRef.current?.pause();
    };
  }, [rolling, index, current]);

  function premiere() {
    setIndex(0);
    setRolling(true);
  }

  async function exportFilm() {
    const clips = playable.filter((s) => s.video_url);
    if (clips.length === 0) {
      setExportError("No animated shots yet — animate at least one shot first.");
      return;
    }
    setExporting("Warming up the lab…");
    setExportError(null);
    try {
      const [{ FFmpeg }, { fetchFile, toBlobURL }] = await Promise.all([
        import("@ffmpeg/ffmpeg"),
        import("@ffmpeg/util"),
      ]);
      const ffmpeg = new FFmpeg();
      const base = "https://unpkg.com/@ffmpeg/core@0.12.10/dist/umd";
      await ffmpeg.load({
        coreURL: await toBlobURL(`${base}/ffmpeg-core.js`, "text/javascript"),
        wasmURL: await toBlobURL(`${base}/ffmpeg-core.wasm`, "application/wasm"),
      });

      const listLines: string[] = [];
      for (let i = 0; i < clips.length; i++) {
        setExporting(`Pulling reel ${i + 1} of ${clips.length}…`);
        const name = `clip${i}.mp4`;
        await ffmpeg.writeFile(name, await fetchFile(clips[i].video_url!));
        listLines.push(`file '${name}'`);
      }
      await ffmpeg.writeFile("list.txt", listLines.join("\n"));

      setExporting("Splicing the final cut…");
      const code = await ffmpeg.exec([
        "-f",
        "concat",
        "-safe",
        "0",
        "-i",
        "list.txt",
        "-c",
        "copy",
        "out.mp4",
      ]);
      if (code !== 0) throw new Error("ffmpeg concat failed");

      const data = await ffmpeg.readFile("out.mp4");
      const bytes =
        typeof data === "string" ? new TextEncoder().encode(data) : data;
      const buf = new Uint8Array(bytes.length);
      buf.set(bytes);
      const blob = new Blob([buf.buffer], { type: "video/mp4" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `${project.title.replace(/[^\w\s-]/g, "").trim() || "auteur-film"}.mp4`;
      a.click();
      URL.revokeObjectURL(url);
      setExporting(null);
    } catch (e) {
      setExporting(null);
      setExportError(
        e instanceof Error
          ? `Export failed: ${e.message}. If clips came from different models, codecs may differ — try re-animating with one model.`
          : "Export failed."
      );
    }
  }

  const animatedCount = playable.filter((s) => s.video_url).length;

  if (playable.length === 0) {
    return (
      <div className="card rounded-md py-24 px-8 text-center border-dashed">
        <p className="font-display text-2xl tracking-[0.15em] text-faint">
          THE SCREEN IS DARK
        </p>
        <p className="font-serif italic text-muted mt-4 max-w-md mx-auto">
          Nothing to screen yet. Frame and animate your shots on the production
          floor, then come back for the premiere.
        </p>
      </div>
    );
  }

  return (
    <div>
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-6 mb-8">
        <div>
          <p className="font-serif italic text-gold text-lg">Act III</p>
          <h2 className="font-display text-2xl tracking-[0.08em] mt-1">
            THE SCREENING ROOM
          </h2>
          <p className="text-muted text-sm mt-3">
            {playable.length} shot{playable.length !== 1 ? "s" : ""} on the reel ·{" "}
            {animatedCount} in motion · stills play with a slow push-in
          </p>
        </div>
        <div className="flex gap-3 shrink-0">
          <button
            onClick={premiere}
            className="btn-gold rounded-sm px-8 py-3.5 text-xs uppercase tracking-[0.22em]"
          >
            {rolling ? "Restart Premiere" : "▶ Premiere"}
          </button>
          <button
            onClick={exportFilm}
            disabled={Boolean(exporting)}
            className="btn-ghost rounded-sm px-6 py-3.5 text-xs uppercase tracking-[0.22em]"
          >
            {exporting ? "Exporting…" : "Export MP4"}
          </button>
        </div>
      </div>

      {exporting && (
        <p className="mb-5 text-sm text-gold-bright border border-gold/40 bg-gold/10 rounded-sm px-4 py-3">
          {exporting}
        </p>
      )}
      {exportError && (
        <p className="mb-5 text-sm text-crimson border border-crimson/40 bg-crimson/10 rounded-sm px-4 py-3">
          {exportError}
        </p>
      )}

      {/* ---------- The screen ---------- */}
      <div className="relative bg-black rounded-md overflow-hidden border border-line shadow-[0_0_80px_-20px_rgba(201,169,106,0.25)]">
        <div className="aspect-video relative flex items-center justify-center overflow-hidden">
          {!rolling && (
            <button
              onClick={premiere}
              className="absolute inset-0 z-30 flex flex-col items-center justify-center bg-black/70 group"
            >
              <span className="w-20 h-20 rounded-full border-2 border-gold flex items-center justify-center text-gold-bright text-2xl group-hover:bg-gold group-hover:text-ink transition-colors">
                ▶
              </span>
              <span className="font-display tracking-[0.3em] text-sm text-muted mt-6 group-hover:text-gold-bright transition-colors">
                ROLL FILM
              </span>
            </button>
          )}

          {rolling && current.kind === "title" && (
            <div className="text-center px-8 rise">
              <p className="font-serif italic text-gold text-lg">
                An Auteur production
              </p>
              <h3 className="font-display text-4xl sm:text-6xl tracking-[0.15em] text-ivory mt-6">
                {project.title.toUpperCase()}
              </h3>
              {project.logline && (
                <p className="font-serif italic text-muted mt-6 max-w-xl mx-auto">
                  {project.logline}
                </p>
              )}
            </div>
          )}

          {rolling && current.kind === "shot" && (
            <>
              {current.shot.video_url ? (
                <video
                  key={current.shot.id}
                  src={current.shot.video_url}
                  autoPlay
                  playsInline
                  onEnded={advance}
                  onError={advance}
                  className="w-full h-full object-cover"
                />
              ) : (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  key={current.shot.id}
                  src={current.shot.image_url!}
                  alt={current.shot.description}
                  className="w-full h-full object-cover kenburns"
                />
              )}
              {(current.shot.dialogue || current.shot.narration) && (
                <p className="absolute bottom-8 inset-x-0 text-center px-12 font-serif italic text-ivory/90 text-lg drop-shadow-[0_2px_8px_rgba(0,0,0,0.9)]">
                  “{current.shot.dialogue || current.shot.narration}”
                </p>
              )}
            </>
          )}

          {rolling && current.kind === "credits" && (
            <div className="text-center rise">
              <p className="font-display tracking-[0.3em] text-2xl text-ivory">
                THE END
              </p>
              <div className="hairline max-w-[120px] mx-auto my-8" />
              <p className="text-[0.65rem] uppercase tracking-[0.3em] text-faint leading-loose">
                Written by Claude
                <br />
                Photographed by diffusion
                <br />
                Directed by you
                <br />
                <span className="text-gold-deep">AUTEUR</span>
              </p>
            </div>
          )}
        </div>

        {/* progress strip */}
        {rolling && (
          <div className="flex gap-1 p-3 bg-ink-2 border-t border-line">
            {slides.map((_, i) => (
              <div
                key={i}
                className={`h-1 flex-1 rounded-full transition-colors ${
                  i < index
                    ? "bg-gold-deep"
                    : i === index
                      ? "bg-gold-bright"
                      : "bg-line-strong"
                }`}
              />
            ))}
          </div>
        )}
      </div>

      <p className="text-xs text-faint mt-6 font-serif italic text-center">
        Export splices every animated shot into one MP4. Voiceover plays live in
        the screening room; a mixed master export is on the roadmap.
      </p>
    </div>
  );
}
