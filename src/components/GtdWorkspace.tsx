"use client";

import { useState, useMemo, useRef, useEffect } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import type {
  GtdItem,
  GtdList,
  GtdStep,
  ItemStatus,
  McpTokenInfo,
  UserGtdPreferences,
} from "@/lib/types";
import { McpModal } from "./McpModal";
import { AuthorCredit } from "./AuthorCredit";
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
  UserCheck,
  FolderPlus,
  Bot,
  Sun,
  Star,
  ChevronDown,
  ChevronRight,
  Repeat,
  RefreshCw,
  GripVertical,
  Undo2,
  AlertTriangle,
  CheckSquare,
  Download,
  MoreHorizontal,
} from "lucide-react";

interface GtdWorkspaceProps {
  userEmail: string;
  userName?: string;
  userId: string;
  initialLists: GtdList[];
  initialItems: GtdItem[];
  initialPreferences: UserGtdPreferences;
  initialTokens: McpTokenInfo[];
}

type SmartView = "my_day" | "important" | null;

interface ToastState {
  message: string;
  undo?: () => Promise<void>;
}

interface ConfirmDialogState {
  title: string;
  description: string;
  confirmLabel: string;
  onConfirm: () => Promise<void>;
}

const SYSTEM_SLUGS = [
  "inbox",
  "next-actions",
  "waiting-for",
  "someday",
  "projects",
  "archive",
];

const LIST_TOOLTIPS: Record<string, string> = {
  inbox: "Caixa de entrada: capture tudo aqui e depois esclareça ou arraste",
  "next-actions": "Próximas Ações: tarefas físicas e visíveis prontas para fazer",
  projects: "Projetos: demandas com 2+ ações (arraste itens para cá para virar Projeto)",
  "waiting-for": "Aguardando Resposta: itens delegados ou dependendo de alguém",
  someday: "Algum Dia / Talvez: ideias para o futuro sem compromisso agora",
  archive: "Concluídas / Arquivo: histórico de itens finalizados",
};

const STATUS_META: Record<
  ItemStatus,
  { label: string; badgeClass: string }
> = {
  pending: { label: "Pendente", badgeClass: "bg-slate-100 text-slate-600" },
  in_progress: {
    label: "🔄 Em andamento",
    badgeClass: "bg-blue-50 text-blue-700",
  },
  paused: { label: "⏸️ Pausado", badgeClass: "bg-amber-50 text-amber-700" },
  done: { label: "✅ Concluído", badgeClass: "bg-emerald-50 text-emerald-700" },
  canceled: { label: "❌ Cancelado", badgeClass: "bg-rose-50 text-rose-700" },
};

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

function addDaysIso(days: number): string {
  const d = new Date();
  d.setDate(d.getDate() + days);
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const dd = String(d.getDate()).padStart(2, "0");
  return `${yyyy}-${mm}-${dd}`;
}

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

export function GtdWorkspace({
  userEmail,
  userName,
  userId,
  initialLists,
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
  const [items, setItems] = useState<GtdItem[]>(
    initialItems.map((i) => ({ ...i, steps: Array.isArray(i.steps) ? i.steps : [] }))
  );
  const [preferences, setPreferences] =
    useState<UserGtdPreferences>(initialPreferences);
  const [tokens, setTokens] = useState<McpTokenInfo[]>(initialTokens);

  const [smartView, setSmartView] = useState<SmartView>(null);
  const [activeListId, setActiveListId] = useState<string>(
    initialLists.find((l) => l.is_inbox)?.id ?? initialLists[0]?.id ?? ""
  );
  const [expanded, setExpanded] = useState<Record<string, boolean>>({});
  const [collapsedGroups, setCollapsedGroups] = useState<Record<string, boolean>>({});
  const [searchQuery, setSearchQuery] = useState("");
  const [completedOpen, setCompletedOpen] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [draggingItemId, setDraggingItemId] = useState<string | null>(null);
  const [dragOverTarget, setDragOverTarget] = useState<string | null>(null);
  const [toast, setToast] = useState<ToastState | null>(null);
  const [mobileSearchOpen, setMobileSearchOpen] = useState(false);
  const [installPrompt, setInstallPrompt] =
    useState<BeforeInstallPromptEvent | null>(null);
  const [isIosSafari, setIsIosSafari] = useState(false);
  const [isStandalone, setIsStandalone] = useState(false);
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const captureInputRef = useRef<HTMLInputElement | null>(null);

  // Quick capture & steps
  const [quickTitle, setQuickTitle] = useState("");
  const [capturing, setCapturing] = useState(false);
  const [newStepTitle, setNewStepTitle] = useState("");

  // Custom list / context creation
  const [newListName, setNewListName] = useState("");
  const [addingList, setAddingList] = useState(false);
  const [addingSubFor, setAddingSubFor] = useState<string | null>(null);
  const [newSubName, setNewSubName] = useState("");
  const [menuFor, setMenuFor] = useState<string | null>(null);
  const [menuPos, setMenuPos] = useState<{
    left: number;
    top?: number;
    bottom?: number;
  }>({ left: 8, top: 8 });
  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [renameValue, setRenameValue] = useState("");

  // Mobile drawer & detail drawer
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [selectedItemId, setSelectedItemId] = useState<string | null>(null);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [lastClickedId, setLastClickedId] = useState<string | null>(null);
  const [confirmDialog, setConfirmDialog] =
    useState<ConfirmDialogState | null>(null);

  // Modals
  const [mcpOpen, setMcpOpen] = useState(false);
  const [diagOpen, setDiagOpen] = useState(false);
  const [prefsOpen, setPrefsOpen] = useState(false);

  useEffect(() => {
    try {
      const raw = localStorage.getItem("gtd-sidebar-expanded-v2");
      if (raw) setExpanded((prev) => ({ ...prev, ...JSON.parse(raw) }));
    } catch {}
  }, []);

  function toggleExpanded(key: string, current: boolean) {
    setExpanded((prev) => {
      const next = { ...prev, [key]: !current };
      try {
        localStorage.setItem("gtd-sidebar-expanded-v2", JSON.stringify(next));
      } catch {}
      return next;
    });
  }

  const activeList = lists.find((l) => l.id === activeListId) ?? lists[0];
  const selectedItem = items.find((i) => i.id === selectedItemId) ?? null;

  const isActiveStatus = (s: ItemStatus) =>
    s !== "done" && s !== "canceled";

  const sortLists = (a: GtdList, b: GtdList) =>
    a.position - b.position || a.name.localeCompare(b.name);
  const childrenOf = (id: string) =>
    lists.filter((l) => l.parent_id === id).sort(sortLists);
  const activeChildIds = useMemo(
    () => lists.filter((l) => l.parent_id === activeListId).map((l) => l.id),
    [lists, activeListId]
  );

  const scopedItems = useMemo(() => {
    return items.filter((item) => {
      if (smartView === "my_day") {
        if (!item.is_my_day) return false;
      } else if (smartView === "important") {
        if (!item.is_important) return false;
      } else if (
        activeListId &&
        item.list_id !== activeListId &&
        !activeChildIds.includes(item.list_id)
      ) {
        return false;
      }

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
  }, [items, smartView, activeListId, activeChildIds, searchQuery]);

  const activeItems = useMemo(
    () => scopedItems.filter((i) => isActiveStatus(i.status)),
    [scopedItems]
  );
  const completedItems = useMemo(
    () => scopedItems.filter((i) => !isActiveStatus(i.status)),
    [scopedItems]
  );

  const groupBySublist = !smartView && activeChildIds.length > 0;

  const sublistGroups = useMemo(() => {
    if (!groupBySublist) return [];
    const groups = lists
      .filter((l) => l.parent_id === activeListId)
      .sort((x, y) => x.position - y.position || x.name.localeCompare(y.name))
      .map((l) => ({
        key: l.id,
        name: l.name,
        items: activeItems.filter((i) => i.list_id === l.id),
      }));
    groups.push({
      key: "direct",
      name: "Sem sub-lista",
      items: activeItems.filter((i) => i.list_id === activeListId),
    });
    return groups.filter((g) => g.items.length > 0);
  }, [groupBySublist, lists, activeListId, activeItems]);

  const myDayCount = useMemo(
    () => items.filter((i) => i.is_my_day && isActiveStatus(i.status)).length,
    [items]
  );
  const importantCount = useMemo(
    () => items.filter((i) => i.is_important && isActiveStatus(i.status)).length,
    [items]
  );

  async function handleRefresh() {
    setRefreshing(true);
    try {
      const { data } = await supabase
        .from("gtd_items")
        .select("*")
        .eq("user_id", userId)
        .is("deleted_at", null)
        .order("created_at", { ascending: false });
      if (data) {
        setItems(
          (data as GtdItem[]).map((i) => ({
            ...i,
            steps: Array.isArray(i.steps) ? i.steps : [],
          }))
        );
      }
    } finally {
      setRefreshing(false);
    }
  }

  async function handleQuickCapture(e: React.FormEvent) {
    e.preventDefault();
    const title = quickTitle.trim();
    if (!title || !activeList) return;
    setCapturing(true);

    try {
      const inboxId = lists.find((l) => l.is_inbox)?.id ?? activeList.id;
      const targetListId =
        smartView ? inboxId : activeList.id;

      const { data, error } = await supabase
        .from("gtd_items")
        .insert({
          user_id: userId,
          list_id: targetListId,
          title,
          is_my_day: smartView === "my_day",
          is_important: smartView === "important",
          source: "web",
          status: "pending",
        })
        .select("*")
        .single();

      if (!error && data) {
        setItems((prev) => [
          { ...(data as GtdItem), steps: [] },
          ...prev,
        ]);
        setQuickTitle("");
      }
    } finally {
      setCapturing(false);
    }
  }

  async function toggleDone(item: GtdItem) {
    const prevStatus = item.status;
    const nextStatus: ItemStatus = item.status === "done" ? "pending" : "done";
    await updateItem(item.id, { status: nextStatus });
    if (nextStatus === "done") {
      showToast(`"${item.title}" concluído`, async () => {
        await updateItem(item.id, { status: prevStatus });
      });
    }
  }

  async function toggleImportant(item: GtdItem) {
    const nextVal = !item.is_important;
    setItems((prev) =>
      prev.map((i) => (i.id === item.id ? { ...i, is_important: nextVal } : i))
    );
    await supabase
      .from("gtd_items")
      .update({ is_important: nextVal })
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

  async function handleAddStep(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedItem || !newStepTitle.trim()) return;
    const nextSteps: GtdStep[] = [
      ...(selectedItem.steps ?? []),
      {
        id: crypto.randomUUID(),
        title: newStepTitle.trim(),
        done: false,
      },
    ];
    setNewStepTitle("");
    await updateItem(selectedItem.id, { steps: nextSteps });
  }

  async function handleToggleStep(stepId: string) {
    if (!selectedItem) return;
    const nextSteps = (selectedItem.steps ?? []).map((s) =>
      s.id === stepId ? { ...s, done: !s.done } : s
    );
    await updateItem(selectedItem.id, { steps: nextSteps });
  }

  async function handleRemoveStep(stepId: string) {
    if (!selectedItem) return;
    const nextSteps = (selectedItem.steps ?? []).filter((s) => s.id !== stepId);
    await updateItem(selectedItem.id, { steps: nextSteps });
  }

  async function bulkUpdateItems(
    targetIds: string[],
    patchBuilder: (item: GtdItem) => Partial<GtdItem>
  ) {
    if (targetIds.length === 0) return;
    const prevSnapshots = items
      .filter((i) => targetIds.includes(i.id))
      .map((i) => ({ id: i.id, prev: { ...i } }));

    setItems((prev) =>
      prev.map((i) =>
        targetIds.includes(i.id) ? { ...i, ...patchBuilder(i) } : i
      )
    );

    const samplePatch = patchBuilder(
      items.find((i) => i.id === targetIds[0])!
    );
    await supabase
      .from("gtd_items")
      .update(samplePatch)
      .in("id", targetIds);

    return async () => {
      for (const snap of prevSnapshots) {
        await updateItem(snap.id, {
          list_id: snap.prev.list_id,
          context_id: snap.prev.context_id,
          is_project: snap.prev.is_project,
          is_my_day: snap.prev.is_my_day,
          is_important: snap.prev.is_important,
          status: snap.prev.status,
          deleted_at: snap.prev.deleted_at,
        });
      }
    };
  }

  function requestDeleteItems(targetIds: string[]) {
    const count = targetIds.length;
    if (count === 0) return;
    const firstItem = items.find((i) => i.id === targetIds[0]);
    setConfirmDialog({
      title:
        count === 1
          ? `Excluir "${firstItem?.title ?? "item"}"?`
          : `Excluir ${count} itens selecionados?`,
      description:
        "Os itens serão movidos para a lixeira (soft delete) e você poderá desfazer em seguida.",
      confirmLabel: count === 1 ? "Excluir item" : `Excluir ${count} itens`,
      onConfirm: async () => {
        const now = new Date().toISOString();
        setItems((prev) => prev.filter((i) => !targetIds.includes(i.id)));
        if (selectedItemId && targetIds.includes(selectedItemId)) {
          setSelectedItemId(null);
        }
        setSelectedIds((prev) => prev.filter((id) => !targetIds.includes(id)));
        await supabase
          .from("gtd_items")
          .update({ deleted_at: now })
          .in("id", targetIds);

        const restoredItems = items.filter((i) => targetIds.includes(i.id));
        showToast(
          count === 1
            ? `"${firstItem?.title ?? "Item"}" excluído`
            : `${count} itens excluídos`,
          async () => {
            await supabase
              .from("gtd_items")
              .update({ deleted_at: null })
              .in("id", targetIds);
            setItems((prev) => [
              ...restoredItems.map((i) => ({ ...i, deleted_at: null })),
              ...prev,
            ]);
          }
        );
      },
    });
  }

  function showToast(message: string, undo?: () => Promise<void>) {
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    setToast({ message, undo });
    toastTimerRef.current = setTimeout(() => {
      setToast(null);
    }, 6000);
  }

  async function handleUndoToast() {
    if (!toast?.undo) return;
    const undoFn = toast.undo;
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    setToast(null);
    await undoFn();
  }

  useEffect(() => {
    const standalone =
      window.matchMedia("(display-mode: standalone)").matches ||
      (window.navigator as unknown as { standalone?: boolean }).standalone === true;
    setIsStandalone(standalone);

    const ua = window.navigator.userAgent.toLowerCase();
    const isIos = /iphone|ipad|ipod/.test(ua);
    const isSafari = /safari/.test(ua) && !/crios|fxios|edgios/.test(ua);
    setIsIosSafari(isIos && isSafari && !standalone);

    function onBeforeInstallPrompt(e: Event) {
      e.preventDefault();
      setInstallPrompt(e as BeforeInstallPromptEvent);
    }
    window.addEventListener("beforeinstallprompt", onBeforeInstallPrompt);
    return () =>
      window.removeEventListener("beforeinstallprompt", onBeforeInstallPrompt);
  }, []);

  async function handleInstallApp() {
    if (installPrompt) {
      await installPrompt.prompt();
      const { outcome } = await installPrompt.userChoice;
      if (outcome === "accepted") {
        setInstallPrompt(null);
        showToast("FocusGTD instalado no seu dispositivo!");
      }
      return;
    }
    if (isIosSafari) {
      showToast(
        "No iPhone/iPad: toque em Compartilhar (↑) e depois em 'Adicionar à Tela de Início'"
      );
    }
  }
  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      const tag = (e.target as HTMLElement | null)?.tagName;
      const isTyping =
        tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT";

      if (e.key === "Escape") {
        setSelectedItemId(null);
        setSelectedIds([]);
        setConfirmDialog(null);
        setMcpOpen(false);
        setDiagOpen(false);
        setPrefsOpen(false);
        setMobileMenuOpen(false);
        return;
      }

      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "a" && !isTyping) {
        e.preventDefault();
        setSelectedItemId(null);
        setSelectedIds(activeItems.map((i) => i.id));
        return;
      }

      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "z" && toast?.undo) {
        e.preventDefault();
        handleUndoToast();
        return;
      }

      if (!isTyping && (e.key.toLowerCase() === "n" || e.key === "/")) {
        e.preventDefault();
        captureInputRef.current?.focus();
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  });

  function getDragTargetIds(): string[] {
    if (!draggingItemId) return [];
    if (selectedIds.includes(draggingItemId) && selectedIds.length > 1) {
      return selectedIds;
    }
    return [draggingItemId];
  }

  async function handleDropOnList(list: GtdList) {
    const targetIds = getDragTargetIds();
    setDraggingItemId(null);
    setDragOverTarget(null);
    if (targetIds.length === 0) return;

    const patch: Partial<GtdItem> = { list_id: list.id };
    let suffix = "";

    if (list.slug === "projects") {
      patch.is_project = true;
      suffix = " (Projeto)";
    } else if (groupSlugOf(list) === "archive") {
      patch.status = "done";
      suffix = " (Concluído)";
    } else if (groupSlugOf(list) === "waiting-for" && targetIds.length === 1) {
      const single = items.find((i) => i.id === targetIds[0]);
      if (single && !single.waiting_for) setSelectedItemId(single.id);
    }

    const undoFn = await bulkUpdateItems(targetIds, () => patch);
    setSelectedIds([]);
    const label =
      targetIds.length === 1
        ? `Movido para ${list.name}${suffix}`
        : `${targetIds.length} itens movidos para ${list.name}${suffix}`;
    showToast(label, undoFn);
  }

  async function handleDropOnSmartView(view: "my_day" | "important") {
    const targetIds = getDragTargetIds();
    setDraggingItemId(null);
    setDragOverTarget(null);
    if (targetIds.length === 0) return;

    if (view === "my_day") {
      const undoFn = await bulkUpdateItems(targetIds, () => ({
        is_my_day: true,
      }));
      setSelectedIds([]);
      showToast(
        targetIds.length === 1
          ? "Adicionado a ☀️ Meu Dia"
          : `${targetIds.length} itens adicionados a ☀️ Meu Dia`,
        undoFn
      );
    } else {
      const undoFn = await bulkUpdateItems(targetIds, () => ({
        is_important: true,
      }));
      setSelectedIds([]);
      showToast(
        targetIds.length === 1
          ? "Marcado como ⭐ Importante"
          : `${targetIds.length} itens marcados como ⭐ Importante`,
        undoFn
      );
    }
  }

  function groupSlugOf(list: GtdList): string {
    if (!list.parent_id) return list.slug;
    return lists.find((l) => l.id === list.parent_id)?.slug ?? list.slug;
  }

  async function createList(rawName: string, parentId: string | null) {
    const name = rawName.trim();
    if (!name) return;

    const slug = `${name
      .toLowerCase()
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/(^-|-$)/g, "")}-${Date.now().toString(36).slice(-4)}`;
    const parent = parentId ? lists.find((l) => l.id === parentId) : null;

    const { data, error } = await supabase
      .from("gtd_lists")
      .insert({
        user_id: userId,
        slug,
        name,
        icon: "list",
        color: parent?.color ?? "#2564cf",
        position: Math.max(10, ...lists.map((l) => l.position)) + 1,
        is_inbox: false,
        is_system: false,
        parent_id: parentId,
      })
      .select("*")
      .single();

    if (error || !data) {
      console.error("[gtd] createList falhou:", error?.code, error?.message);
      showToast(
        parentId
          ? "Não foi possível criar a sub-lista. A migração v5 já foi aplicada?"
          : "Não foi possível criar a lista."
      );
      return;
    }
    setLists((prev) => [...prev, data as GtdList]);
    if (parentId) setExpanded((prev) => ({ ...prev, [parentId]: true }));
    setSmartView(null);
    setActiveListId(data.id);
  }

  async function handleCreateList(e: React.FormEvent) {
    e.preventDefault();
    await createList(newListName, null);
    setNewListName("");
    setAddingList(false);
  }

  async function handleCreateSublist(e: React.FormEvent) {
    e.preventDefault();
    if (!addingSubFor) return;
    await createList(newSubName, addingSubFor);
    setNewSubName("");
    setAddingSubFor(null);
  }

  async function handleRenameList(list: GtdList) {
    const name = renameValue.trim();
    setRenamingId(null);
    if (!name || name === list.name) return;
    const { error } = await supabase
      .from("gtd_lists")
      .update({ name })
      .eq("id", list.id);
    if (!error) {
      setLists((prev) => prev.map((l) => (l.id === list.id ? { ...l, name } : l)));
    } else {
      showToast("Não foi possível renomear.");
    }
  }

  async function handleMoveList(list: GtdList, newParentId: string | null) {
    setMenuFor(null);
    if (newParentId === list.parent_id) return;
    const position = Math.max(10, ...lists.map((l) => l.position)) + 1;
    const prevParent = list.parent_id;
    const prevPosition = list.position;
    const { error } = await supabase
      .from("gtd_lists")
      .update({ parent_id: newParentId, position })
      .eq("id", list.id);
    if (error) {
      showToast("Não foi possível mover.");
      return;
    }
    setLists((prev) =>
      prev.map((l) =>
        l.id === list.id ? { ...l, parent_id: newParentId, position } : l
      )
    );
    if (newParentId) setExpanded((prev) => ({ ...prev, [newParentId]: true }));
    const target = newParentId
      ? lists.find((l) => l.id === newParentId)?.name ?? "grupo"
      : "listas principais";
    showToast(`"${list.name}" movida para ${target}`, async () => {
      await supabase
        .from("gtd_lists")
        .update({ parent_id: prevParent, position: prevPosition })
        .eq("id", list.id);
      setLists((prev) =>
        prev.map((l) =>
          l.id === list.id
            ? { ...l, parent_id: prevParent, position: prevPosition }
            : l
        )
      );
    });
  }

  async function handleReorderList(list: GtdList, dir: -1 | 1) {
    setMenuFor(null);
    const siblings = lists
      .filter((l) => l.parent_id === list.parent_id && !SYSTEM_SLUGS.includes(l.slug))
      .sort(sortLists);
    const idx = siblings.findIndex((l) => l.id === list.id);
    const other = siblings[idx + dir];
    if (!other) return;
    const a = list.position === other.position ? list.position + dir : list.position;
    const b = other.position;
    await Promise.all([
      supabase.from("gtd_lists").update({ position: b }).eq("id", list.id),
      supabase.from("gtd_lists").update({ position: a }).eq("id", other.id),
    ]);
    setLists((prev) =>
      prev.map((l) =>
        l.id === list.id ? { ...l, position: b } : l.id === other.id ? { ...l, position: a } : l
      )
    );
  }

  function handleDeleteList(list: GtdList) {
    setMenuFor(null);
    if (list.is_inbox || SYSTEM_SLUGS.includes(list.slug)) return;
    const kids = lists.filter((l) => l.parent_id === list.id);
    const affected = [list, ...kids];
    const affectedIds = affected.map((l) => l.id);
    const inboxId = lists.find((l) => l.is_inbox)?.id;
    const destId = list.parent_id ?? inboxId;
    const destName = lists.find((l) => l.id === destId)?.name ?? "Inbox";
    const moveIds = items.filter((i) => affectedIds.includes(i.list_id)).map((i) => i.id);

    setConfirmDialog({
      title: `Excluir "${list.name}"?`,
      description:
        (kids.length > 0
          ? `As ${kids.length} sub-listas também serão excluídas. `
          : "") +
        (moveIds.length > 0
          ? `Os ${moveIds.length} itens serão movidos para "${destName}". `
          : "") +
        "Você poderá desfazer logo em seguida.",
      confirmLabel: "Excluir",
      onConfirm: async () => {
        if (!destId) return;
        const undoItems =
          moveIds.length > 0
            ? await bulkUpdateItems(moveIds, () => ({ list_id: destId }))
            : undefined;
        const now = new Date().toISOString();
        const { error } = await supabase
          .from("gtd_lists")
          .update({ deleted_at: now })
          .in("id", affectedIds);
        if (error) {
          await undoItems?.();
          showToast("Não foi possível excluir.");
          return;
        }
        setLists((prev) => prev.filter((l) => !affectedIds.includes(l.id)));
        if (affectedIds.includes(activeListId)) setActiveListId(destId);
        showToast(`"${list.name}" excluída`, async () => {
          await supabase
            .from("gtd_lists")
            .update({ deleted_at: null })
            .in("id", affectedIds);
          setLists((prev) => [
            ...prev,
            ...affected.map((l) => ({ ...l, deleted_at: null })),
          ]);
          await undoItems?.();
        });
      },
    });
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

  const headerTitle =
    smartView === "my_day"
      ? "Meu Dia"
      : smartView === "important"
      ? "Importante"
      : activeList?.name ?? "Inbox";

  const headerColor =
    smartView === "my_day"
      ? "#038387"
      : smartView === "important"
      ? "#c50f1f"
      : activeList?.color ?? "#2564cf";

  const todayFormatted = new Date().toLocaleDateString("pt-BR", {
    weekday: "long",
    day: "numeric",
    month: "long",
  });

  function handleCardClick(e: React.MouseEvent, item: GtdItem) {
    if (e.ctrlKey || e.metaKey) {
      setSelectedItemId(null);
      setLastClickedId(item.id);
      setSelectedIds((prev) =>
        prev.includes(item.id)
          ? prev.filter((id) => id !== item.id)
          : [...prev, item.id]
      );
      return;
    }

    if (e.shiftKey && lastClickedId) {
      const ids = activeItems.map((i) => i.id);
      const start = ids.indexOf(lastClickedId);
      const end = ids.indexOf(item.id);
      if (start !== -1 && end !== -1) {
        const [from, to] = start < end ? [start, end] : [end, start];
        setSelectedItemId(null);
        setSelectedIds(ids.slice(from, to + 1));
        return;
      }
    }

    setSelectedIds([]);
    setLastClickedId(item.id);
    setSelectedItemId(item.id);
  }

  function renderItemCard(item: GtdItem) {
    const itemList = lists.find((l) => l.id === item.list_id);
    const ctx =
      itemList && itemList.parent_id && itemList.id !== activeListId
        ? itemList
        : undefined;
    const isDone = item.status === "done";
    const isCanceled = item.status === "canceled";
    const isSelected = selectedItemId === item.id;
    const isMultiSelected = selectedIds.includes(item.id);
    const steps = item.steps ?? [];
    const doneSteps = steps.filter((s) => s.done).length;

    return (
      <div
        key={item.id}
        draggable
        onDragStart={(e) => {
          setDraggingItemId(item.id);
          e.dataTransfer.effectAllowed = "move";
          e.dataTransfer.setData("text/plain", item.id);
        }}
        onDragEnd={() => {
          setDraggingItemId(null);
          setDragOverTarget(null);
        }}
        onClick={(e) => handleCardClick(e, item)}
        className={`group bg-white rounded-xl border px-3 sm:px-4 py-3 flex items-start gap-2.5 sm:gap-3 transition cursor-grab active:cursor-grabbing ${
          draggingItemId === item.id ? "opacity-50" : ""
        } ${
          isMultiSelected
            ? "border-[#2564cf] bg-[#eff4ff]/60 ring-2 ring-[#2564cf]/30"
            : isSelected
            ? "border-[#2564cf] ring-1 ring-[#2564cf]/30"
            : "border-slate-200/80 hover:border-slate-300 hover:shadow-xs"
        }`}
      >
        <span
          title="Arraste para mover para outra lista, Meu Dia, Importante ou @contexto"
          className="mt-1 text-slate-300 group-hover:text-slate-400 transition hidden sm:inline-flex shrink-0"
        >
          <GripVertical className="w-4 h-4" />
        </span>

        <button
          type="button"
          title={isDone ? "Marcar como pendente" : "Concluir tarefa"}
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
              isDone || isCanceled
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
            {item.status !== "pending" && item.status !== "done" && (
              <span
                className={`text-[11px] px-2 py-0.5 rounded-full font-medium ${
                  STATUS_META[item.status].badgeClass
                }`}
              >
                {STATUS_META[item.status].label}
              </span>
            )}
            {item.is_my_day && smartView !== "my_day" && (
              <span className="text-[11px] px-2 py-0.5 rounded-full bg-teal-50 text-teal-700 flex items-center gap-1 font-medium">
                <Sun className="w-3 h-3" />
                Meu Dia
              </span>
            )}
            {steps.length > 0 && (
              <span className="text-[11px] px-2 py-0.5 rounded-full bg-slate-100 text-slate-600 font-medium">
                ☑ {doneSteps} de {steps.length} etapas
              </span>
            )}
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
            {item.recurrence && (
              <span className="text-[11px] px-2 py-0.5 rounded-full bg-indigo-50 text-indigo-700 flex items-center gap-1">
                <Repeat className="w-3 h-3" />
                {item.recurrence === "daily"
                  ? "Diário"
                  : item.recurrence === "weekly"
                  ? "Semanal"
                  : "Mensal"}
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

        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            title={item.is_my_day ? "Remover de Meu Dia" : "Adicionar a Meu Dia"}
            aria-label={
              item.is_my_day ? "Remover de Meu Dia" : "Adicionar a Meu Dia"
            }
            onClick={(e) => {
              e.stopPropagation();
              updateItem(item.id, { is_my_day: !item.is_my_day });
            }}
            className={`p-1 rounded transition cursor-pointer ${
              item.is_my_day
                ? "text-[#038387]"
                : "text-slate-300 opacity-0 group-hover:opacity-100 hover:text-[#038387]"
            }`}
          >
            <Sun className="w-4 h-4" />
          </button>

          <button
            type="button"
            title={
              item.is_important
                ? "Remover de Importante"
                : "Marcar como Importante"
            }
            aria-label={
              item.is_important
                ? "Remover de Importante"
                : "Marcar como Importante"
            }
            onClick={(e) => {
              e.stopPropagation();
              toggleImportant(item);
            }}
            className="p-1 text-slate-300 hover:text-rose-500 transition cursor-pointer"
          >
            <Star
              className={`w-4 h-4 ${
                item.is_important ? "fill-rose-500 text-rose-500" : ""
              }`}
            />
          </button>
        </div>
      </div>
    );
  }

  const systemLists = SYSTEM_SLUGS.map((slug) =>
    lists.find((l) => l.slug === slug && !l.parent_id)
  ).filter((l): l is GtdList => !!l);
  const customLists = lists
    .filter((l) => !l.parent_id && !SYSTEM_SLUGS.includes(l.slug))
    .sort(sortLists);
  const topLevelOrdered = [...systemLists, ...customLists];

  function selectList(list: GtdList) {
    setSmartView(null);
    setActiveListId(list.id);
    setMobileMenuOpen(false);
  }

  const countBadge = (n: number) =>
    n > 0 ? (
      <span className="text-xs px-1.5 py-0.5 rounded-full bg-slate-200/70 text-slate-600 font-medium">
        {n}
      </span>
    ) : null;

  /** <option>/<optgroup> de destino em dois níveis: grupo › sub-lista. */
  function renderDestinationOptions() {
    return topLevelOrdered.map((g) => {
      const kids = childrenOf(g.id);
      if (kids.length === 0) {
        return (
          <option key={g.id} value={g.id}>
            {g.name}
          </option>
        );
      }
      return (
        <optgroup key={g.id} label={g.name}>
          <option value={g.id}>{g.name} (direto)</option>
          {kids.map((k) => (
            <option key={k.id} value={k.id}>
              {g.name} › {k.name}
            </option>
          ))}
        </optgroup>
      );
    });
  }

  function renderListMenu(list: GtdList) {
    const isSystem = SYSTEM_SLUGS.includes(list.slug);
    const hasKids = lists.some((l) => l.parent_id === list.id);
    const moveTargets = topLevelOrdered.filter(
      (g) =>
        !g.is_inbox &&
        g.id !== list.id &&
        g.id !== list.parent_id &&
        !hasKids
    );
    const item =
      "w-full text-left px-3 py-1.5 text-xs text-slate-700 hover:bg-slate-100 cursor-pointer";
    return (
      <>
        <button
          type="button"
          aria-label="Fechar menu"
          className="fixed inset-0 z-40 cursor-default"
          onClick={(e) => {
            e.stopPropagation();
            setMenuFor(null);
          }}
        />
        <div
          role="menu"
          onClick={(e) => e.stopPropagation()}
          style={{
            left: menuPos.left,
            top: menuPos.top,
            bottom: menuPos.bottom,
            maxHeight: "min(70vh, 420px)",
          }}
          className="fixed z-50 w-56 overflow-y-auto rounded-xl border border-slate-200 bg-white py-1 shadow-lg"
        >
          <button
            type="button"
            role="menuitem"
            className={item}
            onClick={() => {
              setMenuFor(null);
              setRenamingId(list.id);
              setRenameValue(list.name);
            }}
          >
            Renomear
          </button>
          {!list.parent_id && !list.is_inbox && (
            <button
              type="button"
              role="menuitem"
              className={item}
              onClick={() => {
                setMenuFor(null);
                setExpanded((prev) => ({ ...prev, [list.id]: true }));
                setAddingSubFor(list.id);
                setNewSubName("");
              }}
            >
              Nova sub-lista
            </button>
          )}
          {!isSystem && (
            <>
              <button
                type="button"
                role="menuitem"
                className={item}
                onClick={() => handleReorderList(list, -1)}
              >
                Subir
              </button>
              <button
                type="button"
                role="menuitem"
                className={item}
                onClick={() => handleReorderList(list, 1)}
              >
                Descer
              </button>
              {moveTargets.length > 0 && (
                <div className="border-t border-slate-100 mt-1 pt-1">
                  <div className="px-3 py-1 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                    Mover para
                  </div>
                  {moveTargets.map((g) => (
                    <button
                      key={g.id}
                      type="button"
                      role="menuitem"
                      className={item}
                      onClick={() => handleMoveList(list, g.id)}
                    >
                      {g.name}
                    </button>
                  ))}
                </div>
              )}
              {list.parent_id && (
                <button
                  type="button"
                  role="menuitem"
                  className={item}
                  onClick={() => handleMoveList(list, null)}
                >
                  Tornar lista principal
                </button>
              )}
              <button
                type="button"
                role="menuitem"
                className="w-full text-left px-3 py-1.5 text-xs text-red-600 hover:bg-red-50 border-t border-slate-100 mt-1 cursor-pointer"
                onClick={() => handleDeleteList(list)}
              >
                Excluir
              </button>
            </>
          )}
        </div>
      </>
    );
  }

  function renderListRow(list: GtdList, depth = 0) {
    const kids = depth === 0 ? childrenOf(list.id) : [];
    const canHaveKids = depth === 0 && !list.is_inbox;
    const isOpen =
      expanded[list.id] ??
      (list.slug === "next-actions" || list.slug === "projects");
    const count = items.filter(
      (i) =>
        isActiveStatus(i.status) &&
        (i.list_id === list.id || kids.some((k) => k.id === i.list_id))
    ).length;
    const isActive = !smartView && activeListId === list.id;
    const renaming = renamingId === list.id;

    return (
      <div key={list.id}>
        <div
          className="relative"
          title={
            LIST_TOOLTIPS[list.slug] ||
            `${list.name} — arraste tarefas para mover para cá`
          }
          onDragOver={(e) => {
            e.preventDefault();
            setDragOverTarget(`list:${list.id}`);
          }}
          onDragLeave={() => setDragOverTarget(null)}
          onDrop={(e) => {
            e.preventDefault();
            handleDropOnList(list);
          }}
        >
          <div
            onClick={() => {
              if (renaming) return;
              selectList(list);
              if (canHaveKids && kids.length > 0 && !isOpen)
                toggleExpanded(list.id, isOpen);
            }}
            className={`group flex items-center justify-between rounded-lg px-2.5 py-2 text-sm transition cursor-pointer ${
              dragOverTarget === `list:${list.id}`
                ? "ring-2 ring-[#2564cf] bg-[#eff4ff]"
                : isActive
                ? "bg-[#eff4ff] text-[#1d52ad] font-medium"
                : "text-slate-700 hover:bg-slate-100"
            }`}
          >
            <div className="flex items-center gap-2.5 min-w-0 flex-1">
              {depth === 0 && <ListIcon icon={list.icon} color={list.color} />}
              {renaming ? (
                <form
                  className="flex-1 min-w-0"
                  onSubmit={(e) => {
                    e.preventDefault();
                    handleRenameList(list);
                  }}
                >
                  <input
                    autoFocus
                    value={renameValue}
                    onChange={(e) => setRenameValue(e.target.value)}
                    onBlur={() => handleRenameList(list)}
                    onKeyDown={(e) => {
                      if (e.key === "Escape") setRenamingId(null);
                    }}
                    onClick={(e) => e.stopPropagation()}
                    aria-label={`Novo nome para ${list.name}`}
                    className="w-full px-1.5 py-0.5 text-sm border border-slate-300 rounded focus:outline-none focus:ring-2 focus:ring-[#2564cf]/30"
                  />
                </form>
              ) : (
                <span className="truncate">{list.name}</span>
              )}
            </div>
            {!renaming && (
              <div className="flex items-center gap-0.5">
                {countBadge(count)}
                <button
                  type="button"
                  aria-label={`Opções de ${list.name}`}
                  aria-haspopup="menu"
                  onClick={(e) => {
                    e.stopPropagation();
                    const r = e.currentTarget.getBoundingClientRect();
                    const left = Math.max(8, Math.min(r.right - 224, window.innerWidth - 232));
                    const flip = r.bottom + 300 > window.innerHeight;
                    setMenuPos(
                      flip
                        ? { left, bottom: window.innerHeight - r.top + 4 }
                        : { left, top: r.bottom + 4 }
                    );
                    setMenuFor(menuFor === list.id ? null : list.id);
                  }}
                  className="p-1 rounded text-slate-400 hover:text-slate-700 hover:bg-slate-200/70 md:opacity-0 md:group-hover:opacity-100 focus:opacity-100 cursor-pointer"
                >
                  <MoreHorizontal className="w-3.5 h-3.5" />
                </button>
                {canHaveKids && (
                  <button
                    type="button"
                    aria-label={
                      isOpen ? `Recolher ${list.name}` : `Expandir ${list.name}`
                    }
                    aria-expanded={isOpen}
                    onClick={(e) => {
                      e.stopPropagation();
                      toggleExpanded(list.id, isOpen);
                    }}
                    className="p-1 rounded text-slate-400 hover:text-slate-700 hover:bg-slate-200/70 cursor-pointer"
                  >
                    {isOpen ? (
                      <ChevronDown className="w-3.5 h-3.5" />
                    ) : (
                      <ChevronRight className="w-3.5 h-3.5" />
                    )}
                  </button>
                )}
              </div>
            )}
          </div>
          {menuFor === list.id && renderListMenu(list)}
        </div>

        {canHaveKids && isOpen && (
          <div className="ml-5 pl-2 border-l border-slate-200 mt-0.5 space-y-0.5">
            {kids.map((k) => renderListRow(k, 1))}
            {addingSubFor === list.id ? (
              <form onSubmit={handleCreateSublist} className="flex gap-1.5 px-1 py-1">
                <input
                  autoFocus
                  value={newSubName}
                  onChange={(e) => setNewSubName(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Escape") setAddingSubFor(null);
                  }}
                  placeholder={`Sub-lista em ${list.name}...`}
                  aria-label={`Nome da nova sub-lista em ${list.name}`}
                  className="flex-1 min-w-0 px-2.5 py-1.5 text-xs border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#2564cf]/30"
                />
                <button
                  type="submit"
                  className="px-2.5 py-1.5 bg-[#2564cf] text-white text-xs rounded-lg"
                >
                  Criar
                </button>
              </form>
            ) : (
              <button
                type="button"
                onClick={() => {
                  setAddingSubFor(list.id);
                  setNewSubName("");
                }}
                className="w-full flex items-center gap-2 rounded-lg px-2.5 py-1.5 text-xs text-slate-500 hover:bg-slate-100 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                Nova sub-lista
              </button>
            )}
          </div>
        )}
      </div>
    );
  }

  const sidebarContent = (
    <div className="flex flex-col h-full bg-white border-r border-slate-200/90 w-72">
      {/* Brand + User */}
      <div className="p-4 border-b border-slate-100 flex items-center justify-between">
        <Link
          href="/perfil"
          title="Meu perfil"
          aria-label="Abrir meu perfil"
          className="min-w-0 rounded-lg -m-1 p-1 hover:bg-slate-50 transition"
        >
          <div className="font-bold text-slate-900 text-base flex items-center gap-2">
            <span className="w-2.5 h-2.5 rounded-full bg-[#2564cf]" />
            <span className="truncate max-w-[170px]">{userName || "FocusGTD"}</span>
          </div>
          <div className="text-[11px] text-slate-400 truncate max-w-[180px]">
            {userEmail}
          </div>
        </Link>
        <button
          onClick={handleSignOut}
          aria-label="Sair"
          className="p-1.5 rounded-lg text-slate-400 hover:text-red-600 hover:bg-slate-100"
          title="Sair"
        >
          <LogOut className="w-4 h-4" />
        </button>
      </div>

      {/* Lists */}
      <div className="flex-1 overflow-y-auto p-3 space-y-5">
        {/* Smart Lists (Microsoft To Do style) */}
        <div className="space-y-0.5">
          <button
            type="button"
            title="Foco de hoje — clique para ver ou arraste tarefas para cá"
            onDragOver={(e) => {
              e.preventDefault();
              setDragOverTarget("smart:my_day");
            }}
            onDragLeave={() => setDragOverTarget(null)}
            onDrop={(e) => {
              e.preventDefault();
              handleDropOnSmartView("my_day");
            }}
            onClick={() => {
              setSmartView("my_day");
                            setMobileMenuOpen(false);
            }}
            className={`w-full flex items-center justify-between rounded-lg px-2.5 py-2 text-sm transition cursor-pointer ${
              dragOverTarget === "smart:my_day"
                ? "ring-2 ring-[#038387] bg-teal-50"
                : smartView === "my_day"
                ? "bg-teal-50 text-teal-800 font-medium"
                : "text-slate-700 hover:bg-slate-100"
            }`}
          >
            <span className="flex items-center gap-2.5">
              <Sun className="w-4 h-4 text-[#038387]" />
              Meu Dia
            </span>
            {myDayCount > 0 && (
              <span className="text-xs px-1.5 py-0.5 rounded-full bg-slate-200/70 text-slate-600 font-medium">
                {myDayCount}
              </span>
            )}
          </button>

          <button
            type="button"
            title="Prioridades — clique para ver ou arraste tarefas para cá"
            onDragOver={(e) => {
              e.preventDefault();
              setDragOverTarget("smart:important");
            }}
            onDragLeave={() => setDragOverTarget(null)}
            onDrop={(e) => {
              e.preventDefault();
              handleDropOnSmartView("important");
            }}
            onClick={() => {
              setSmartView("important");
                            setMobileMenuOpen(false);
            }}
            className={`w-full flex items-center justify-between rounded-lg px-2.5 py-2 text-sm transition cursor-pointer ${
              dragOverTarget === "smart:important"
                ? "ring-2 ring-rose-500 bg-rose-50"
                : smartView === "important"
                ? "bg-rose-50 text-rose-800 font-medium"
                : "text-slate-700 hover:bg-slate-100"
            }`}
          >
            <span className="flex items-center gap-2.5">
              <Star className="w-4 h-4 text-rose-600" />
              Importante
            </span>
            {importantCount > 0 && (
              <span className="text-xs px-1.5 py-0.5 rounded-full bg-slate-200/70 text-slate-600 font-medium">
                {importantCount}
              </span>
            )}
          </button>
        </div>

        <div className="border-t border-slate-100 pt-3">
          <div className="px-2 mb-1.5">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              Minhas Listas GTD
            </span>
          </div>
          <div className="space-y-0.5">
            {systemLists.map((list) => renderListRow(list))}
          </div>
        </div>

        <div>
          <div className="px-2 mb-1.5 flex items-center justify-between">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              Minhas listas
            </span>
            <button
              type="button"
              aria-label="Nova lista customizada"
              onClick={() => setAddingList((v) => !v)}
              className="p-1 rounded hover:bg-slate-100 text-slate-500"
              title="Nova lista customizada"
            >
              <Plus className="w-3.5 h-3.5" />
            </button>
          </div>
          <div className="space-y-0.5">
            {customLists.map((list) => renderListRow(list))}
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
        {!isStandalone && (installPrompt || isIosSafari) && (
          <button
            type="button"
            onClick={handleInstallApp}
            className="w-full px-3 py-2 rounded-lg text-xs font-medium bg-emerald-50 hover:bg-emerald-100 text-emerald-800 flex items-center gap-2 transition cursor-pointer"
          >
            <Download className="w-4 h-4 text-emerald-600" />
            Instalar App (Celular/PC)
          </button>
        )}
        <AuthorCredit className="pt-2" />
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
                style={{ color: headerColor }}
              >
                {headerTitle}
              </h1>
              <p className="text-xs text-slate-400">
                {smartView === "my_day"
                  ? `${todayFormatted} · ${activeItems.length} ${
                      activeItems.length === 1 ? "item" : "itens"
                    }`
                  : `${activeItems.length} ${
                      activeItems.length === 1 ? "item ativo" : "itens ativos"
                    }`}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <div className="relative hidden sm:block">
              <Search className="w-4 h-4 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
              <input
                id="search-tasks-desktop"
                name="search"
                type="text"
                aria-label="Buscar tarefas"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Buscar... (atalho /)"
                className="pl-8 pr-3 py-1.5 text-xs bg-slate-100 rounded-lg focus:outline-none focus:bg-white focus:ring-2 focus:ring-[#2564cf]/30 w-44"
              />
            </div>
            <button
              type="button"
              onClick={() => setMobileSearchOpen((v) => !v)}
              aria-label="Buscar tarefas"
              title="Buscar tarefas"
              className="sm:hidden p-2 rounded-lg border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 cursor-pointer"
            >
              <Search className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={handleRefresh}
              aria-label="Sincronizar tarefas"
              title="Sincronizar tarefas (atualizar capturas via IA/MCP)"
              className="p-2 rounded-lg border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 cursor-pointer"
            >
              <RefreshCw
                className={`w-4 h-4 ${refreshing ? "animate-spin" : ""}`}
              />
            </button>
          </div>
        </header>

        {mobileSearchOpen && (
          <div className="sm:hidden bg-white border-b border-slate-200 px-4 py-2">
            <input
              id="search-tasks-mobile"
              name="search-mobile"
              type="text"
              autoFocus
              aria-label="Buscar tarefas no celular"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Buscar tarefas..."
              className="w-full px-3 py-1.5 text-xs bg-slate-100 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#2564cf]/30"
            />
          </div>
        )}

        {/* Quick Capture + List */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-4">
          <form
            onSubmit={handleQuickCapture}
            className="bg-white rounded-xl border border-slate-200/90 shadow-xs px-4 py-3 flex items-center gap-3 focus-within:ring-2 focus-within:ring-[#2564cf]/30"
          >
            <Plus className="w-5 h-5 text-[#2564cf] shrink-0" />
            <input
              ref={captureInputRef}
              id="quick-capture-input"
              name="quick-capture"
              type="text"
              aria-label="Capturar nova tarefa"
              value={quickTitle}
              onChange={(e) => setQuickTitle(e.target.value)}
              disabled={capturing}
              placeholder={`Capturar em ${headerTitle}... (Enter para salvar · Atalho N)`}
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

          {selectedIds.length > 0 && (
            <div className="bg-[#eff4ff] border border-[#2564cf]/30 rounded-xl px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-xs font-semibold text-[#1d52ad]">
                <CheckSquare className="w-4 h-4" />
                <span>
                  {selectedIds.length}{" "}
                  {selectedIds.length === 1
                    ? "item selecionado"
                    : "itens selecionados"}
                </span>
                <span className="hidden sm:inline font-normal text-slate-500">
                  (arraste para uma lista ou use os atalhos)
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                <select
                  aria-label="Mover selecionados para lista"
                  defaultValue=""
                  onChange={async (e) => {
                    const list = lists.find((l) => l.id === e.target.value);
                    e.target.value = "";
                    if (!list) return;
                    const patch: Partial<GtdItem> = { list_id: list.id };
                    if (list.slug === "projects") patch.is_project = true;
                    if (groupSlugOf(list) === "archive") patch.status = "done";
                    const undoFn = await bulkUpdateItems(
                      selectedIds,
                      () => patch
                    );
                    showToast(
                      `${selectedIds.length} itens movidos para ${list.name}`,
                      undoFn
                    );
                    setSelectedIds([]);
                  }}
                  className="px-2 py-1 text-xs bg-white border border-slate-200 rounded-lg"
                >
                  <option value="" disabled>
                    Mover para lista...
                  </option>
                  {renderDestinationOptions()}
                </select>

                <button
                  type="button"
                  onClick={async () => {
                    const undoFn = await bulkUpdateItems(selectedIds, () => ({
                      status: "done",
                    }));
                    showToast(
                      `${selectedIds.length} itens concluídos`,
                      undoFn
                    );
                    setSelectedIds([]);
                  }}
                  className="px-2.5 py-1 bg-[#2564cf] text-white text-xs font-medium rounded-lg hover:bg-[#1d52ad] cursor-pointer"
                >
                  ✓ Concluir
                </button>

                <button
                  type="button"
                  onClick={() => requestDeleteItems(selectedIds)}
                  className="px-2.5 py-1 bg-rose-50 text-rose-700 border border-rose-200 text-xs font-medium rounded-lg hover:bg-rose-100 cursor-pointer"
                >
                  Excluir
                </button>

                <button
                  type="button"
                  onClick={() => setSelectedIds([])}
                  className="px-2 py-1 text-xs text-slate-500 hover:text-slate-700 cursor-pointer"
                >
                  Limpar
                </button>
              </div>
            </div>
          )}

          {activeItems.length === 0 && completedItems.length === 0 ? (
            <div className="text-center py-14 text-slate-400">
              <p className="text-sm font-medium text-slate-500">
                Nada por aqui ainda.
              </p>
              <p className="text-xs mt-1">
                Capture acima ou envie tarefas direto pelo ChatGPT, Claude,
                Gemini ou Meta Muse!
              </p>
            </div>
          ) : (
            <div className="space-y-4">
              {groupBySublist ? (
                <div className="space-y-3">
                  {sublistGroups.map((g) => {
                    const collapsed = !!collapsedGroups[g.key];
                    return (
                      <div key={g.key}>
                        <button
                          type="button"
                          aria-expanded={!collapsed}
                          onClick={() =>
                            setCollapsedGroups((prev) => ({
                              ...prev,
                              [g.key]: !prev[g.key],
                            }))
                          }
                          className="inline-flex items-center gap-1.5 px-2 py-1 mb-1.5 rounded-lg text-xs font-semibold text-slate-600 hover:bg-slate-200/60 transition cursor-pointer"
                        >
                          {collapsed ? (
                            <ChevronRight className="w-3.5 h-3.5" />
                          ) : (
                            <ChevronDown className="w-3.5 h-3.5" />
                          )}
                          {g.name}
                          <span className="text-slate-400 font-medium">
                            {g.items.length}
                          </span>
                        </button>
                        {!collapsed && (
                          <div className="space-y-1.5">
                            {g.items.map(renderItemCard)}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              ) : (
                <div className="space-y-1.5">{activeItems.map(renderItemCard)}</div>
              )}
              {activeItems.length > 0 && (
                <p className="text-[11px] text-slate-400 hidden sm:block px-1">
                  Dica: clique para esclarecer, use{" "}
                  <strong>Ctrl+Clique</strong> (ou <strong>Shift</strong>) para
                  selecionar vários, e arraste para <strong>Projetos</strong>,{" "}
                  <strong>Meu Dia</strong> ou um <strong>@contexto</strong>.
                </p>
              )}

              {completedItems.length > 0 && (
                <div className="pt-2">
                  <button
                    type="button"
                    onClick={() => setCompletedOpen((v) => !v)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-200/70 hover:bg-slate-200 text-xs font-medium text-slate-700 transition cursor-pointer"
                  >
                    {completedOpen ? (
                      <ChevronDown className="w-3.5 h-3.5" />
                    ) : (
                      <ChevronRight className="w-3.5 h-3.5" />
                    )}
                    Concluída / Cancelada ({completedItems.length})
                  </button>
                  {completedOpen && (
                    <div className="mt-2 space-y-1.5">
                      {completedItems.map(renderItemCard)}
                    </div>
                  )}
                </div>
              )}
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
            {/* Title + Important star */}
            <div className="flex items-start gap-2">
              <div className="flex-1">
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
              <button
                type="button"
                aria-label="Alternar Importante"
                onClick={() => toggleImportant(selectedItem)}
                className="mt-6 p-2 rounded-lg border border-slate-200 hover:bg-rose-50 cursor-pointer"
                title="Marcar como Importante"
              >
                <Star
                  className={`w-4 h-4 ${
                    selectedItem.is_important
                      ? "fill-rose-500 text-rose-500"
                      : "text-slate-400"
                  }`}
                />
              </button>
            </div>

            {/* Subtask Steps (Microsoft To Do style) */}
            <div className="p-3 rounded-xl bg-slate-50 border border-slate-200/80 space-y-2">
              <div className="text-xs font-semibold text-slate-700">
                Etapas / Subtarefas ({selectedItem.steps?.length ?? 0})
              </div>
              {(selectedItem.steps ?? []).map((step) => (
                <div
                  key={step.id}
                  className="flex items-center justify-between gap-2 text-xs bg-white px-2.5 py-1.5 rounded-lg border border-slate-200/70"
                >
                  <button
                    type="button"
                    onClick={() => handleToggleStep(step.id)}
                    className="flex items-center gap-2 text-left flex-1 min-w-0 cursor-pointer"
                  >
                    <span
                      className={`w-4 h-4 rounded-full border flex items-center justify-center shrink-0 ${
                        step.done
                          ? "bg-[#2564cf] border-[#2564cf] text-white"
                          : "border-slate-300"
                      }`}
                    >
                      {step.done && <Check className="w-2.5 h-2.5" />}
                    </span>
                    <span
                      className={`truncate ${
                        step.done ? "line-through text-slate-400" : "text-slate-700"
                      }`}
                    >
                      {step.title}
                    </span>
                  </button>
                  <button
                    type="button"
                    aria-label="Remover etapa"
                    onClick={() => handleRemoveStep(step.id)}
                    className="text-slate-400 hover:text-red-500"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
              <form onSubmit={handleAddStep} className="flex gap-1.5">
                <input
                  type="text"
                  value={newStepTitle}
                  onChange={(e) => setNewStepTitle(e.target.value)}
                  placeholder="+ Adicionar etapa..."
                  className="flex-1 px-2.5 py-1.5 text-xs bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#2564cf]/30"
                />
                {newStepTitle.trim() && (
                  <button
                    type="submit"
                    className="px-2.5 py-1.5 bg-[#2564cf] text-white text-xs rounded-lg"
                  >
                    +
                  </button>
                )}
              </form>
            </div>

            {/* My Day toggle */}
            <button
              type="button"
              onClick={() =>
                updateItem(selectedItem.id, {
                  is_my_day: !selectedItem.is_my_day,
                })
              }
              className={`w-full px-3 py-2.5 rounded-lg border text-xs font-medium flex items-center gap-2 transition cursor-pointer ${
                selectedItem.is_my_day
                  ? "bg-teal-50 border-teal-200 text-teal-800"
                  : "bg-white border-slate-200 text-slate-600 hover:bg-slate-50"
              }`}
            >
              <Sun className="w-4 h-4 text-[#038387]" />
              {selectedItem.is_my_day
                ? "Adicionado a Meu Dia (clique para remover)"
                : "Adicionar a Meu Dia"}
            </button>

            <div>
              <label className="block text-xs font-medium text-slate-500 mb-1">
                ⚡ Próxima Ação (verbo físico e visível)
              </label>
              <input
                type="text"
                value={selectedItem.next_action}
                onChange={(e) =>
                  updateItem(
                    selectedItem.id,
                    { next_action: e.target.value },
                    450
                  )
                }
                placeholder="Ex: Ligar para clínica X e agendar..."
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0f7b0f]/30"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-500 mb-1">
                  Status
                </label>
                <select
                  value={selectedItem.status}
                  onChange={(e) =>
                    updateItem(selectedItem.id, {
                      status: e.target.value as ItemStatus,
                    })
                  }
                  className="w-full px-2.5 py-2 text-xs border border-slate-200 rounded-lg bg-white"
                >
                  <option value="pending">⬜ Pendente</option>
                  <option value="in_progress">🔄 Em andamento</option>
                  <option value="paused">⏸️ Pausado</option>
                  <option value="done">✅ Concluído</option>
                  <option value="canceled">❌ Cancelado</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-500 mb-1 flex items-center gap-1">
                  <Repeat className="w-3.5 h-3.5" />
                  Repetir
                </label>
                <select
                  value={selectedItem.recurrence ?? ""}
                  onChange={(e) =>
                    updateItem(selectedItem.id, {
                      recurrence: e.target.value || null,
                    })
                  }
                  className="w-full px-2.5 py-2 text-xs border border-slate-200 rounded-lg bg-white"
                >
                  <option value="">Não repetir</option>
                  <option value="daily">Diariamente</option>
                  <option value="weekly">Semanalmente</option>
                  <option value="monthly">Mensalmente</option>
                </select>
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-500 mb-1 flex items-center gap-1">
                <FolderPlus className="w-3.5 h-3.5" />
                Destino (lista › sub-lista)
              </label>
              <select
                value={selectedItem.list_id}
                onChange={(e) =>
                  updateItem(selectedItem.id, { list_id: e.target.value })
                }
                className="w-full px-2.5 py-2 text-xs border border-slate-200 rounded-lg bg-white"
              >
                {renderDestinationOptions()}
              </select>
            </div>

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
              <div className="flex gap-1.5 mt-1.5">
                <button
                  type="button"
                  onClick={() =>
                    updateItem(selectedItem.id, { due_date: addDaysIso(0) })
                  }
                  className="px-2 py-1 text-[11px] bg-slate-100 hover:bg-slate-200 rounded"
                >
                  Hoje
                </button>
                <button
                  type="button"
                  onClick={() =>
                    updateItem(selectedItem.id, { due_date: addDaysIso(1) })
                  }
                  className="px-2 py-1 text-[11px] bg-slate-100 hover:bg-slate-200 rounded"
                >
                  Amanhã
                </button>
                <button
                  type="button"
                  onClick={() =>
                    updateItem(selectedItem.id, { due_date: addDaysIso(7) })
                  }
                  className="px-2 py-1 text-[11px] bg-slate-100 hover:bg-slate-200 rounded"
                >
                  Próx. semana
                </button>
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-500 mb-1 flex items-center gap-1">
                <UserCheck className="w-3.5 h-3.5" />
                Aguardando resposta de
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
                placeholder="Nome / Área (se delegado)"
                className="w-full px-2.5 py-2 text-xs border border-slate-200 rounded-lg"
              />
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
                rows={3}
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
              onClick={() => requestDeleteItems([selectedItem.id])}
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
        listName={headerTitle}
        items={activeItems}
        workflowStyle={preferences.workflow_style}
        hasSublist={(item) =>
          !!lists.find((l) => l.id === item.list_id)?.parent_id
        }
        onSelectItem={(item) => setSelectedItemId(item.id)}
      />

      <PreferencesModal
        open={prefsOpen}
        onClose={() => setPrefsOpen(false)}
        preferences={preferences}
        onSave={handleSavePreferences}
      />

      {confirmDialog && (
        <div className="fixed inset-0 z-50 bg-black/40 backdrop-blur-xs flex items-center justify-center p-4">
          <div
            role="alertdialog"
            aria-modal="true"
            className="bg-white rounded-2xl shadow-xl border border-slate-200 max-w-sm w-full p-6 space-y-4"
          >
            <div className="flex items-start gap-3">
              <div className="w-9 h-9 rounded-xl bg-rose-50 text-rose-600 flex items-center justify-center shrink-0">
                <AlertTriangle className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-sm font-semibold text-slate-900">
                  {confirmDialog.title}
                </h3>
                <p className="text-xs text-slate-500 mt-1">
                  {confirmDialog.description}
                </p>
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setConfirmDialog(null)}
                className="px-3.5 py-2 text-xs font-medium text-slate-600 hover:bg-slate-100 rounded-lg cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={async () => {
                  const fn = confirmDialog.onConfirm;
                  setConfirmDialog(null);
                  await fn();
                }}
                className="px-3.5 py-2 text-xs font-medium bg-rose-600 hover:bg-rose-700 text-white rounded-lg cursor-pointer"
              >
                {confirmDialog.confirmLabel}
              </button>
            </div>
          </div>
        </div>
      )}

      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-5 right-5 z-50 px-4 py-2.5 rounded-xl bg-slate-900 text-white text-xs font-medium shadow-xl flex items-center gap-3"
        >
          <span>{toast.message}</span>
          {toast.undo && (
            <button
              type="button"
              onClick={handleUndoToast}
              className="px-2.5 py-1 rounded-lg bg-white/15 hover:bg-white/25 text-amber-300 font-semibold flex items-center gap-1 transition cursor-pointer"
            >
              <Undo2 className="w-3.5 h-3.5" />
              Desfazer
            </button>
          )}
        </div>
      )}
    </div>
  );
}
