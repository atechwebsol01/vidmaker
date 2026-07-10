import Link from "next/link";

const CAPABILITIES = [
  {
    numeral: "I",
    title: "The Screenplay",
    kicker: "Idea → Script",
    body: "One sentence in. A titled, structured screenplay out — treatment, scenes, shot list, dialogue, narration, and a locked visual grammar that keeps every frame of your film in the same world.",
  },
  {
    numeral: "II",
    title: "The Storyboard",
    kicker: "Text → Image",
    body: "Every shot becomes a cinematic 16:9 frame. Character descriptions repeat across prompts so your lead looks like your lead in scene one and scene nine.",
  },
  {
    numeral: "III",
    title: "The Motion",
    kicker: "Image → Video · Text → Video",
    body: "Animate storyboard frames into moving shots, or direct video straight from text. Camera moves, atmosphere, subject action — per shot, on your terms.",
  },
  {
    numeral: "IV",
    title: "The Voice",
    kicker: "Text → Speech",
    body: "Sparse, literary narration and dialogue, performed by AI voices and cut against your footage.",
  },
  {
    numeral: "V",
    title: "The Final Cut",
    kicker: "Assembly → Export",
    body: "A screening room plays your film end to end — letterboxed, scored with your voiceover — and exports a single MP4. Titles to credits.",
  },
];

const CREDITS = [
  "WRITTEN BY A SENTENCE",
  "DIRECTED BY YOU",
  "PHOTOGRAPHED BY DIFFUSION",
  "SCORED IN SILENCE",
  "EDITED WITHOUT MERCY",
  "SHOT ON LATENT SPACE",
  "NO FRAMES WERE WASTED",
];

export default function Landing() {
  return (
    <main className="relative">
      <div className="vignette" />

      {/* ---------- NAV ---------- */}
      <header className="fixed top-0 inset-x-0 z-50 border-b border-line bg-ink/70 backdrop-blur-md">
        <nav className="mx-auto max-w-6xl px-6 h-16 flex items-center justify-between">
          <Link
            href="/"
            className="font-display text-xl tracking-[0.35em] text-gold-bright"
          >
            AUTEUR
          </Link>
          <div className="hidden sm:flex items-center gap-8 text-xs tracking-[0.2em] uppercase text-muted">
            <a href="#pipeline" className="hover:text-gold-bright transition-colors">
              The Pipeline
            </a>
            <a href="#craft" className="hover:text-gold-bright transition-colors">
              The Craft
            </a>
          </div>
          <Link
            href="/login"
            className="btn-gold rounded-sm px-5 py-2 text-xs uppercase tracking-[0.18em]"
          >
            Enter the Studio
          </Link>
        </nav>
      </header>

      {/* ---------- HERO ---------- */}
      <section className="letterbox relative min-h-screen flex items-center justify-center overflow-hidden">
        {/* backdrop glow */}
        <div
          aria-hidden
          className="absolute inset-0"
          style={{
            background:
              "radial-gradient(60% 45% at 50% 38%, rgba(201,169,106,0.14), transparent 70%), radial-gradient(40% 30% at 80% 80%, rgba(147,49,60,0.10), transparent 70%)",
          }}
        />
        {/* projector beam */}
        <div
          aria-hidden
          className="absolute -top-1/4 left-1/2 -translate-x-1/2 w-[140%] h-[80%] flicker"
          style={{
            background:
              "conic-gradient(from 180deg at 50% 0%, transparent 46%, rgba(232,205,148,0.06) 50%, transparent 54%)",
          }}
        />

        <div className="relative z-10 text-center px-6 max-w-5xl mx-auto pt-24 pb-16">
          <p className="rise rise-1 font-serif italic text-lg sm:text-xl text-gold tracking-wide">
            An A.I. Film Studio Production
          </p>

          <h1 className="rise rise-2 font-display mt-6 text-5xl sm:text-7xl lg:text-8xl leading-[1.05] tracking-[0.08em] text-ivory">
            EVERY FRAME,
            <br />
            <span className="text-gold-bright">FROM A SENTENCE.</span>
          </h1>

          <p className="rise rise-3 mt-8 max-w-2xl mx-auto text-muted text-base sm:text-lg leading-relaxed">
            Auteur writes the screenplay, storyboards every shot, sets them in
            motion, gives them a voice, and cuts the final film. Text to image.
            Text to video. Image to video. Idea to opening night.
          </p>

          <div className="rise rise-4 mt-12 flex flex-col sm:flex-row items-center justify-center gap-4">
            <Link
              href="/login"
              className="btn-gold rounded-sm px-10 py-4 text-sm uppercase tracking-[0.22em]"
            >
              Begin Production
            </Link>
            <a
              href="#pipeline"
              className="btn-ghost rounded-sm px-10 py-4 text-sm uppercase tracking-[0.22em]"
            >
              See How
            </a>
          </div>

          <div className="rise rise-4 mt-16 hairline max-w-md mx-auto" />
          <p className="rise rise-4 mt-6 text-[0.65rem] uppercase tracking-[0.4em] text-faint">
            Screenplay · Storyboard · Motion · Voice · Final Cut
          </p>
        </div>
      </section>

      {/* ---------- CREDITS MARQUEE ---------- */}
      <section className="border-y border-line bg-ink-2 py-5 overflow-hidden">
        <div className="marquee-track">
          {[...CREDITS, ...CREDITS].map((c, i) => (
            <span
              key={i}
              className="mx-8 whitespace-nowrap font-display text-xs tracking-[0.35em] text-faint"
            >
              {c} <span className="text-gold-deep mx-4">✦</span>
            </span>
          ))}
        </div>
      </section>

      {/* ---------- PIPELINE ---------- */}
      <section id="pipeline" className="mx-auto max-w-6xl px-6 py-28">
        <p className="font-serif italic text-gold text-lg">In five acts</p>
        <h2 className="font-display text-3xl sm:text-5xl tracking-[0.06em] mt-3">
          THE PIPELINE
        </h2>
        <div className="hairline mt-8 mb-14" />

        <div className="space-y-6">
          {CAPABILITIES.map((cap) => (
            <div
              key={cap.numeral}
              className="card rounded-md p-8 sm:p-10 grid sm:grid-cols-[80px_1fr_auto] gap-6 items-start"
            >
              <div className="font-display text-4xl text-gold-deep">
                {cap.numeral}
              </div>
              <div>
                <h3 className="font-display text-xl sm:text-2xl tracking-[0.08em] text-ivory">
                  {cap.title}
                </h3>
                <p className="mt-3 text-muted leading-relaxed max-w-2xl">
                  {cap.body}
                </p>
              </div>
              <span className="justify-self-start sm:justify-self-end text-[0.65rem] uppercase tracking-[0.25em] text-gold border border-line-strong rounded-full px-4 py-2">
                {cap.kicker}
              </span>
            </div>
          ))}
        </div>
      </section>

      {/* ---------- CRAFT / MANIFESTO ---------- */}
      <section
        id="craft"
        className="relative border-y border-line bg-ink-2 overflow-hidden"
      >
        <div
          aria-hidden
          className="absolute inset-0"
          style={{
            background:
              "radial-gradient(50% 60% at 20% 50%, rgba(201,169,106,0.07), transparent 70%)",
          }}
        />
        <div className="relative mx-auto max-w-4xl px-6 py-28 text-center">
          <p className="font-serif italic text-2xl sm:text-3xl leading-relaxed text-ivory">
            “The machine does not replace the director.
            <br />
            <span className="text-gold-bright">It hands the director a studio.”</span>
          </p>
          <div className="hairline max-w-xs mx-auto mt-10" />
          <p className="mt-8 text-muted leading-relaxed max-w-2xl mx-auto">
            Every production keeps a single visual grammar — film stock, palette,
            light — threaded through every prompt, so your film feels like one
            film. Characters stay themselves. Shots cut together. That is the
            difference between generating clips and making cinema.
          </p>
        </div>
      </section>

      {/* ---------- FINALE CTA ---------- */}
      <section className="mx-auto max-w-6xl px-6 py-32 text-center">
        <h2 className="font-display text-4xl sm:text-6xl tracking-[0.08em] leading-tight">
          THE HOUSE LIGHTS DIM.
          <br />
          <span className="text-gold-bright">YOUR MOVE, DIRECTOR.</span>
        </h2>
        <Link
          href="/login"
          className="btn-gold inline-block mt-12 rounded-sm px-12 py-5 text-sm uppercase tracking-[0.25em]"
        >
          Enter the Studio
        </Link>
      </section>

      {/* ---------- FOOTER ---------- */}
      <footer className="border-t border-line py-10">
        <div className="mx-auto max-w-6xl px-6 flex flex-col sm:flex-row items-center justify-between gap-4">
          <span className="font-display tracking-[0.35em] text-gold-deep text-sm">
            AUTEUR
          </span>
          <span className="text-xs text-faint tracking-wide">
            An AI film studio · Screenplay by Claude · Frames by diffusion ·
            Cut by you
          </span>
        </div>
      </footer>
    </main>
  );
}
