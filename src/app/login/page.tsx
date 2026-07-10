"use client";

import { Suspense, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";

function LoginForm() {
  const router = useRouter();
  const params = useSearchParams();
  const next = params.get("next") || "/dashboard";

  const [mode, setMode] = useState<"signin" | "signup">("signin");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    setNotice(null);
    const supabase = createClient();

    if (mode === "signup") {
      const { data, error } = await supabase.auth.signUp({
        email,
        password,
        options: {
          emailRedirectTo: `${window.location.origin}/auth/callback?next=${encodeURIComponent(next)}`,
        },
      });
      if (error) {
        setError(error.message);
      } else if (data.session) {
        router.push(next);
        router.refresh();
        return;
      } else {
        setNotice(
          "Almost there — check your inbox and confirm your email to take your seat."
        );
      }
    } else {
      const { error } = await supabase.auth.signInWithPassword({
        email,
        password,
      });
      if (error) {
        setError(error.message);
      } else {
        router.push(next);
        router.refresh();
        return;
      }
    }
    setBusy(false);
  }

  return (
    <main className="relative min-h-screen flex items-center justify-center px-6">
      <div className="vignette" />
      <div
        aria-hidden
        className="absolute inset-0"
        style={{
          background:
            "radial-gradient(50% 40% at 50% 30%, rgba(201,169,106,0.10), transparent 70%)",
        }}
      />

      <div className="relative z-10 w-full max-w-md rise">
        <div className="text-center mb-10">
          <Link
            href="/"
            className="font-display text-2xl tracking-[0.35em] text-gold-bright"
          >
            AUTEUR
          </Link>
          <p className="font-serif italic text-muted mt-3">
            {mode === "signin"
              ? "Welcome back to the lot."
              : "Every studio needs a name on the door."}
          </p>
        </div>

        <div className="card rounded-md p-8">
          <div className="flex rounded-sm border border-line mb-8 overflow-hidden">
            {(["signin", "signup"] as const).map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => {
                  setMode(m);
                  setError(null);
                  setNotice(null);
                }}
                className={`flex-1 py-2.5 text-[0.65rem] uppercase tracking-[0.22em] transition-colors ${
                  mode === m
                    ? "bg-gold text-ink font-bold"
                    : "text-muted hover:text-ivory"
                }`}
              >
                {m === "signin" ? "Sign In" : "Join the Studio"}
              </button>
            ))}
          </div>

          <form onSubmit={submit} className="space-y-5">
            <div>
              <label className="block text-[0.65rem] uppercase tracking-[0.22em] text-muted mb-2">
                Email
              </label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className="field w-full rounded-sm px-4 py-3 text-sm"
              />
            </div>
            <div>
              <label className="block text-[0.65rem] uppercase tracking-[0.22em] text-muted mb-2">
                Password
              </label>
              <input
                type="password"
                required
                minLength={6}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="field w-full rounded-sm px-4 py-3 text-sm"
              />
            </div>

            {error && (
              <p className="text-sm text-crimson border border-crimson/40 bg-crimson/10 rounded-sm px-4 py-3">
                {error}
              </p>
            )}
            {notice && (
              <p className="text-sm text-gold-bright border border-gold/40 bg-gold/10 rounded-sm px-4 py-3">
                {notice}
              </p>
            )}

            <button
              type="submit"
              disabled={busy}
              className="btn-gold w-full rounded-sm py-3.5 text-xs uppercase tracking-[0.25em]"
            >
              {busy
                ? "One moment…"
                : mode === "signin"
                  ? "Enter the Studio"
                  : "Take Your Seat"}
            </button>
          </form>
        </div>

        <p className="text-center text-xs text-faint mt-8 tracking-wide">
          Lights down in 3… 2… 1…
        </p>
      </div>
    </main>
  );
}

export default function LoginPage() {
  return (
    <Suspense>
      <LoginForm />
    </Suspense>
  );
}
