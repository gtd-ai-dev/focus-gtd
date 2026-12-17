import type { SupabaseClient } from "@supabase/supabase-js";
import type {
  GtdContext,
  GtdItem,
  GtdList,
  GtdStep,
  ItemStatus,
  UserGtdPreferences,
} from "./types";

export async function getUserStructure(supabase: SupabaseClient, userId: string) {
  const [listsRes, contextsRes, prefsRes] = await Promise.all([
    supabase
      .from("gtd_lists")
      .select("*")
      .eq("user_id", userId)
      .is("deleted_at", null)
      .order("position", { ascending: true }),
    supabase
      .from("gtd_contexts")
      .select("*")
      .eq("user_id", userId)
      .order("name", { ascending: true }),
    supabase
      .from("user_gtd_preferences")
      .select("*")
      .eq("user_id", userId)
      .maybeSingle(),
  ]);

  if (listsRes.error) throw listsRes.error;
  if (contextsRes.error) throw contextsRes.error;

  return {
    lists: (listsRes.data ?? []) as GtdList[],
    contexts: (contextsRes.data ?? []) as GtdContext[],
    preferences: (prefsRes.data ?? {
      user_id: userId,
      workflow_style: "balanced",
      custom_ai_rules: "",
      updated_at: new Date().toISOString(),
    }) as UserGtdPreferences,
  };
}

async function resolveListId(
  supabase: SupabaseClient,
  userId: string,
  listSlugOrId?: string
): Promise<string> {
  const { data: lists, error } = await supabase
    .from("gtd_lists")
    .select("id, slug, name, is_inbox")
    .eq("user_id", userId)
    .is("deleted_at", null)
    .order("position", { ascending: true });

  if (error) throw error;
  if (!lists || lists.length === 0) {
    throw new Error("Nenhuma lista GTD encontrada para este usuário.");
  }

  if (!listSlugOrId) {
    const inbox = lists.find((l) => l.is_inbox) ?? lists[0];
    return inbox.id;
  }

  const normalized = listSlugOrId.trim().toLowerCase();
  const match = lists.find(
    (l) =>
      l.id === listSlugOrId ||
      l.slug.toLowerCase() === normalized ||
      l.name.toLowerCase() === normalized
  );

  if (!match) {
    throw new Error(`Lista "${listSlugOrId}" não encontrada.`);
  }

  return match.id;
}

async function resolveContextId(
  supabase: SupabaseClient,
  userId: string,
  contextNameOrId?: string | null
): Promise<string | null> {
  if (!contextNameOrId) return null;

  const { data: contexts, error } = await supabase
    .from("gtd_contexts")
    .select("id, name")
    .eq("user_id", userId);

  if (error) throw error;
  const normalized = contextNameOrId.trim().toLowerCase();
  const withAt = normalized.startsWith("@") ? normalized : `@${normalized}`;

  const match = (contexts ?? []).find(
    (c) =>
      c.id === contextNameOrId ||
      c.name.toLowerCase() === normalized ||
      c.name.toLowerCase() === withAt
  );

  if (match) return match.id;

  // Auto-create custom context when requested by user/MCP
  const { data: created, error: createErr } = await supabase
    .from("gtd_contexts")
    .insert({ user_id: userId, name: withAt, color: "#2564cf" })
    .select("id")
    .single();

  if (createErr) throw createErr;
  return created.id;
}

export async function captureItem(
  supabase: SupabaseClient,
  userId: string,
  input: {
    title: string;
    notes?: string;
    listSlugOrId?: string;
    contextNameOrId?: string;
    dueDate?: string;
    isImportant?: boolean;
    isMyDay?: boolean;
    steps?: GtdStep[];
    recurrence?: string;
    source?: string;
  }
): Promise<GtdItem> {
  const listId = await resolveListId(supabase, userId, input.listSlugOrId);
  const contextId = await resolveContextId(supabase, userId, input.contextNameOrId);

  const { data, error } = await supabase
    .from("gtd_items")
    .insert({
      user_id: userId,
      list_id: listId,
      context_id: contextId,
      title: input.title.trim(),
      notes: input.notes?.trim() ?? "",
      due_date: input.dueDate ?? null,
      is_important: input.isImportant ?? false,
      is_my_day: input.isMyDay ?? false,
      steps: input.steps ?? [],
      recurrence: input.recurrence ?? null,
      source: input.source ?? "web",
      status: "pending",
    })
    .select("*")
    .single();

  if (error) throw error;
  return data as GtdItem;
}

export async function listItems(
  supabase: SupabaseClient,
  userId: string,
  filters: {
    listSlugOrId?: string;
    contextNameOrId?: string;
    status?: ItemStatus;
  } = {}
): Promise<GtdItem[]> {
  let query = supabase
    .from("gtd_items")
    .select("*")
    .eq("user_id", userId)
    .is("deleted_at", null)
    .order("created_at", { ascending: false });

  if (filters.listSlugOrId) {
    const listId = await resolveListId(supabase, userId, filters.listSlugOrId);
    query = query.eq("list_id", listId);
  }

  if (filters.contextNameOrId) {
    const contextId = await resolveContextId(supabase, userId, filters.contextNameOrId);
    if (contextId) query = query.eq("context_id", contextId);
  }

  if (filters.status) {
    query = query.eq("status", filters.status);
  }

  const { data, error } = await query;
  if (error) throw error;
  return (data ?? []) as GtdItem[];
}

export async function clarifyAndOrganizeItem(
  supabase: SupabaseClient,
  userId: string,
  input: {
    itemId: string;
    targetListSlugOrId?: string;
    title?: string;
    nextAction?: string;
    contextNameOrId?: string | null;
    isProject?: boolean;
    isImportant?: boolean;
    isMyDay?: boolean;
    steps?: GtdStep[];
    recurrence?: string | null;
    waitingFor?: string | null;
    dueDate?: string | null;
    notes?: string;
    status?: ItemStatus;
  }
): Promise<GtdItem> {
  const updates: Record<string, unknown> = {};

  if (input.targetListSlugOrId) {
    updates.list_id = await resolveListId(supabase, userId, input.targetListSlugOrId);
  }
  if (input.contextNameOrId !== undefined) {
    updates.context_id = await resolveContextId(supabase, userId, input.contextNameOrId);
  }
  if (input.title !== undefined) updates.title = input.title.trim();
  if (input.nextAction !== undefined) updates.next_action = input.nextAction.trim();
  if (input.isProject !== undefined) updates.is_project = input.isProject;
  if (input.isImportant !== undefined) updates.is_important = input.isImportant;
  if (input.isMyDay !== undefined) updates.is_my_day = input.isMyDay;
  if (input.steps !== undefined) updates.steps = input.steps;
  if (input.recurrence !== undefined) updates.recurrence = input.recurrence;
  if (input.waitingFor !== undefined) updates.waiting_for = input.waitingFor;
  if (input.dueDate !== undefined) updates.due_date = input.dueDate;
  if (input.notes !== undefined) updates.notes = input.notes;
  if (input.status !== undefined) updates.status = input.status;

  const { data, error } = await supabase
    .from("gtd_items")
    .update(updates)
    .eq("id", input.itemId)
    .eq("user_id", userId)
    .select("*")
    .single();

  if (error) throw error;
  return data as GtdItem;
}

export async function getWeeklyReviewSummary(supabase: SupabaseClient, userId: string) {
  const [{ lists, contexts, preferences }, items] = await Promise.all([
    getUserStructure(supabase, userId),
    listItems(supabase, userId),
  ]);

  const today = new Date().toISOString().slice(0, 10);
  const activeItems = items.filter(
    (i) => i.status !== "done" && i.status !== "canceled"
  );
  const listCounts = lists.map((list) => ({
    slug: list.slug,
    name: list.name,
    is_inbox: list.is_inbox,
    pending_count: activeItems.filter((i) => i.list_id === list.id).length,
  }));

  const inboxList = lists.find((l) => l.is_inbox);
  const inboxItems = inboxList
    ? activeItems.filter((i) => i.list_id === inboxList.id)
    : [];

  const overdueItems = activeItems.filter(
    (i) => i.due_date !== null && i.due_date < today
  );

  return {
    workflow_style: preferences.workflow_style,
    custom_ai_rules: preferences.custom_ai_rules,
    total_active: activeItems.length,
    total_done: items.filter((i) => i.status === "done").length,
    list_counts: listCounts,
    inbox_items_to_clarify: inboxItems,
    overdue_items: overdueItems,
    contexts_available: contexts.map((c) => c.name),
  };
}
