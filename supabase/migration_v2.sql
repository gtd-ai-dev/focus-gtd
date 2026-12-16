-- FocusGTD v2 Migration: My Day, Important, Subtask Steps, Recurrence, and Canceled status

alter table public.gtd_items
  add column if not exists is_important boolean not null default false,
  add column if not exists is_my_day boolean not null default false,
  add column if not exists steps jsonb not null default '[]'::jsonb,
  add column if not exists recurrence text null;

alter table public.gtd_items drop constraint if exists gtd_items_status_check;
alter table public.gtd_items
  add constraint gtd_items_status_check
  check (status in ('pending', 'in_progress', 'paused', 'done', 'canceled'));
