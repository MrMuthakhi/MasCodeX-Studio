-- Run once using the Supabase SQL Editor. Do not disable RLS.
create table if not exists public.user_workspaces (
  user_id uuid primary key references auth.users(id) on delete cascade,
  state jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);
create table if not exists public.project_files (
  owner_id uuid not null references auth.users(id) on delete cascade,
  project_id text not null,
  path text not null,
  content text not null default '',
  updated_at timestamptz not null default now(),
  primary key(owner_id,project_id,path),
  constraint path_length check(length(path) between 1 and 200),
  constraint content_length check(octet_length(content) <= 80000)
);
create index if not exists project_files_owner_project_idx on public.project_files(owner_id,project_id);
alter table public.user_workspaces enable row level security;
alter table public.project_files enable row level security;

create policy "workspace owner reads" on public.user_workspaces for select to authenticated using (auth.uid() = user_id);
create policy "workspace owner inserts" on public.user_workspaces for insert to authenticated with check (auth.uid() = user_id);
create policy "workspace owner updates" on public.user_workspaces for update to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "files owner reads" on public.project_files for select to authenticated using (auth.uid() = owner_id);
create policy "files owner inserts" on public.project_files for insert to authenticated with check (auth.uid() = owner_id);
create policy "files owner updates" on public.project_files for update to authenticated using (auth.uid() = owner_id) with check (auth.uid() = owner_id);
create policy "files owner deletes" on public.project_files for delete to authenticated using (auth.uid() = owner_id);

-- Explicit role grants; RLS still enforces owner-only access.
grant select, insert, update, delete on public.user_workspaces to authenticated;
grant select, insert, update, delete on public.project_files to authenticated;
revoke all on public.user_workspaces from anon;
revoke all on public.project_files from anon;
