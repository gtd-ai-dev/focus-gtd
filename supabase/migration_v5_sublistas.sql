-- FocusGTD v5: sub-listas (estilo Microsoft To Do) dentro dos grupos GTD.
-- Rode no Supabase SQL Editor. Idempotente: pode rodar mais de uma vez.
--
-- O que faz:
--  1) adiciona gtd_lists.parent_id (sub-lista pertence a um grupo/lista);
--  2) converte cada @contexto existente em sub-lista de "Próximas Ações" e move
--     para ela os itens que estavam em Próximas Ações com aquele contexto;
--  3) novos usuários passam a nascer com sub-listas (Casa, Rua...) em vez de contextos.
-- NÃO apaga nada: gtd_contexts e gtd_items.context_id continuam no banco.
-- Itens fora de Próximas Ações (ex.: Inbox) mantêm o context_id antigo, sem sub-lista.

alter table public.gtd_lists
  add column if not exists parent_id uuid null
  references public.gtd_lists(id) on delete cascade;

create index if not exists idx_gtd_lists_parent
  on public.gtd_lists(user_id, parent_id);

-- 2) contextos -> sub-listas de Próximas Ações
do $$
declare
  r record;
  v_parent uuid;
  v_new uuid;
  v_name text;
  v_pos int;
begin
  for r in select id, user_id, name, color from public.gtd_contexts loop
    select id into v_parent
      from public.gtd_lists
      where user_id = r.user_id and slug = 'next-actions' and deleted_at is null
      limit 1;
    if v_parent is null then
      continue;
    end if;

    v_name := initcap(regexp_replace(btrim(r.name), '^@+', ''));
    if v_name = '' then
      v_name := 'Sem nome';
    end if;

    select id into v_new
      from public.gtd_lists
      where user_id = r.user_id and parent_id = v_parent
        and lower(name) = lower(v_name) and deleted_at is null
      limit 1;

    if v_new is null then
      select coalesce(max(position), 10) + 1 into v_pos
        from public.gtd_lists where user_id = r.user_id;
      insert into public.gtd_lists
        (user_id, slug, name, icon, color, position, is_inbox, is_system, parent_id)
      values
        (r.user_id, 'ctx-' || substr(replace(r.id::text, '-', ''), 1, 8),
         v_name, 'list', coalesce(r.color, '#0f7b0f'), v_pos, false, false, v_parent)
      on conflict (user_id, slug) do nothing
      returning id into v_new;

      if v_new is null then
        select id into v_new from public.gtd_lists
          where user_id = r.user_id
            and slug = 'ctx-' || substr(replace(r.id::text, '-', ''), 1, 8);
      end if;
    end if;

    update public.gtd_items
      set list_id = v_new
      where user_id = r.user_id
        and context_id = r.id
        and list_id = v_parent
        and deleted_at is null;
  end loop;
end $$;

-- 3) template de novos usuários: sub-listas em vez de contextos
create or replace function public.handle_new_user_gtd()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_name text;
  v_phone text;
  v_next uuid;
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

  select id into v_next from public.gtd_lists
    where user_id = new.id and slug = 'next-actions';

  insert into public.gtd_lists (user_id, slug, name, icon, color, position, is_inbox, is_system, parent_id) values
    (new.id, 'ctx-computador', 'Computador', 'list', '#0f7b0f', 11, false, false, v_next),
    (new.id, 'ctx-telefone', 'Telefone', 'list', '#0f7b0f', 12, false, false, v_next),
    (new.id, 'ctx-casa', 'Casa', 'list', '#0f7b0f', 13, false, false, v_next),
    (new.id, 'ctx-rua', 'Rua', 'list', '#0f7b0f', 14, false, false, v_next),
    (new.id, 'ctx-trabalho', 'Trabalho', 'list', '#0f7b0f', 15, false, false, v_next);

  insert into public.user_gtd_preferences (user_id, workflow_style, custom_ai_rules)
  values (new.id, 'balanced', '');

  return new;
end;
$$;

revoke execute on function public.handle_new_user_gtd() from public, anon, authenticated;
