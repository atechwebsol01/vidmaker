import { notFound, redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import Studio from "@/components/studio/Studio";
import type { Project, Shot } from "@/lib/types";

export default async function StudioPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const { data: project } = await supabase
    .from("projects")
    .select("*")
    .eq("id", id)
    .single();

  if (!project) notFound();

  const { data: shots } = await supabase
    .from("shots")
    .select("*")
    .eq("project_id", id)
    .order("sort", { ascending: true });

  return (
    <Studio
      initialProject={project as Project}
      initialShots={(shots ?? []) as Shot[]}
    />
  );
}
