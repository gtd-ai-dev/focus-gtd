-- FocusGTD v3 Migration: Soft delete (deleted_at) for items and lists

alter table public.gtd_items
  add column if not exists deleted_at timestamptz null;

alter table public.gtd_lists
  add column if not exists deleted_at timestamptz null;

create index if not exists idx_gtd_items_not_deleted
  on public.gtd_items(user_id, deleted_at)
  where deleted_at is null;
