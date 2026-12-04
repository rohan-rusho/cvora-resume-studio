-- CVora — Supabase schema (v1.3.0)
--
-- Run this once in your Supabase project's SQL editor (Dashboard → SQL
-- Editor → New query → paste → Run). It creates one table per CVora data
-- collection and locks them down with row-level security:
--
--   * NO public read on any table. A CV is private work.
--   * Only the SIGNED-IN OWNER can read or write their own rows
--     (every policy is auth.uid() = owner).
--
-- After running it: Authentication → Users → Add user, create your account
-- (email + password). Then in CVora (Dashboard → Account Settings → Cloud
-- sync) paste the project URL + anon key from Settings → API, sign in with
-- that account, and press "Push my CVs to cloud".
--
-- The same Supabase project can serve DevFolio too: run both schema files in
-- the same SQL editor. Never use the service_role key in the site. The anon
-- key is safe to ship: it only grants what these policies allow.

create table if not exists cvora_resumes (
  id text primary key,
  owner uuid not null references auth.users (id),
  data jsonb not null,
  updated_at timestamptz not null default now()
);

create table if not exists cvora_letters (
  id text primary key,
  owner uuid not null references auth.users (id),
  data jsonb not null,
  updated_at timestamptz not null default now()
);

create table if not exists cvora_applications (
  id text primary key,
  owner uuid not null references auth.users (id),
  data jsonb not null,
  updated_at timestamptz not null default now()
);

create table if not exists cvora_versions (
  id text primary key,
  owner uuid not null references auth.users (id),
  resume_id text not null,
  data jsonb not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists cvora_settings (
  id text primary key,
  owner uuid not null references auth.users (id),
  data jsonb not null,
  updated_at timestamptz not null default now()
);

alter table cvora_resumes enable row level security;
alter table cvora_letters enable row level security;
alter table cvora_applications enable row level security;
alter table cvora_versions enable row level security;
alter table cvora_settings enable row level security;

-- Owner-only access on every table: select, insert, update and delete.
create policy "Owner read" on cvora_resumes
  for select using (auth.uid() = owner);
create policy "Owner write" on cvora_resumes
  for all using (auth.uid() = owner) with check (auth.uid() = owner);

create policy "Owner read" on cvora_letters
  for select using (auth.uid() = owner);
create policy "Owner write" on cvora_letters
  for all using (auth.uid() = owner) with check (auth.uid() = owner);

create policy "Owner read" on cvora_applications
  for select using (auth.uid() = owner);
create policy "Owner write" on cvora_applications
  for all using (auth.uid() = owner) with check (auth.uid() = owner);

create policy "Owner read" on cvora_versions
  for select using (auth.uid() = owner);
create policy "Owner write" on cvora_versions
  for all using (auth.uid() = owner) with check (auth.uid() = owner);

create policy "Owner read" on cvora_settings
  for select using (auth.uid() = owner);
create policy "Owner write" on cvora_settings
  for all using (auth.uid() = owner) with check (auth.uid() = owner);
