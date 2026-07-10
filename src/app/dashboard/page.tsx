import Link from "next/link";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import type { Project } from "@/lib/types";

const STATUS_LABEL: Record<Project["status"], string> = {
  draft: "In Development",
  scripted: "Scripted",
  in_production: "In Production",
  wrapped: "Wrapped",
};

async function newProduction() {
  "use server";
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const { data, error } = await supabase
    .from("projects")
    .insert({ user_id: user.id, title: "Untitled Production" })
    .select("id")
    .single();

  if (error || !data) {
    throw new Error(error?.message || "Could not create production");
  }
  redirect(`/studio/${data.id}`);
}

async function signOut() {
  "use server";
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/");
}

async function deleteProduction(formData: FormData) {
  "use server";
  const id = String(formData.get("id") || "");
  if (!id) return;
  const supabase = await createClient();
  await supabase.from("projects").delete().eq("id", id);
  revalidatePath("/dashboard");
}

export default async function Dashboard() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const { data: projects } = await supabase
    .from("projects")
    .select("*")
    .order("updated_at", { ascending: false });

  const list = (projects ?? []) as Project[];

  return (
    <main className="min-h-screen">
      <div className="vignette" />

      <header className="border-b border-line bg-ink/80 backdrop-blur-md sticky top-0 z-40">
        <nav className="mx-auto max-w-6xl px-6 h-16 flex items-center justify-between">
          <Link
            href="/"
            className="font-display text-lg tracking-[0.35em] text-gold-bright"
          >
            AUTEUR
          </Link>
          <div className="flex items-center gap-5">
            <span className="hidden sm:block text-xs text-faint tracking-wide">
              {user.email}
            </span>
            <form action={signOut}>
              <button className="btn-ghost rounded-sm px-4 py-2 text-[0.65rem] uppercase tracking-[0.2em]">
                Sign Out
              </button>
            </form>
          </div>
        </nav>
      </header>

      <section className="relative z-10 mx-auto max-w-6xl px-6 py-16">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-6">
          <div>
            <p className="font-serif italic text-gold text-lg">The slate</p>
            <h1 className="font-display text-3xl sm:text-5xl tracking-[0.06em] mt-2">
              YOUR PRODUCTIONS
            </h1>
          </div>
          <form action={newProduction}>
            <button className="btn-gold rounded-sm px-8 py-3.5 text-xs uppercase tracking-[0.22em]">
              + New Production
            </button>
          </form>
        </div>
        <div className="hairline mt-10 mb-12" />

        {list.length === 0 ? (
          <div className="card rounded-md py-24 px-8 text-center">
            <p className="font-display text-2xl tracking-[0.1em] text-muted">
              AN EMPTY LOT
            </p>
            <p className="font-serif italic text-faint mt-4 max-w-md mx-auto">
              No productions yet. Every great film began as a blank page —
              yours begins with one sentence.
            </p>
            <form action={newProduction} className="mt-8">
              <button className="btn-gold rounded-sm px-10 py-4 text-xs uppercase tracking-[0.22em]">
                Start Your First Film
              </button>
            </form>
          </div>
        ) : (
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {list.map((p) => (
              <div key={p.id} className="card rounded-md overflow-hidden group relative">
                <Link href={`/studio/${p.id}`} className="block">
                  <div className="aspect-video bg-ink-2 border-b border-line relative flex items-center justify-center overflow-hidden">
                    <span className="font-display text-2xl tracking-[0.15em] text-gold-deep/60 px-6 text-center leading-snug group-hover:text-gold transition-colors">
                      {p.title.toUpperCase()}
                    </span>
                    <div className="absolute bottom-3 left-3 text-[0.6rem] uppercase tracking-[0.25em] text-faint border border-line rounded-full px-3 py-1 bg-ink/60">
                      {STATUS_LABEL[p.status]}
                    </div>
                  </div>
                  <div className="p-5">
                    <h3 className="text-ivory font-semibold truncate">{p.title}</h3>
                    <p className="text-sm text-muted mt-1.5 line-clamp-2 font-serif italic min-h-[2.5rem]">
                      {p.logline || "Awaiting its logline…"}
                    </p>
                    <p className="text-[0.65rem] text-faint mt-3 tracking-widest uppercase">
                      {new Date(p.updated_at).toLocaleDateString(undefined, {
                        month: "short",
                        day: "numeric",
                        year: "numeric",
                      })}
                    </p>
                  </div>
                </Link>
                <form action={deleteProduction} className="absolute top-3 right-3 opacity-0 group-hover:opacity-100 transition-opacity">
                  <input type="hidden" name="id" value={p.id} />
                  <button
                    className="text-[0.6rem] uppercase tracking-[0.2em] text-faint hover:text-crimson border border-line rounded-full px-3 py-1 bg-ink/70"
                    title="Delete production"
                  >
                    ✕
                  </button>
                </form>
              </div>
            ))}
          </div>
        )}
      </section>
    </main>
  );
}
