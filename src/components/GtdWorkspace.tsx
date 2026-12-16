"use client";

import { useState, useMemo, useRef } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import type {
  GtdContext,
  GtdItem,
  GtdList,
  McpTokenInfo,
  UserGtdPreferences,
} from "@/lib/types";
import { McpModal } from "./McpModal";
import { DiagnosticModal } from "./DiagnosticModal";
import { PreferencesModal } from "./PreferencesModal";
import {
  Inbox,
  Zap,
  FolderKanban,
  Clock,
  Sparkles,
  Archive,
  ListTodo,
  Plus,
  Check,
  Menu,
  X,
  Search,
  Plug,
  SlidersHorizontal,
  LogOut,
  Trash2,
  Calendar,
  Tag,
  UserCheck,
  FolderPlus,
  Bot,
} from "lucide-react";

interface GtdWorkspaceProps {
  userEmail: string;
  userId: string;
  initialLists: GtdList[];
  initialContexts: GtdContext[];
  initialItems: GtdItem[];
  initialPreferences: UserGtdPreferences;
  initialTokens: McpTokenInfo[];
}

function ListIcon({ icon, color }: { icon: string; color: string }) {
  const props = { className: "w-4 h-4 shrink-0", style: { color } };
  switch (icon) {
    case "inbox":
      return <Inbox {...props} />;
    case "zap":
      return <Zap {...props} />;
    case "folder":
      return <FolderKanban {...props} />;
    case "clock":
      return <Clock {...props} />;
    case "sparkles":
      return <Sparkles {...props} />;
    case "archive":
      return <Archive {...props} />;
    default:
      return <ListTodo {...props} />;
  }
}

export function GtdWorkspace({
  userEmail,
  userId,
  initialLists,
  initialContexts,
  initialItems,
  initialPreferences,
  initialTokens,
}: GtdWorkspaceProps) {
  const router = useRouter();
  const supabase = useMemo(() => createClient(), []);
  const debounceTimers = useRef<Record<string, ReturnType<typeof setTimeout>>>(
    {}
  );

  const [lists, setLists] = useState<GtdList[]>(initialLists);
  const [contexts, setContexts] = useState<GtdContext[]>(initialContexts);
  const [items, setItems] = useState<GtdItem[]>(initialItems);
  const [preferences, setPreferences] =
    useState<UserGtdPreferences>(initialPreferences);
  const [tokens, setTokens] = useState<McpTokenInfo[]>(initialTokens);

  const [activeListId, setActiveListId] = useState<string>(
    initialLists.find((l) => l.is_inbox)?.id ?? initialLists[0]?.id ?? ""
  );
  const [activeContextId, setActiveContextId] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [showDone, setShowDone] = useState(false);

  // Quick capture
  const [quickTitle, setQuickTitle] = useState("");
  const [capturing, setCapturing] = useState(false);

  // Custom list / context creation
  const [newListName, setNewListName] = useState("");
  const [addingList, setAddingList] = useState(false);
  const [newContextName, setNewContextName] = useState("");
  const [addingContext, setAddingContext] = useState(false);

  // Mobile drawer & detail drawer
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [selectedItemId, setSelectedItemId] = useState<string | null>(null);

  // Modals
  const [mcpOpen, setMcpOpen] = useState(false);
  const [diagOpen, setDiagOpen] = useState(false);
  const [prefsOpen, setPrefsOpen] = useState(false);

  const activeList = lists.find((l) => l.id === activeListId) ?? lists[0];
  const selectedItem = items.find((i) => i.id === selectedItemId) ?? null;

  const filteredItems = useMemo(() => {
    return items.filter((item) => {
      if (activeContextId) {
        if (item.context_id !== activeContextId) return false;
      } else if (activeListId && item.list_id !== activeListId) {
        return false;
      }

      if (!showDone && item.status === "done") return false;

      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const hit =
          item.title.toLowerCase().includes(q) ||
          item.next_action.toLowerCase().includes(q) ||
          item.notes.toLowerCase().includes(q);
        if (!hit) return false;
      }

      return true;
    });
  }, [items, activeListId, activeContextId, showDone, searchQuery]);

  async function handleQuickCapture(e: React.FormEvent) {
    e.preventDefault();
    const title = quickTitle.trim();
    if (!title || !activeList) return;
    setCapturing(true);

    try {
      const targetListId = activeContextId
        ? lists.find((l) => l.is_inbox)?.id ?? activeList.id
        : activeList.id;

      const { data, error } = await supabase
        .from("gtd_items")
        .insert({
          user_id: userId,
          list_id: targetListId,
          context_id: activeContextId,
          title,
          source: "web",
          status: "pending",
        })
        .select("*")
        .single();

      if (!error && data) {
        setItems((prev) => [data as GtdItem, ...prev]);
        setQuickTitle("");
      }
    } finally {
      setCapturing(false);
    }
  }

  async function toggleDone(item: GtdItem) {
    const nextStatus = item.status === "done" ? "pending" : "done";
    setItems((prev) =>
      prev.map((i) => (i.id === item.id ? { ...i, status: nextStatus } : i))
    );
    await supabase
      .from("gtd_items")
      .update({ status: nextStatus })
      .eq("id", item.id);
  }

  async function updateItem(
    itemId: string,
    patch: Partial<GtdItem>,
    debounceMs = 0
  ) {
    setItems((prev) =>
      prev.map((i) => (i.id === itemId ? { ...i, ...patch } : i))
    );

    const key = `${itemId}:${Object.keys(patch).sort().join(",")}`;
    if (debounceTimers.current[key]) {
      clearTimeout(debounceTimers.current[key]);
    }

    if (debounceMs > 0) {
      debounceTimers.current[key] = setTimeout(() => {
        supabase.from("gtd_items").update(patch).eq("id", itemId);
      }, debounceMs);
      return;
    }

    await supabase.from("gtd_items").update(patch).eq("id", itemId);
  }

  async function deleteItem(itemId: string) {
    setItems((prev) => prev.filter((i) => i.id !== itemId));
    if (selectedItemId === itemId) setSelectedItemId(null);
    await supabase.from("gtd_items").delete().eq("id", itemId);
  }

  async function handleCreateList(e: React.FormEvent) {
    e.preventDefault();
    const name = newListName.trim();
    if (!name) return;

    const slug = `${name
      .toLowerCase()
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/(^-|-$)/g, "")}-${Date.now().toString(36).slice(-4)}`;

    const { data, error } = await supabase
      .from("gtd_lists")
      .insert({
        user_id: userId,
        slug,
        name,
        icon: "list",
        color: "#2564cf",
        position: lists.length + 1,
        is_inbox: false,
        is_system: false,
      })
      .select("*")
      .single();

    if (!error && data) {
      setLists((prev) => [...prev, data as GtdList]);
      setNewListName("");
      setAddingList(false);
      setActiveContextId(null);
      setActiveListId(data.id);
    }
  }

  async function handleDeleteList(list: GtdList) {
    if (list.is_inbox) return;
    const { error } = await supabase.from("gtd_lists").delete().eq("id", list.id);
    if (!error) {
      const remaining = lists.filter((l) => l.id !== list.id);
      setLists(remaining);
      setItems((prev) => prev.filter((i) => i.list_id !== list.id));
      if (activeListId === list.id) {
        setActiveListId(remaining[0]?.id ?? "");
      }
    }
  }

  async function handleCreateContext(e: React.FormEvent) {
    e.preventDefault();
    const raw = newContextName.trim();
    if (!raw) return;
    const name = raw.startsWith("@") ? raw.toLowerCase() : `@${raw.toLowerCase()}`;

    const { data, error } = await supabase
      .from("gtd_contexts")
      .insert({ user_id: userId, name, color: "#038387" })
      .select("*")
      .single();

    if (!error && data) {
      setContexts((prev) => [...prev, data as GtdContext]);
      setNewContextName("");
      setAddingContext(false);
    }
  }

  async function handleSavePreferences(next: UserGtdPreferences) {
    setPreferences(next);
    await supabase.from("user_gtd_preferences").upsert({
      user_id: userId,
      workflow_style: next.workflow_style,
      custom_ai_rules: next.custom_ai_rules,
      updated_at: new Date().toISOString(),
    });
  }

  async function handleSignOut() {
    await supabase.auth.signOut();
    router.push("/login");
    router.refresh();
  }

  const sidebarContent = (
    <div className="flex flex-col h-full bg-white border-r border-slate-200/90 w-72">
      {/* Brand + User */}
      <div className="p-4 border-b border-slate-100 flex items-center justify-between">
        <div>
          <div className="font-bold text-slate-900 text-base flex items-center gap-2">
            <span className="w-2.5 h-2.5 rounded-full bg-[#2564cf]" />
            FocusGTD
          </div>
          <div className="text-[11px] text-slate-400 truncate max-w-[180px]">
            {userEmail}
          </div>
        </div>
        <button
          onClick={handleSignOut}
          className="p-1.5 rounded-lg text-slate-400 hover:text-red-600 hover:bg-slate-100"
          title="Sair"
        >
          <LogOut className="w-4 h-4" />
        </button>
      </div>

      {/* Lists */}
      <div className="flex-1 overflow-y-auto p-3 space-y-5">
        <div>
          <div className="px-2 mb-1.5 flex items-center justify-between">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              Minhas Listas GTD
            </span>
            <button
              type="button"
              onClick={() => setAddingList((v) => !v)}
              className="p-1 rounded hover:bg-slate-100 text-slate-500"
              title="Nova lista customizada"
            >
              <Plus className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="space-y-0.5">
            {lists.map((list) => {
              const count = items.filter(
                (i) => i.list_id === list.id && i.status !== "done"
              ).length;
              const isActive = !activeContextId && activeListId === list.id;
              return (
                <div
                  key={list.id}
                  className={`group flex items-center justify-between rounded-lg px-2.5 py-2 text-sm transition cursor-pointer ${
                    isActive
                      ? "bg-[#eff4ff] text-[#1d52ad] font-medium"
                      : "text-slate-700 hover:bg-slate-100"
                  }`}
                  onClick={() => {
                    setActiveContextId(null);
                    setActiveListId(list.id);
                    setMobileMenuOpen(false);
                  }}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <ListIcon icon={list.icon} color={list.color} />
                    <span className="truncate">{list.name}</span>
                  </div>
                  <div className="flex items-center gap-1">
                    {count > 0 && (
                      <span className="text-xs px-1.5 py-0.5 rounded-full bg-slate-200/70 text-slate-600 font-medium">
                        {count}
                      </span>
                    )}
                    {!list.is_inbox && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleDeleteList(list);
                        }}
                        className="opacity-0 group-hover:opacity-100 p-1 text-slate-400 hover:text-red-600"
                        title="Remover lista"
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          {addingList && (
            <form onSubmit={handleCreateList} className="mt-2 flex gap-1.5 px-1">
              <input
                type="text"
                autoFocus
                value={newListName}
                onChange={(e) => setNewListName(e.target.value)}
                placeholder="Nome da lista..."
                className="flex-1 px-2.5 py-1.5 text-xs border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#2564cf]/30"
              />
              <button
                type="submit"
                className="px-2.5 py-1.5 bg-[#2564cf] text-white text-xs rounded-lg"
              >
                Criar
              </button>
            </form>
          )}
        </div>

        {/* Contexts */}
        <div>
          <div className="px-2 mb-1.5 flex items-center justify-between">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              Contextos
            </span>
            <button
              type="button"
              onClick={() => setAddingContext((v) => !v)}
              className="p-1 rounded hover:bg-slate-100 text-slate-500"
              title="Novo @contexto"
            >
              <Plus className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="flex flex-wrap gap-1.5 px-1">
            {contexts.map((ctx) => {
              const selected = activeContextId === ctx.id;
              return (
                <button
                  key={ctx.id}
                  type="button"
                  onClick={() => {
                    setActiveContextId(selected ? null : ctx.id);
                    setMobileMenuOpen(false);
                  }}
                  className={`px-2.5 py-1 rounded-full text-xs font-medium transition cursor-pointer ${
                    selected
                      ? "bg-[#038387] text-white"
                      : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                  }`}
                >
                  {ctx.name}
                </button>
              );
            })}
          </div>

          {addingContext && (
            <form onSubmit={handleCreateContext} className="mt-2 flex gap-1.5 px-1">
              <input
                type="text"
                autoFocus
                value={newContextName}
                onChange={(e) => setNewContextName(e.target.value)}
                placeholder="@contexto..."
                className="flex-1 px-2.5 py-1.5 text-xs border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#038387]/30"
              />
              <button
                type="submit"
                className="px-2.5 py-1.5 bg-[#038387] text-white text-xs rounded-lg"
              >
                +
              </button>
            </form>
          )}
        </div>
      </div>

      {/* Bottom Tools */}
      <div className="p-3 border-t border-slate-100 space-y-1.5">
        <button
          type="button"
          onClick={() => setDiagOpen(true)}
          className="w-full px-3 py-2 rounded-lg text-xs font-medium bg-amber-50 hover:bg-amber-100 text-amber-800 flex items-center gap-2 transition cursor-pointer"
        >
          <Sparkles className="w-4 h-4 text-amber-600" />
          Diagnóstico GTD (🔴 🟡 🟢)
        </button>
        <button
          type="button"
          onClick={() => setMcpOpen(true)}
          className="w-full px-3 py-2 rounded-lg text-xs font-medium bg-[#eff4ff] hover:bg-[#dfeaff] text-[#1d52ad] flex items-center gap-2 transition cursor-pointer"
        >
          <Plug className="w-4 h-4" />
          Conectar IA (Claude / Gemini / Copilot)
        </button>
        <button
          type="button"
          onClick={() => setPrefsOpen(true)}
          className="w-full px-3 py-2 rounded-lg text-xs font-medium text-slate-600 hover:bg-slate-100 flex items-center gap-2 transition cursor-pointer"
        >
          <SlidersHorizontal className="w-4 h-4" />
          Customizar Fluxo GTD
        </button>
      </div>
    </div>
  );

  return (
    <div className="h-screen flex overflow-hidden bg-[#f5f6f8]">
      {/* Desktop Sidebar */}
      <aside className="hidden md:block shrink-0">{sidebarContent}</aside>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-40 md:hidden flex">
          <div className="relative z-10">{sidebarContent}</div>
          <div
            className="flex-1 bg-black/30"
            onClick={() => setMobileMenuOpen(false)}
          />
        </div>
      )}

      {/* Main Content */}
      <main className="flex-1 flex flex-col min-w-0 overflow-hidden">
        {/* Header */}
        <header className="bg-white/90 backdrop-blur-xs border-b border-slate-200/80 px-4 sm:px-6 py-3.5 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Abrir menu de listas"
              className="md:hidden p-2 rounded-lg hover:bg-slate-100 text-slate-600"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="min-w-0">
              <h1
                className="text-lg sm:text-xl font-bold truncate"
                style={{
                  color: activeContextId
                    ? "#038387"
                    : activeList?.color ?? "#2564cf",
                }}
              >
                {activeContextId
                  ? contexts.find((c) => c.id === activeContextId)?.name
                  : activeList?.name ?? "Inbox"}
              </h1>
              <p className="text-xs text-slate-400">
                {filteredItems.length}{" "}
                {filteredItems.length === 1 ? "item" : "itens"}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <div className="relative hidden sm:block">
              <Search className="w-4 h-4 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Buscar..."
                className="pl-8 pr-3 py-1.5 text-xs bg-slate-100 rounded-lg focus:outline-none focus:bg-white focus:ring-2 focus:ring-[#2564cf]/30 w-44"
              />
            </div>
            <button
              type="button"
              onClick={() => setShowDone((v) => !v)}
              className={`px-2.5 py-1.5 rounded-lg text-xs font-medium border transition cursor-pointer ${
                showDone
                  ? "bg-slate-800 text-white border-slate-800"
                  : "bg-white text-slate-600 border-slate-200 hover:bg-slate-50"
              }`}
            >
              {showDone ? "Ocultar concluídas" : "Ver concluídas"}
            </button>
          </div>
        </header>

        {/* Quick Capture + List */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-4">
          <form
            onSubmit={handleQuickCapture}
            className="bg-white rounded-xl border border-slate-200/90 shadow-xs px-4 py-3 flex items-center gap-3 focus-within:ring-2 focus-within:ring-[#2564cf]/30"
          >
            <Plus className="w-5 h-5 text-[#2564cf] shrink-0" />
            <input
              type="text"
              value={quickTitle}
              onChange={(e) => setQuickTitle(e.target.value)}
              disabled={capturing}
              placeholder={`Capturar em ${
                activeContextId
                  ? contexts.find((c) => c.id === activeContextId)?.name
                  : activeList?.name ?? "Inbox"
              }... (Pressione Enter)`}
              className="flex-1 text-sm bg-transparent focus:outline-none placeholder:text-slate-400"
            />
            {quickTitle.trim() && (
              <button
                type="submit"
                disabled={capturing}
                className="px-3 py-1.5 bg-[#2564cf] text-white text-xs font-medium rounded-lg shrink-0"
              >
                Adicionar
              </button>
            )}
          </form>

          {filteredItems.length === 0 ? (
            <div className="text-center py-14 text-slate-400">
              <p className="text-sm font-medium text-slate-500">
                Nada por aqui ainda.
              </p>
              <p className="text-xs mt-1">
                Capture acima ou envie tarefas direto pelo Claude, Gemini ou
                Copilot via MCP!
              </p>
            </div>
          ) : (
            <div className="space-y-1.5">
              {filteredItems.map((item) => {
                const ctx = contexts.find((c) => c.id === item.context_id);
                const isDone = item.status === "done";
                const isSelected = selectedItemId === item.id;

                return (
                  <div
                    key={item.id}
                    onClick={() => setSelectedItemId(item.id)}
                    className={`bg-white rounded-xl border px-4 py-3 flex items-start gap-3 transition cursor-pointer ${
                      isSelected
                        ? "border-[#2564cf] ring-1 ring-[#2564cf]/30"
                        : "border-slate-200/80 hover:border-slate-300"
                    }`}
                  >
                    <button
                      type="button"
                      aria-label={isDone ? "Marcar como pendente" : "Concluir item"}
                      onClick={(e) => {
                        e.stopPropagation();
                        toggleDone(item);
                      }}
                      className={`mt-0.5 w-5 h-5 rounded-full border-2 flex items-center justify-center shrink-0 transition cursor-pointer ${
                        isDone
                          ? "bg-[#2564cf] border-[#2564cf] text-white"
                          : "border-slate-300 hover:border-[#2564cf]"
                      }`}
                    >
                      {isDone && <Check className="w-3 h-3" />}
                    </button>

                    <div className="flex-1 min-w-0">
                      <div
                        className={`text-sm font-medium ${
                          isDone
                            ? "line-through text-slate-400"
                            : "text-slate-800"
                        }`}
                      >
                        {item.title}
                      </div>

                      {item.next_action && (
                        <div className="text-xs text-[#0f7b0f] mt-0.5">
                          ⚡ Próxima ação: {item.next_action}
                        </div>
                      )}

                      <div className="flex flex-wrap items-center gap-1.5 mt-1.5">
                        {ctx && (
                          <span className="text-[11px] px-2 py-0.5 rounded-full bg-teal-50 text-teal-700 font-medium">
                            {ctx.name}
                          </span>
                        )}
                        {item.is_project && (
                          <span className="text-[11px] px-2 py-0.5 rounded-full bg-purple-50 text-purple-700 font-medium">
                            Projeto
                          </span>
                        )}
                        {item.waiting_for && (
                          <span className="text-[11px] px-2 py-0.5 rounded-full bg-orange-50 text-orange-700 font-medium">
                            ⏳ {item.waiting_for}
                          </span>
                        )}
                        {item.due_date && (
                          <span className="text-[11px] px-2 py-0.5 rounded-full bg-slate-100 text-slate-600 flex items-center gap-1">
                            <Calendar className="w-3 h-3" />
                            {item.due_date}
                          </span>
                        )}
                        {item.source === "mcp" && (
                          <span className="text-[11px] px-2 py-0.5 rounded-full bg-blue-50 text-blue-700 flex items-center gap-1 font-medium">
                            <Bot className="w-3 h-3" />
                            via IA/MCP
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </main>

      {/* Right Detail / Clarify Panel */}
      {selectedItem && (
        <aside className="fixed inset-y-0 right-0 z-30 w-full sm:w-96 md:static bg-white border-l border-slate-200 flex flex-col shadow-xl md:shadow-none">
          <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-400">
              Esclarecer & Organizar
            </span>
            <button
              type="button"
              aria-label="Fechar painel de detalhes"
              onClick={() => setSelectedItemId(null)}
              className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="flex-1 overflow-y-auto p-5 space-y-4">
            <div>
              <label className="block text-xs font-medium text-slate-500 mb-1">
                Título capturado
              </label>
              <input
                type="text"
                value={selectedItem.title}
                onChange={(e) =>
                  updateItem(selectedItem.id, { title: e.target.value }, 450)
                }
                className="w-full px-3 py-2 text-sm font-medium border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#2564cf]/30"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-500 mb-1">
                ⚡ Próxima Ação (verbo físico e visível)
              </label>
              <input
                type="text"
                value={selectedItem.next_action}
                onChange={(e) =>
                  updateItem(selectedItem.id, { next_action: e.target.value }, 450)
                }
                placeholder="Ex: Ligar para clínica X e agendar..."
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0f7b0f]/30"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-500 mb-1 flex items-center gap-1">
                  <FolderPlus className="w-3.5 h-3.5" />
                  Lista GTD
                </label>
                <select
                  value={selectedItem.list_id}
                  onChange={(e) =>
                    updateItem(selectedItem.id, { list_id: e.target.value })
                  }
                  className="w-full px-2.5 py-2 text-xs border border-slate-200 rounded-lg bg-white"
                >
                  {lists.map((l) => (
                    <option key={l.id} value={l.id}>
                      {l.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-500 mb-1 flex items-center gap-1">
                  <Tag className="w-3.5 h-3.5" />
                  Contexto
                </label>
                <select
                  value={selectedItem.context_id ?? ""}
                  onChange={(e) =>
                    updateItem(selectedItem.id, {
                      context_id: e.target.value || null,
                    })
                  }
                  className="w-full px-2.5 py-2 text-xs border border-slate-200 rounded-lg bg-white"
                >
                  <option value="">Sem contexto</option>
                  {contexts.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-500 mb-1 flex items-center gap-1">
                  <Calendar className="w-3.5 h-3.5" />
                  Prazo
                </label>
                <input
                  type="date"
                  value={selectedItem.due_date ?? ""}
                  onChange={(e) =>
                    updateItem(selectedItem.id, {
                      due_date: e.target.value || null,
                    })
                  }
                  className="w-full px-2.5 py-2 text-xs border border-slate-200 rounded-lg"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-500 mb-1 flex items-center gap-1">
                  <UserCheck className="w-3.5 h-3.5" />
                  Aguardando de
                </label>
                <input
                  type="text"
                  value={selectedItem.waiting_for ?? ""}
                  onChange={(e) =>
                    updateItem(
                      selectedItem.id,
                      { waiting_for: e.target.value || null },
                      450
                    )
                  }
                  placeholder="Nome / Área"
                  className="w-full px-2.5 py-2 text-xs border border-slate-200 rounded-lg"
                />
              </div>
            </div>

            <label className="flex items-center gap-2 text-xs font-medium text-slate-700 cursor-pointer pt-1">
              <input
                type="checkbox"
                checked={selectedItem.is_project}
                onChange={(e) =>
                  updateItem(selectedItem.id, { is_project: e.target.checked })
                }
                className="rounded border-slate-300 text-[#2564cf]"
              />
              É um Projeto (exige 2 ou mais ações)
            </label>

            <div>
              <label className="block text-xs font-medium text-slate-500 mb-1">
                Anotações
              </label>
              <textarea
                rows={4}
                value={selectedItem.notes}
                onChange={(e) =>
                  updateItem(selectedItem.id, { notes: e.target.value }, 450)
                }
                placeholder="Detalhes, links, contexto adicional..."
                className="w-full p-3 text-xs border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#2564cf]/30"
              />
            </div>
          </div>

          <div className="p-4 border-t border-slate-100 flex justify-between items-center">
            <button
              type="button"
              onClick={() => deleteItem(selectedItem.id)}
              className="px-3 py-2 text-xs font-medium text-red-600 hover:bg-red-50 rounded-lg flex items-center gap-1.5 cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
              Excluir item
            </button>
            <button
              type="button"
              onClick={() => setSelectedItemId(null)}
              className="px-4 py-2 text-xs font-medium bg-[#2564cf] text-white rounded-lg cursor-pointer"
            >
              Pronto
            </button>
          </div>
        </aside>
      )}

      {/* Modals */}
      <McpModal
        open={mcpOpen}
        onClose={() => setMcpOpen(false)}
        tokens={tokens}
        onTokensChange={setTokens}
      />

      <DiagnosticModal
        open={diagOpen}
        onClose={() => setDiagOpen(false)}
        listName={activeList?.name ?? "Inbox"}
        items={filteredItems}
        workflowStyle={preferences.workflow_style}
        onSelectItem={(item) => setSelectedItemId(item.id)}
      />

      <PreferencesModal
        open={prefsOpen}
        onClose={() => setPrefsOpen(false)}
        preferences={preferences}
        onSave={handleSavePreferences}
      />
    </div>
  );
}
