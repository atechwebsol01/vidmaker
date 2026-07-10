# AUTEUR — The AI Film Studio

**Live:** https://auteur-topaz.vercel.app

From one sentence to a finished film: AUTEUR writes the screenplay, storyboards
every shot (text→image), sets frames in motion (image→video), directs shots
straight from text (text→video), records narration (text→speech), and screens +
exports the final cut.

## The pipeline

1. **Screenplay** — Claude (Opus 4.8) turns an idea into a titled screenplay:
   treatment, scenes, shot list, dialogue, narration, and a locked *visual
   grammar* threaded through every image prompt for frame-to-frame consistency.
2. **Storyboard** — each shot becomes a 16:9 frame via FLUX on fal.ai.
3. **Motion** — animate frames (Kling image-to-video) or direct from text
   (Kling text-to-video). Per-shot control.
4. **Voice** — ElevenLabs TTS (via fal.ai) performs narration and dialogue.
5. **Final cut** — the Screening Room plays the film end-to-end (title card,
   shots, voiceover, credits) and exports a single MP4 in the browser via
   ffmpeg.wasm.

## Stack

- Next.js 16 (App Router, Turbopack) + Tailwind v4 — deployed on Vercel
- Supabase — auth, Postgres (RLS), project/shot persistence
- Anthropic Claude — screenplay engine (streaming structured output)
- fal.ai — FLUX (images), Kling (video), ElevenLabs (voice); model IDs are
  env-overridable (`FAL_*_MODEL`)

## Setup

```bash
npm install
cp .env.example .env.local   # fill in the values
npm run dev
```

Required env vars (see `.env.example`):

| Var | Purpose |
|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` / `NEXT_PUBLIC_SUPABASE_ANON_KEY` | database + auth |
| `ANTHROPIC_API_KEY` | screenplay engine |
| `FAL_KEY` | image / video / voice generation |

Database schema lives in `supabase/migrations/` — apply with
`npx supabase db push`.

## Roadmap

- Mixed master export (voiceover + music muxed into the MP4)
- Character bible with reference-image conditioning
- Score generation
- Multi-aspect (9:16 shorts mode)
