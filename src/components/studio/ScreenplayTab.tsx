"use client";

import { useRef, useState } from "react";
import type { Project, Screenplay } from "@/lib/types";
import { streamScreenplay } from "@/lib/studio-api";

const GENRES = [
  "Neo-noir thriller",
  "Sci-fi",
  "Drama",
  "Horror",
  "Western",
  "Romance",
  "Documentary",
  "Fantasy",
  "Comedy",
];

const TONES = [
  "Haunting & atmospheric",
  "Tense & propulsive",
  "Tender & quiet",
  "Epic & sweeping",
  "Playful & absurd",
  "Melancholy & poetic",
];

export default function ScreenplayTab({
  project,
  onLock,
}: {
  project: Project;
  onLock: (s: Screenplay) => Promise<void>;
}) {
  const [idea, setIdea] = useState(project.logline ?? "");
  const [genre, setGenre] = useState(project.genre ?? "");
  const [tone, setTone] = useState(project.tone ?? "");
  const [minutes, setMinutes] = useState(1);

  const [writing, setWriting] = useState(false);
  const [progress, setProgress] = useState(0);
  const [draft, setDraft] = useState<Screenplay | null>(project.screenplay);
  const [error, setError] = useState<string | null>(null);
  const [setupHint, setSetupHint] = useState(false);
  const [locking, setLocking] = useState(false);
  const streamBox = useRef<HTMLDivElement>(null);

  async function write() {
    if (!idea.trim() || writing) return;
    setWriting(true);
    setError(null);
    setSetupHint(false);
    setDraft(null);
    setProgress(0);

    await streamScreenplay(
      { idea, genre, tone, minutes },
      {
        onDelta: (acc) => {
          setProgress(acc.length);
          if (streamBox.current) {
            streamBox.current.scrollTop = streamBox.current.scrollHeight;
          }
        },
        onDone: (s) => {
          setDraft(s as Screenplay);
          setWriting(false);
        },
        onError: (msg, setup) => {
          setError(msg);
          setSetupHint(Boolean(setup));
          setWriting(false);
        },
      }
    );
    setWriting(false);
  }

  async function lock() {
    if (!draft || locking) return;
    setLocking(true);
    setError(null);
    try {
      await onLock(draft);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to lock screenplay");
    } finally {
      setLocking(false);
    }
  }

  return (
    <div className="grid lg:grid-cols-[400px_1fr] gap-10">
      {/* --- Director's brief --- */}
      <div>
        <p className="font-serif italic text-gold text-lg">Act I</p>
        <h2 className="font-display text-2xl tracking-[0.08em] mt-1">
          THE DIRECTOR&apos;S BRIEF
        </h2>
        <div className="hairline my-6" />

        <label className="block text-[0.65rem] uppercase tracking-[0.22em] text-muted mb-2">
          The Idea
        </label>
        <textarea
          value={idea}
          onChange={(e) => setIdea(e.target.value)}
          rows={5}
          placeholder="A lighthouse keeper discovers the light has been guiding something in, not keeping ships out…"
          className="field w-full rounded-sm px-4 py-3 text-sm leading-relaxed resize-none"
        />

        <label className="block text-[0.65rem] uppercase tracking-[0.22em] text-muted mb-2 mt-6">
          Genre
        </label>
        <div className="flex flex-wrap gap-2">
          {GENRES.map((g) => (
            <button
              key={g}
              type="button"
              onClick={() => setGenre(genre === g ? "" : g)}
              className={`text-[0.65rem] uppercase tracking-[0.15em] rounded-full px-3.5 py-1.5 border transition-colors ${
                genre === g
                  ? "border-gold bg-gold/15 text-gold-bright"
                  : "border-line text-muted hover:border-line-strong hover:text-ivory"
              }`}
            >
              {g}
            </button>
          ))}
        </div>

        <label className="block text-[0.65rem] uppercase tracking-[0.22em] text-muted mb-2 mt-6">
          Tone
        </label>
        <div className="flex flex-wrap gap-2">
          {TONES.map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => setTone(tone === t ? "" : t)}
              className={`text-[0.65rem] uppercase tracking-[0.15em] rounded-full px-3.5 py-1.5 border transition-colors ${
                tone === t
                  ? "border-gold bg-gold/15 text-gold-bright"
                  : "border-line text-muted hover:border-line-strong hover:text-ivory"
              }`}
            >
              {t}
            </button>
          ))}
        </div>

        <label className="block text-[0.65rem] uppercase tracking-[0.22em] text-muted mb-2 mt-6">
          Runtime — {minutes} minute{minutes > 1 ? "s" : ""}
        </label>
        <input
          type="range"
          min={1}
          max={3}
          value={minutes}
          onChange={(e) => setMinutes(Number(e.target.value))}
          className="w-full accent-[#c9a96a]"
        />

        <button
          onClick={write}
          disabled={writing || !idea.trim()}
          className="btn-gold w-full rounded-sm py-4 mt-8 text-xs uppercase tracking-[0.25em]"
        >
          {writing ? "The writers' room is working…" : "Write the Screenplay"}
        </button>

        {error && (
          <div className="mt-5 text-sm text-crimson border border-crimson/40 bg-crimson/10 rounded-sm px-4 py-3">
            {error}
            {setupHint && (
              <p className="text-muted mt-2 text-xs leading-relaxed">
                The studio owner needs to add the missing API key in the Vercel
                project settings, then redeploy.
              </p>
            )}
          </div>
        )}
      </div>

      {/* --- The page --- */}
      <div className="min-h-[70vh]">
        {writing && (
          <div className="card rounded-md p-10 h-full flex flex-col items-center justify-center text-center">
            <div className="shimmer w-full max-w-md h-1 rounded-full mb-8" />
            <p className="font-display tracking-[0.2em] text-gold-bright text-lg">
              WRITING
              <span className="cursor-blink">▌</span>
            </p>
            <p className="font-serif italic text-muted mt-4">
              Treatment, scenes, shot list, visual grammar…
            </p>
            <p className="text-[0.65rem] uppercase tracking-[0.3em] text-faint mt-6">
              {progress.toLocaleString()} characters drafted
            </p>
          </div>
        )}

        {!writing && !draft && (
          <div className="card rounded-md p-10 h-full flex flex-col items-center justify-center text-center border-dashed">
            <p className="font-display text-2xl tracking-[0.15em] text-faint">
              FADE IN:
            </p>
            <p className="font-serif italic text-muted mt-4 max-w-sm">
              The screenplay will appear here — title, treatment, and a
              production-ready shot list.
            </p>
          </div>
        )}

        {!writing && draft && (
          <div className="card rounded-md overflow-hidden">
            <div className="p-8 sm:p-12 script-page max-h-[75vh] overflow-y-auto">
              <div className="text-center">
                <p className="slug">A short film</p>
                <h3 className="font-display text-3xl sm:text-4xl tracking-[0.12em] mt-3 text-ivory">
                  {draft.title.toUpperCase()}
                </h3>
                <p className="font-serif italic text-gold mt-4 text-lg">
                  {draft.logline}
                </p>
                <p className="text-[0.65rem] uppercase tracking-[0.3em] text-faint mt-3">
                  {draft.genre} · {draft.tone}
                </p>
              </div>

              <div className="hairline my-8" />

              <p className="slug mb-3">Treatment</p>
              <p className="text-muted whitespace-pre-line text-[1.05rem]">
                {draft.treatment}
              </p>

              <p className="slug mb-3 mt-8">Visual grammar</p>
              <p className="text-muted italic text-[1.05rem]">{draft.visual_style}</p>

              {draft.scenes.map((scene) => (
                <div key={scene.number} className="mt-10">
                  <p className="slug">
                    Scene {scene.number} — {scene.setting} — {scene.time_of_day}
                  </p>
                  <h4 className="font-display text-xl tracking-[0.08em] mt-2 text-ivory">
                    {scene.title.toUpperCase()}
                  </h4>
                  <p className="text-muted mt-2 text-[1.05rem]">{scene.description}</p>

                  <div className="mt-4 space-y-3">
                    {scene.shots.map((shot, i) => (
                      <div
                        key={i}
                        className="border-l-2 border-gold-deep/50 pl-4 py-1"
                      >
                        <p className="text-ivory text-[1.02rem]">
                          <span className="text-gold-deep font-sans text-xs tracking-widest mr-2">
                            {scene.number}.{i + 1}
                          </span>
                          {shot.description}
                        </p>
                        <p className="text-faint text-sm mt-1 font-sans">
                          {shot.camera} · {shot.duration_seconds}s
                        </p>
                        {shot.dialogue && (
                          <p className="text-gold-bright italic mt-1.5 text-center max-w-md mx-auto">
                            “{shot.dialogue}”
                          </p>
                        )}
                        {shot.narration && (
                          <p className="text-muted italic mt-1.5 text-sm">
                            V.O. — {shot.narration}
                          </p>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              ))}

              <p className="text-center font-display tracking-[0.3em] text-faint mt-12">
                FADE OUT.
              </p>
            </div>

            <div className="border-t border-line p-5 flex flex-col sm:flex-row items-center justify-between gap-4 bg-ink-2">
              <p className="text-xs text-muted font-serif italic">
                Locking replaces the current shot list with this screenplay.
              </p>
              <button
                onClick={lock}
                disabled={locking}
                className="btn-gold rounded-sm px-8 py-3 text-xs uppercase tracking-[0.22em] shrink-0"
              >
                {locking ? "Locking…" : "Lock Screenplay → Storyboard"}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
