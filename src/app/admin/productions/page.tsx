import { revalidatePath } from "next/cache";
import { createAdminClient } from "@/lib/supabase/admin";

export const dynamic = "force-dynamic";

async function adminDeleteProduction(formData: FormData) {
  "use server";
  const id = String(formData.get("id") || "");
  if (!id) return;
  const supabase = createAdminClient();
  await supabase.from("projects").delete().eq("id", id);
  revalidatePath("/admin/productions");
  revalidatePath("/admin");
}

export default async function AdminProductions() {
  const supabase = createAdminClient();

  const [{ data: usersPage }, { data: projects }, { data: shots }] =
    await Promise.all([
      supabase.auth.admin.listUsers({ page: 1, perPage: 1000 }),
      supabase
        .from("projects")
        .select("id,title,status,genre,created_at,user_id")
        .order("created_at", { ascending: false }),
      supabase.from("shots").select("project_id,image_url,video_url"),
    ]);

  const emailById = new Map(
    (usersPage?.users ?? []).map((u) => [u.id, u.email ?? "—"])
  );

  const shotStats = new Map<string, { total: number; framed: number; motion: number }>();
  for (const s of shots ?? []) {
    const stat = shotStats.get(s.project_id) ?? { total: 0, framed: 0, motion: 0 };
    stat.total += 1;
    if (s.image_url) stat.framed += 1;
    if (s.video_url) stat.motion += 1;
    shotStats.set(s.project_id, stat);
  }

  return (
    <div>
      <p className="font-serif italic text-gold text-lg">The slate, studio-wide</p>
      <h1 className="font-display text-3xl sm:text-4xl tracking-[0.06em] mt-2">
        PRODUCTIONS
      </h1>
      <div className="hairline mt-8 mb-10" />

      <div className="card rounded-md overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-line text-left">
              <th className="px-5 py-4 text-[0.62rem] uppercase tracking-[0.25em] text-muted font-medium">
                Title
              </th>
              <th className="px-5 py-4 text-[0.62rem] uppercase tracking-[0.25em] text-muted font-medium">
                Director
              </th>
              <th className="px-5 py-4 text-[0.62rem] uppercase tracking-[0.25em] text-muted font-medium">
                Status
              </th>
              <th className="px-5 py-4 text-[0.62rem] uppercase tracking-[0.25em] text-muted font-medium text-right">
                Shots · Framed · Motion
              </th>
              <th className="px-5 py-4 text-[0.62rem] uppercase tracking-[0.25em] text-muted font-medium">
                Created
              </th>
              <th className="px-5 py-4" />
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {(projects ?? []).map((p) => {
              const stat = shotStats.get(p.id) ?? { total: 0, framed: 0, motion: 0 };
              return (
                <tr key={p.id} className="hover:bg-panel-2/60 transition-colors">
                  <td className="px-5 py-3.5 text-ivory max-w-[220px] truncate">
                    {p.title}
                  </td>
                  <td className="px-5 py-3.5 text-muted max-w-[200px] truncate">
                    {emailById.get(p.user_id) ?? "—"}
                  </td>
                  <td className="px-5 py-3.5">
                    <span className="text-[0.6rem] uppercase tracking-[0.2em] text-gold border border-line rounded-full px-2.5 py-0.5">
                      {p.status}
                    </span>
                  </td>
                  <td className="px-5 py-3.5 text-muted text-right tabular-nums">
                    {stat.total} · {stat.framed} · {stat.motion}
                  </td>
                  <td className="px-5 py-3.5 text-muted tabular-nums">
                    {new Date(p.created_at).toLocaleDateString(undefined, {
                      month: "short",
                      day: "numeric",
                      year: "numeric",
                    })}
                  </td>
                  <td className="px-5 py-3.5 text-right">
                    <form action={adminDeleteProduction}>
                      <input type="hidden" name="id" value={p.id} />
                      <button
                        className="text-[0.6rem] uppercase tracking-[0.2em] text-faint hover:text-crimson border border-line rounded-full px-3 py-1"
                        title="Delete production"
                      >
                        Delete
                      </button>
                    </form>
                  </td>
                </tr>
              );
            })}
            {(projects ?? []).length === 0 && (
              <tr>
                <td colSpan={6} className="px-5 py-10 text-center text-faint font-serif italic">
                  No productions yet.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
