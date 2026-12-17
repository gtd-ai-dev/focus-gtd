"use client";

import type { GtdItem, WorkflowStyle } from "@/lib/types";
import { diagnoseGtdItem } from "@/lib/gtd-diagnostic";
import { X, Sparkles, ArrowRight } from "lucide-react";

interface DiagnosticModalProps {
  open: boolean;
  onClose: () => void;
  listName: string;
  items: GtdItem[];
  hasSublist?: (item: GtdItem) => boolean;
  workflowStyle: WorkflowStyle;
  onSelectItem: (item: GtdItem) => void;
}

export function DiagnosticModal({
  open,
  onClose,
  listName,
  items,
  hasSublist,
  workflowStyle,
  onSelectItem,
}: DiagnosticModalProps) {
  if (!open) return null;

  const activeItems = items.filter((i) => i.status !== "done");
  const results = activeItems.map((i) => ({
    item: i,
    diag: diagnoseGtdItem(i, workflowStyle, hasSublist?.(i)),
  }));

  const red = results.filter((r) => r.diag.level === "red");
  const yellow = results.filter((r) => r.diag.level === "yellow");
  const green = results.filter((r) => r.diag.level === "green");

  return (
    <div className="fixed inset-0 z-50 bg-black/40 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl shadow-xl border border-slate-200 w-full max-w-2xl max-h-[90vh] flex flex-col overflow-hidden">
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-amber-500/10 text-amber-600 flex items-center justify-center">
              <Sparkles className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                Diagnóstico GTD — {listName}
              </h2>
              <p className="text-xs text-slate-500">
                Modo:{" "}
                {workflowStyle === "simple"
                  ? "Simples"
                  : workflowStyle === "strict"
                  ? "Estrito"
                  : "Equilibrado"}{" "}
                · {activeItems.length} itens ativos analisados
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 overflow-y-auto space-y-5">
          {/* Summary counts */}
          <div className="grid grid-cols-3 gap-3">
            <div className="p-3 rounded-xl bg-red-50 border border-red-100 text-center">
              <div className="text-xl font-bold text-red-700">{red.length}</div>
              <div className="text-xs text-red-600 font-medium">
                🔴 Precisam esclarecer
              </div>
            </div>
            <div className="p-3 rounded-xl bg-amber-50 border border-amber-100 text-center">
              <div className="text-xl font-bold text-amber-700">
                {yellow.length}
              </div>
              <div className="text-xs text-amber-700 font-medium">
                🟡 Pequenos ajustes
              </div>
            </div>
            <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-100 text-center">
              <div className="text-xl font-bold text-emerald-700">
                {green.length}
              </div>
              <div className="text-xs text-emerald-700 font-medium">
                🟢 Claras
              </div>
            </div>
          </div>

          {activeItems.length === 0 && (
            <p className="text-sm text-slate-500 text-center py-6">
              Nenhum item pendente nesta lista! Caixa limpa.
            </p>
          )}

          {red.length > 0 && (
            <div>
              <h3 className="text-xs font-semibold uppercase tracking-wide text-red-700 mb-2">
                🔴 Precisam esclarecer
              </h3>
              <div className="space-y-2">
                {red.map(({ item, diag }) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      onSelectItem(item);
                      onClose();
                    }}
                    className="w-full text-left p-3 rounded-xl border border-red-200/80 bg-red-50/40 hover:bg-red-50 transition flex items-start justify-between gap-3 cursor-pointer"
                  >
                    <div>
                      <div className="text-sm font-medium text-slate-900">
                        {item.title}
                      </div>
                      <div className="text-xs text-slate-600 mt-1">
                        {diag.guidance}
                      </div>
                    </div>
                    <ArrowRight className="w-4 h-4 text-red-500 shrink-0 mt-1" />
                  </button>
                ))}
              </div>
            </div>
          )}

          {yellow.length > 0 && (
            <div>
              <h3 className="text-xs font-semibold uppercase tracking-wide text-amber-700 mb-2">
                🟡 Precisam de pequenos ajustes
              </h3>
              <div className="space-y-2">
                {yellow.map(({ item, diag }) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      onSelectItem(item);
                      onClose();
                    }}
                    className="w-full text-left p-3 rounded-xl border border-amber-200/80 bg-amber-50/40 hover:bg-amber-50 transition flex items-start justify-between gap-3 cursor-pointer"
                  >
                    <div>
                      <div className="text-sm font-medium text-slate-900">
                        {item.title}
                      </div>
                      <div className="text-xs text-slate-600 mt-1">
                        {diag.guidance}
                      </div>
                    </div>
                    <ArrowRight className="w-4 h-4 text-amber-600 shrink-0 mt-1" />
                  </button>
                ))}
              </div>
            </div>
          )}

          {green.length > 0 && (
            <div>
              <h3 className="text-xs font-semibold uppercase tracking-wide text-emerald-700 mb-2">
                🟢 Podem permanecer como estão
              </h3>
              <div className="space-y-1.5">
                {green.map(({ item, diag }) => (
                  <div
                    key={item.id}
                    className="p-2.5 rounded-xl border border-emerald-200/70 bg-emerald-50/30 flex items-center justify-between gap-2"
                  >
                    <div>
                      <div className="text-sm font-medium text-slate-800">
                        {item.next_action || item.title}
                      </div>
                      <div className="text-xs text-emerald-700">
                        {diag.guidance}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
