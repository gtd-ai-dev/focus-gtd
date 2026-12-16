"use client";

import { useState } from "react";
import type { UserGtdPreferences, WorkflowStyle } from "@/lib/types";
import { X, SlidersHorizontal, Save } from "lucide-react";

interface PreferencesModalProps {
  open: boolean;
  onClose: () => void;
  preferences: UserGtdPreferences;
  onSave: (prefs: UserGtdPreferences) => Promise<void>;
}

export function PreferencesModal({
  open,
  onClose,
  preferences,
  onSave,
}: PreferencesModalProps) {
  const [style, setStyle] = useState<WorkflowStyle>(preferences.workflow_style);
  const [rules, setRules] = useState(preferences.custom_ai_rules);
  const [saving, setSaving] = useState(false);

  if (!open) return null;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      await onSave({
        ...preferences,
        workflow_style: style,
        custom_ai_rules: rules,
      });
      onClose();
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 bg-black/40 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl shadow-xl border border-slate-200 w-full max-w-lg overflow-hidden">
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-[#2564cf]/10 text-[#2564cf] flex items-center justify-center">
              <SlidersHorizontal className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                Customizar Meu Fluxo GTD
              </h2>
              <p className="text-xs text-slate-500">
                Adapte o rigor do GTD e as regras que seu agente MCP seguirá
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

        <form onSubmit={handleSubmit} className="p-6 space-y-5">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-2">
              Nível de organização GTD
            </label>
            <div className="grid grid-cols-3 gap-2">
              {(
                [
                  {
                    id: "simple",
                    title: "Simples",
                    desc: "Menos rigidez, foco em capturar e agir rápido",
                  },
                  {
                    id: "balanced",
                    title: "Equilibrado",
                    desc: "Fluxo GTD clássico (verbo + listas + contextos)",
                  },
                  {
                    id: "strict",
                    title: "Estrito",
                    desc: "Exige verbo físico e @contexto em cada ação",
                  },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setStyle(opt.id)}
                  className={`p-3 rounded-xl border text-left transition cursor-pointer ${
                    style === opt.id
                      ? "border-[#2564cf] bg-[#2564cf]/5 ring-1 ring-[#2564cf]"
                      : "border-slate-200 hover:border-slate-300"
                  }`}
                >
                  <div className="text-xs font-semibold text-slate-900">
                    {opt.title}
                  </div>
                  <div className="text-[11px] text-slate-500 mt-1 leading-snug">
                    {opt.desc}
                  </div>
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              Regras pessoais para seu Agente IA / MCP (opcional)
            </label>
            <textarea
              rows={4}
              value={rules}
              onChange={(e) => setRules(e.target.value)}
              placeholder="Ex: Sempre classifique tarefas pessoais em @casa; tarefas de trabalho com mais de 2 passos devem virar Projeto; nunca defina prazos sem eu confirmar."
              className="w-full p-3 text-xs sm:text-sm border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#2564cf]/30"
            />
            <p className="text-[11px] text-slate-400 mt-1">
              O Claude, Gemini ou Copilot lê estas regras automaticamente ao
              chamar a tool <code>obter_estrutura_gtd</code>.
            </p>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-sm text-slate-600 hover:bg-slate-100 rounded-lg"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-4 py-2 text-sm font-medium bg-[#2564cf] hover:bg-[#1d52ad] text-white rounded-lg flex items-center gap-1.5 cursor-pointer"
            >
              <Save className="w-4 h-4" />
              {saving ? "Salvando..." : "Salvar preferências"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
