-- FocusGTD v4 Migration: user profiles (name + optional phone) and security hardening.
-- Idempotent: safe to run more than once.

-- 1) Profiles table -----------------------------------------------------------
create table if not exists public.profiles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null default '' check (char_length(full_name) <= 120),
  -- E.164 format (e.g. +5511999999999). Optional.
  phone text null check (phone is null or phone ~ '^\+[1-9][0-9]{6,14}$'),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.profiles enable row level security;

drop policy if exists "Users read own profile" on public.profiles;
create policy "Users read own profile" on public.profiles
  for select using (auth.uid() = user_id);

drop policy if exists "Users insert own profile" on public.profiles;
create policy "Users insert own profile" on public.profiles
  for insert with check (auth.uid() = user_id);

drop policy if exists "Users update own profile" on public.profiles;
create policy "Users update own profile" on public.profiles
  for update using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- Profiles are removed through ON DELETE CASCADE only; no client-side delete.
revoke all on public.profiles from anon;
grant select, insert, update on public.profiles to authenticated;
grant all on public.profiles to service_role;

-- 2) updated_at trigger with a pinned search_path (Security Advisor warning) ----
create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists trg_profiles_updated_at on public.profiles;
create trigger trg_profiles_updated_at
  before update on public.profiles
  for each row execute function public.set_updated_at();

-- 3) Signup trigger: GTD template + profile --------------------------------------
-- user_metadata is client-controlled, so everything read from it is sanitized.
create or replace function public.handle_new_user_gtd()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_name text;
  v_phone text;
begin
  v_name := left(btrim(coalesce(new.raw_user_meta_data ->> 'full_name', '')), 120);
  v_phone := nullif(btrim(coalesce(new.raw_user_meta_data ->> 'phone', '')), '');
  if v_phone is not null and v_phone !~ '^\+[1-9][0-9]{6,14}$' then
    v_phone := null;
  end if;

  insert into public.profiles (user_id, full_name, phone)
  values (new.id, v_name, v_phone)
  on conflict (user_id) do nothing;

  insert into public.gtd_lists (user_id, slug, name, icon, color, position, is_inbox, is_system) values
    (new.id, 'inbox', 'Inbox', 'inbox', '#2564cf', 1, true, true),
    (new.id, 'next-actions', 'Próximas Ações', 'zap', '#0f7b0f', 2, false, true),
    (new.id, 'projects', 'Projetos', 'folder', '#8764b8', 3, false, true),
    (new.id, 'waiting-for', 'Aguardando Resposta', 'clock', '#ca5010', 4, false, true),
    (new.id, 'someday', 'Algum Dia / Talvez', 'sparkles', '#038387', 5, false, true),
    (new.id, 'archive', 'Concluídas / Arquivo', 'archive', '#605e5c', 6, false, true);

  insert into public.gtd_contexts (user_id, name, color) values
    (new.id, '@computador', '#2564cf'),
    (new.id, '@telefone', '#038387'),
    (new.id, '@casa', '#0f7b0f'),
    (new.id, '@rua', '#ca5010'),
    (new.id, '@trabalho', '#8764b8');

  insert into public.user_gtd_preferences (user_id, workflow_style, custom_ai_rules)
  values (new.id, 'balanced', '');

  return new;
end;
$$;

-- Trigger functions must never be callable through the REST/RPC API
-- (Security Advisor: SECURITY DEFINER function executable by anon/authenticated).
revoke execute on function public.handle_new_user_gtd() from public, anon, authenticated;
revoke execute on function public.set_updated_at() from public, anon, authenticated;

-- 4) Backfill profiles for users that signed up before this migration -----------
insert into public.profiles (user_id, full_name)
select u.id, ''
from auth.users u
on conflict (user_id) do nothing;
