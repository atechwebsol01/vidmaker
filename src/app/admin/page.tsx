import Link from "next/link";
import { createAdminClient } from "@/lib/supabase/admin";

export const dynamic = "force-dynamic";

async function count(table: string, notNullColumn?: string) {
  const supabase = createAdminClient();
  let query = supabase.from(table).select("*", { count: "exact", head: true });
  if (notNullColumn) query = query.not(notNullColumn, "is", null);
  const { count: c } = await query;
  return c ?? 0;
}

export default async function AdminOverview() {
  const supabase = createAdminClient();

  const [
    { data: usersPage },
    projects,
    shots,
    frames,
    clips,
    voices,
    { data: recentProjects },
  ] = await Promise.all([
    supabase.auth.admin.listUsers({ page: 1, perPage: 1000 }),
    count("projects"),
    count("shots"),
    count("shots", "image_url"),
    count("shots", "video_url"),
    count("shots", "audio_url"),
    supabase
      .from("projects")
      .select("id,title,status,logline,created_at,user_id")
      .order("created_at", { ascending: false })
      .limit(6),
  ]);

  const users = usersPage?.users ?? [];
  const emailById = new Map(users.map((u) => [u.id, u.email ?? "—"]));
  const weekAgo = Date.now() - 7 * 24 * 3600 * 1000;
  const newThisWeek = users.filter(
    (u) => new Date(u.created_at).getTime() > weekAgo
  ).length;

  const stats = [
    { label: "Directors", value: users.length, sub: `+${newThisWeek} this week` },
    { label: "Productions", value: projects, sub: "all time" },
    { label: "Shots on the books", value: shots, sub: "across all films" },
    { label: "Frames printed", value: frames, sub: "text → image" },
    { label: "Shots in motion", value: clips, sub: "video generated" },
    { label: "Voiceovers", value: voices, sub: "lines recorded" },
  ];

  return (
    <div>
      <p className="font-serif italic text-gold text-lg">The front office</p>
      <h1 className="font-display text-3xl sm:text-4xl tracking-[0.06em] mt-2">
        STUDIO OVERVIEW
      </h1>
      <div className="hairline mt-8 mb-10" />

      <div className="grid grid-cols-2 md:grid-cols-3 gap-5">
        {stats.map((s) => (
          <div key={s.label} className="card rounded-md p-6">
            <p className="text-[0.62rem] uppercase tracking-[0.25em] text-muted">
              {s.label}
            </p>
            <p className="text-4xl font-light text-ivory mt-3 tabular-nums">
              {s.value.toLocaleString()}
            </p>
            <p className="text-xs text-faint mt-2">{s.sub}</p>
          </div>
        ))}
      </div>

      <div className="grid lg:grid-cols-2 gap-8 mt-12">
        <div>
          <div className="flex items-end justify-between mb-4">
            <h2 className="font-display text-lg tracking-[0.1em]">
              LATEST SIGNUPS
            </h2>
            <Link
              href="/admin/users"
              className="text-[0.65rem] uppercase tracking-[0.2em] text-gold hover:text-gold-bright"
            >
              All directors →
            </Link>
          </div>
          <div className="card rounded-md divide-y divide-line">
            {users
              .slice()
              .sort(
                (a, b) =>
                  new Date(b.created_at).getTime() -
                  new Date(a.created_at).getTime()
              )
              .slice(0, 6)
              .map((u) => (
                <div key={u.id} className="px-5 py-3.5 flex items-center justify-between gap-4">
                  <span className="text-sm text-ivory truncate">{u.email}</span>
                  <span className="text-xs text-faint shrink-0 tabular-nums">
                    {new Date(u.created_at).toLocaleDateString(undefined, {
                      month: "short",
                      day: "numeric",
                    })}
                  </span>
                </div>
              ))}
            {users.length === 0 && (
              <p className="px-5 py-8 text-sm text-faint font-serif italic">
                No directors yet.
              </p>
            )}
          </div>
        </div>

        <div>
          <div className="flex items-end justify-between mb-4">
            <h2 className="font-display text-lg tracking-[0.1em]">
              LATEST PRODUCTIONS
            </h2>
            <Link
              href="/admin/productions"
              className="text-[0.65rem] uppercase tracking-[0.2em] text-gold hover:text-gold-bright"
            >
              All productions →
            </Link>
          </div>
          <div className="card rounded-md divide-y divide-line">
            {(recentProjects ?? []).map((p) => (
              <div key={p.id} className="px-5 py-3.5">
                <div className="flex items-center justify-between gap-4">
                  <span className="text-sm text-ivory truncate">{p.title}</span>
                  <span className="text-[0.6rem] uppercase tracking-[0.2em] text-gold border border-line rounded-full px-2.5 py-0.5 shrink-0">
                    {p.status}
                  </span>
                </div>
                <p className="text-xs text-faint mt-1 truncate">
                  {emailById.get(p.user_id) ?? "—"}
                </p>
              </div>
            ))}
            {(recentProjects ?? []).length === 0 && (
              <p className="px-5 py-8 text-sm text-faint font-serif italic">
                No productions yet.
              </p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
