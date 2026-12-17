-- FocusGTD Schema (Supabase / PostgreSQL)
-- Run this in Supabase SQL Editor.

create extension if not exists "pgcrypto";

-- 1. Customizable GTD Lists per user
create table if not exists public.gtd_lists (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  slug text not null,
  name text not null,
  icon text not null default 'list',
  color text not null default '#2564cf',
  position int not null default 0,
  is_inbox boolean not null default false,
  is_system boolean not null default false,
  deleted_at timestamptz null,
  created_at timestamptz not null default now(),
  unique (user_id, slug)
);

-- 2. Customizable @Contexts per user
create table if not exists public.gtd_contexts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null,
  color text not null default '#4b5563',
  created_at timestamptz not null default now(),
  unique (user_id, name)
);

-- 3. GTD Items (Tasks, Projects, Waiting For, Someday/Maybe)
create table if not exists public.gtd_items (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  list_id uuid not null references public.gtd_lists(id) on delete cascade,
  project_id uuid null references public.gtd_items(id) on delete set null,
  context_id uuid null references public.gtd_contexts(id) on delete set null,
  title text not null,
  notes text not null default '',
  next_action text not null default '',
  status text not null default 'pending' check (status in ('pending', 'in_progress', 'paused', 'done', 'canceled')),
  due_date date null,
  waiting_for text null,
  is_project boolean not null default false,
  is_important boolean not null default false,
  is_my_day boolean not null default false,
  steps jsonb not null default '[]'::jsonb,
  recurrence text null,
  source text not null default 'web',
  deleted_at timestamptz null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 4. Customizable GTD Workflow Preferences per user
create table if not exists public.user_gtd_preferences (
  user_id uuid primary key references auth.users(id) on delete cascade,
  workflow_style text not null default 'balanced' check (workflow_style in ('simple', 'balanced', 'strict')),
  custom_ai_rules text not null default '',
  updated_at timestamptz not null default now()
);

-- 5. MCP Bearer Tokens per user (stored as SHA-256 hash)
create table if not exists public.mcp_tokens (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null,
  token_hash text not null unique,
  token_prefix text not null,
  last_used_at timestamptz null,
  created_at timestamptz not null default now()
);

-- Indexes
create index if not exists idx_gtd_items_user_list on public.gtd_items(user_id, list_id);
create index if not exists idx_gtd_items_user_status on public.gtd_items(user_id, status);
create index if not exists idx_gtd_lists_user_pos on public.gtd_lists(user_id, position);
create index if not exists idx_mcp_tokens_hash on public.mcp_tokens(token_hash);

-- Row Level Security (RLS)
alter table public.gtd_lists enable row level security;
alter table public.gtd_contexts enable row level security;
alter table public.gtd_items enable row level security;
alter table public.user_gtd_preferences enable row level security;
alter table public.mcp_tokens enable row level security;

create policy "Users manage own lists" on public.gtd_lists
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

create policy "Users manage own contexts" on public.gtd_contexts
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

create policy "Users manage own items" on public.gtd_items
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

create policy "Users manage own preferences" on public.user_gtd_preferences
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

create policy "Users manage own mcp tokens" on public.mcp_tokens
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- Auto-update updated_at
create or replace function public.set_updated_at()
returns trigger as $$
begin
  new.updated_at = now();
  return new;
end;
$$ language plpgsql;

drop trigger if exists trg_gtd_items_updated_at on public.gtd_items;
create trigger trg_gtd_items_updated_at
  before update on public.gtd_items
  for each row execute function public.set_updated_at();

-- Seed default customizable GTD template on user signup
create or replace function public.handle_new_user_gtd()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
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

drop trigger if exists on_auth_user_created_gtd on auth.users;
create trigger on_auth_user_created_gtd
  after insert on auth.users
  for each row execute function public.handle_new_user_gtd();

-- Explicit schema & table grants for Supabase API roles
grant usage on schema public to anon, authenticated, service_role;
grant all on all tables in schema public to authenticated, service_role;
grant all on all sequences in schema public to authenticated, service_role;
