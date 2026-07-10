"use client";

import { useState } from "react";
import Link from "next/link";
import type { Project, Shot, Screenplay } from "@/lib/types";
import { createClient } from "@/lib/supabase/client";
import ScreenplayTab from "./ScreenplayTab";
import StoryboardTab from "./StoryboardTab";
import ScreeningRoom from "./ScreeningRoom";

type Tab = "screenplay" | "storyboard" | "screening";

export default function Studio({
  initialProject,
  initialShots,
}: {
  initialProject: Project;
  initialShots: Shot[];
}) {
  const [project, setProject] = useState(initialProject);
  const [shots, setShots] = useState(initialShots);
  const [tab, setTab] = useState<Tab>(
    initialShots.length > 0 ? "storyboard" : "screenplay"
  );

  /** Persist a screenplay: update project + rebuild the shot list. */
  async function lockScreenplay(screenplay: Screenplay) {
    const supabase = createClient();

    const { error: projErr } = await supabase
      .from("projects")
      .update({
        title: screenplay.title,
        logline: screenplay.logline,
        genre: screenplay.genre,
        tone: screenplay.tone,
        screenplay,
        status: "scripted",
      })
      .eq("id", project.id);
    if (projErr) throw new Error(projErr.message);

    await supabase.from("shots").delete().eq("project_id", project.id);

    const rows = screenplay.scenes.flatMap((scene, sceneIdx) =>
      scene.shots.map((shot, shotIdx) => ({
        project_id: project.id,
        scene_no: scene.number ?? sceneIdx + 1,
        shot_no: shotIdx + 1,
        sort: sceneIdx * 100 + shotIdx,
        description: shot.description,
        camera: shot.camera,
        duration_seconds: shot.duration_seconds === 10 ? 10 : 5,
        dialogue: shot.dialogue,
        narration: shot.narration,
        image_prompt: shot.image_prompt,
        video_prompt: shot.video_prompt,
        status: "idle" as const,
      }))
    );

    const { data: inserted, error: shotErr } = await supabase
      .from("shots")
      .insert(rows)
      .select("*");
    if (shotErr) throw new Error(shotErr.message);

    setProject((p) => ({
      ...p,
      title: screenplay.title,
      logline: screenplay.logline,
      genre: screenplay.genre,
      tone: screenplay.tone,
      screenplay,
      status: "scripted",
    }));
    setShots((inserted ?? []) as Shot[]);
    setTab("storyboard");
  }

  function updateShot(id: string, patch: Partial<Shot>) {
    setShots((prev) => prev.map((s) => (s.id === id ? { ...s, ...patch } : s)));
  }

  const TABS: { key: Tab; label: string; numeral: string }[] = [
    { key: "screenplay", label: "Screenplay", numeral: "I" },
    { key: "storyboard", label: "Storyboard", numeral: "II" },
    { key: "screening", label: "Screening Room", numeral: "III" },
  ];

  return (
    <main className="min-h-screen">
      <header className="border-b border-line bg-ink/85 backdrop-blur-md sticky top-0 z-40">
        <nav className="mx-auto max-w-7xl px-6 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-6 min-w-0">
            <Link
              href="/dashboard"
              className="font-display text-lg tracking-[0.35em] text-gold-bright shrink-0"
            >
              AUTEUR
            </Link>
            <span className="text-faint hidden sm:inline">/</span>
            <span className="text-sm text-muted truncate font-serif italic">
              {project.title}
            </span>
          </div>
          <div className="flex rounded-sm border border-line overflow-hidden shrink-0">
            {TABS.map((t) => (
              <button
                key={t.key}
                onClick={() => setTab(t.key)}
                className={`px-3 sm:px-5 py-2 text-[0.6rem] sm:text-[0.65rem] uppercase tracking-[0.18em] transition-colors ${
                  tab === t.key
                    ? "bg-gold text-ink font-bold"
                    : "text-muted hover:text-ivory"
                }`}
              >
                <span className="hidden sm:inline">{t.numeral} · </span>
                {t.label}
              </button>
            ))}
          </div>
        </nav>
      </header>

      <div className="mx-auto max-w-7xl px-6 py-10">
        {tab === "screenplay" && (
          <ScreenplayTab project={project} onLock={lockScreenplay} />
        )}
        {tab === "storyboard" && (
          <StoryboardTab
            shots={shots}
            onUpdate={updateShot}
            goToScreenplay={() => setTab("screenplay")}
          />
        )}
        {tab === "screening" && (
          <ScreeningRoom project={project} shots={shots} />
        )}
      </div>
    </main>
  );
}
