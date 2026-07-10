-- AUTEUR schema
create extension if not exists "pgcrypto";

create table if not exists public.projects (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  title text not null default 'Untitled Production',
  logline text,
  genre text,
  tone text,
  status text not null default 'draft' check (status in ('draft','scripted','in_production','wrapped')),
  screenplay jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.shots (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects(id) on delete cascade,
  scene_no int not null default 1,
  shot_no int not null default 1,
  sort int not null default 0,
  description text not null default '',
  camera text,
  duration_seconds int not null default 5,
  dialogue text,
  narration text,
  image_prompt text,
  video_prompt text,
  image_url text,
  video_url text,
  audio_url text,
  status text not null default 'idle' check (status in ('idle','framing','framed','animating','animated','failed')),
  created_at timestamptz not null default now()
);

create index if not exists shots_project_idx on public.shots(project_id, sort);
create index if not exists projects_user_idx on public.projects(user_id, updated_at desc);

alter table public.projects enable row level security;
alter table public.shots enable row level security;

drop policy if exists "own projects" on public.projects;
create policy "own projects" on public.projects
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists "own shots" on public.shots;
create policy "own shots" on public.shots
  for all using (
    exists (select 1 from public.projects p where p.id = project_id and p.user_id = auth.uid())
  ) with check (
    exists (select 1 from public.projects p where p.id = project_id and p.user_id = auth.uid())
  );

create or replace function public.touch_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end $$;

drop trigger if exists projects_touch on public.projects;
create trigger projects_touch before update on public.projects
  for each row execute function public.touch_updated_at();
