import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { isAdminEmail } from "@/lib/supabase/admin";
import AdminNav from "./AdminNav";

export default async function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login?next=/admin");
  if (!isAdminEmail(user.email)) redirect("/dashboard");

  return (
    <main className="min-h-screen">
      <header className="border-b border-line bg-ink/85 backdrop-blur-md sticky top-0 z-40">
        <nav className="mx-auto max-w-7xl px-6 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-4 min-w-0">
            <Link
              href="/dashboard"
              className="font-display text-lg tracking-[0.35em] text-gold-bright shrink-0"
            >
              AUTEUR
            </Link>
            <span className="text-[0.6rem] uppercase tracking-[0.25em] text-ink bg-gold rounded-full px-3 py-1 font-bold shrink-0">
              Front Office
            </span>
          </div>
          <AdminNav />
        </nav>
      </header>
      <div className="mx-auto max-w-7xl px-6 py-12">{children}</div>
    </main>
  );
}
