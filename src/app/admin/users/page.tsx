import { createAdminClient } from "@/lib/supabase/admin";

export const dynamic = "force-dynamic";

export default async function AdminUsers() {
  const supabase = createAdminClient();

  const [{ data: usersPage }, { data: projects }] = await Promise.all([
    supabase.auth.admin.listUsers({ page: 1, perPage: 1000 }),
    supabase.from("projects").select("id,user_id"),
  ]);

  const users = (usersPage?.users ?? []).sort(
    (a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
  );
  const projectCount = new Map<string, number>();
  for (const p of projects ?? []) {
    projectCount.set(p.user_id, (projectCount.get(p.user_id) ?? 0) + 1);
  }

  return (
    <div>
      <p className="font-serif italic text-gold text-lg">The roster</p>
      <h1 className="font-display text-3xl sm:text-4xl tracking-[0.06em] mt-2">
        DIRECTORS
      </h1>
      <div className="hairline mt-8 mb-10" />

      <div className="card rounded-md overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-line text-left">
              <th className="px-5 py-4 text-[0.62rem] uppercase tracking-[0.25em] text-muted font-medium">
                Email
              </th>
              <th className="px-5 py-4 text-[0.62rem] uppercase tracking-[0.25em] text-muted font-medium">
                Joined
              </th>
              <th className="px-5 py-4 text-[0.62rem] uppercase tracking-[0.25em] text-muted font-medium">
                Last sign-in
              </th>
              <th className="px-5 py-4 text-[0.62rem] uppercase tracking-[0.25em] text-muted font-medium text-right">
                Productions
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {users.map((u) => (
              <tr key={u.id} className="hover:bg-panel-2/60 transition-colors">
                <td className="px-5 py-3.5 text-ivory">{u.email ?? "—"}</td>
                <td className="px-5 py-3.5 text-muted tabular-nums">
                  {new Date(u.created_at).toLocaleDateString(undefined, {
                    year: "numeric",
                    month: "short",
                    day: "numeric",
                  })}
                </td>
                <td className="px-5 py-3.5 text-muted tabular-nums">
                  {u.last_sign_in_at
                    ? new Date(u.last_sign_in_at).toLocaleDateString(undefined, {
                        month: "short",
                        day: "numeric",
                      })
                    : "never"}
                </td>
                <td className="px-5 py-3.5 text-ivory text-right tabular-nums">
                  {projectCount.get(u.id) ?? 0}
                </td>
              </tr>
            ))}
            {users.length === 0 && (
              <tr>
                <td colSpan={4} className="px-5 py-10 text-center text-faint font-serif italic">
                  No directors yet.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
