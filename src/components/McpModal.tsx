"use client";

import { useState } from "react";
import type { McpTokenInfo } from "@/lib/types";
import { X, Copy, Check, KeyRound, Trash2, Plug, Plus } from "lucide-react";

interface McpModalProps {
  open: boolean;
  onClose: () => void;
  tokens: McpTokenInfo[];
  onTokensChange: (tokens: McpTokenInfo[]) => void;
}

export function McpModal({
  open,
  onClose,
  tokens,
  onTokensChange,
}: McpModalProps) {
  const [newName, setNewName] = useState("Meu Agente IA");
  const [creating, setCreating] = useState(false);
  const [rawToken, setRawToken] = useState<string | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [activeClient, setActiveClient] = useState<
    | "chatgpt"
    | "claude-code"
    | "claude"
    | "gemini"
    | "copilot"
    | "muse-google"
    | "universal"
  >("chatgpt");

  if (!open) return null;

  const baseUrl =
    typeof window !== "undefined"
      ? window.location.origin
      : process.env.NEXT_PUBLIC_APP_URL || "https://seu-app.vercel.app";
  const mcpUrl = `${baseUrl}/api/mcp`;
  const displayToken = rawToken || "<SEU_TOKEN_MCP>";

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setCreating(true);
    try {
      const res = await fetch("/api/mcp-tokens", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: newName }),
      });
      const data = await res.json();
      if (res.ok && data.token) {
        setRawToken(data.rawToken);
        onTokensChange([data.token, ...tokens]);
        setNewName("");
      }
    } finally {
      setCreating(false);
    }
  }

  async function handleDelete(id: string) {
    const res = await fetch(`/api/mcp-tokens?id=${encodeURIComponent(id)}`, {
      method: "DELETE",
    });
    if (res.ok) {
      onTokensChange(tokens.filter((t) => t.id !== id));
    }
  }

  function copyText(key: string, value: string) {
    navigator.clipboard.writeText(value);
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(null), 2000);
  }

  const museGoogleInstructions = `1. Meta Muse (Web / WhatsApp) — Conector OpenAPI:
   No chat do Muse, envie:
   "Crie um conector personalizado usando a especificação ${baseUrl}/api/openapi.json com Authorization: Bearer ${displayToken}. Todos os dias às 7h, leia meus e-mails pendentes e use captureGtdItem para registrar na minha Inbox do FocusGTD."

2. Meta Muse Code (Terminal):
   Adicione em ~/.config/muse/settings.json usando type: "streamable-http" e url: "${mcpUrl}".

3. Google Workspace Studio / Gemini Agent / A2A:
   - Webhook/REST: POST ${baseUrl}/api/gtd/capture (Header Authorization: Bearer ${displayToken})
   - OpenAPI Spec: ${baseUrl}/api/openapi.json
   - Google A2A Agent Card: ${baseUrl}/.well-known/agent.json`;

  const claudeCodeSnippet = `claude mcp add --transport http focusgtd ${mcpUrl} --header "Authorization: Bearer ${displayToken}"`;

  const universalSnippet = JSON.stringify(
    {
      mcpServers: {
        focusgtd: {
          type: "http",
          url: mcpUrl,
          headers: {
            Authorization: `Bearer ${displayToken}`,
          },
        },
      },
    },
    null,
    2
  );

  const claudeSnippet = JSON.stringify(
    {
      mcpServers: {
        focusgtd: {
          command: "npx",
          args: [
            "-y",
            "mcp-remote",
            mcpUrl,
            "--header",
            `Authorization: Bearer ${displayToken}`,
          ],
        },
      },
    },
    null,
    2
  );

  const geminiSnippet = JSON.stringify(
    {
      mcpServers: {
        focusgtd: {
          httpUrl: mcpUrl,
          headers: {
            Authorization: `Bearer ${displayToken}`,
          },
        },
      },
    },
    null,
    2
  );

  const chatgptInstructions = `1. No ChatGPT, acesse Plugins → Adicionar → "Adicionar servidor MCP personalizado".
2. Nome: FocusGTD
3. URL do servidor:
   ${mcpUrl}
4. Autenticação: deixe selecionado "OAuth" (o FocusGTD suporta descoberta automática OAuth 2.1 + PKCE!).
5. Marque "Entendo e quero continuar" → "Criar como plugin" e clique em "Autorizar acesso" na tela do FocusGTD.
6. Prompt pronto para capturar seus e-mails direto na Inbox:
   "Leia meus e-mails não lidos no Gmail/Outlook, identifique pendências e use a ferramenta capturar_item do FocusGTD para salvar cada uma na minha Inbox."`;

  const copilotInstructions = `1. No Microsoft Copilot Studio / Copilot Web, vá em Ações (Tools) → Adicionar conector MCP (Streamable HTTP).
2. URL do servidor MCP:
   ${mcpUrl}
3. Autenticação: API Key / Bearer Header
   Header: Authorization
   Valor: Bearer ${displayToken}
4. Tools disponíveis automaticamente:
   - obter_estrutura_gtd (lê suas listas e contextos customizados)
   - capturar_item (adiciona direto na sua Inbox)
   - listar_itens (lista tarefas por lista/contexto/status)
   - esclarecer_e_organizar (define próxima ação, projeto, aguardando ou contexto)
   - revisao_semanal (resumo completo para revisão)`;

  return (
    <div className="fixed inset-0 z-50 bg-black/40 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl shadow-xl border border-slate-200 w-full max-w-2xl max-h-[90vh] flex flex-col overflow-hidden">
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-[#2564cf]/10 text-[#2564cf] flex items-center justify-center">
              <Plug className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                Conectar sua IA (MCP Server)
              </h2>
              <p className="text-xs text-slate-500">
                Conecte Claude Desktop, Gemini ou Copilot Web direto no seu GTD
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

        <div className="p-6 overflow-y-auto space-y-6">
          {/* Endpoint URL */}
          <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200">
            <div className="text-xs font-medium text-slate-500 mb-1">
              Endpoint MCP Remoto (Streamable HTTP)
            </div>
            <div className="flex items-center justify-between gap-2">
              <code className="text-xs sm:text-sm font-mono text-slate-800 break-all">
                {mcpUrl}
              </code>
              <button
                type="button"
                onClick={() => copyText("url", mcpUrl)}
                className="shrink-0 px-2.5 py-1.5 text-xs font-medium bg-white border border-slate-200 rounded-lg hover:bg-slate-50 flex items-center gap-1"
              >
                {copiedKey === "url" ? (
                  <Check className="w-3.5 h-3.5 text-emerald-600" />
                ) : (
                  <Copy className="w-3.5 h-3.5" />
                )}
                Copiar
              </button>
            </div>
          </div>

          {/* Token Creation */}
          <div>
            <h3 className="text-sm font-semibold text-slate-800 mb-2 flex items-center gap-1.5">
              <KeyRound className="w-4 h-4 text-[#2564cf]" />
              1. Gerar Token de Acesso
            </h3>
            <form onSubmit={handleCreate} className="flex gap-2">
              <input
                type="text"
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                placeholder="Ex: Claude Desktop, Copilot Web..."
                className="flex-1 px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#2564cf]/30"
              />
              <button
                type="submit"
                disabled={creating}
                className="px-4 py-2 bg-[#2564cf] hover:bg-[#1d52ad] text-white text-sm font-medium rounded-lg flex items-center gap-1.5 shrink-0 cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                {creating ? "Gerando..." : "Gerar Token"}
              </button>
            </form>

            {rawToken && (
              <div className="mt-3 p-3.5 rounded-xl bg-emerald-50 border border-emerald-200">
                <p className="text-xs font-semibold text-emerald-800 mb-1">
                  Token gerado! Copie agora (ele não será exibido novamente):
                </p>
                <div className="flex items-center justify-between gap-2">
                  <code className="text-xs font-mono text-emerald-950 break-all">
                    {rawToken}
                  </code>
                  <button
                    type="button"
                    onClick={() => copyText("token", rawToken)}
                    className="shrink-0 px-2.5 py-1 text-xs font-medium bg-white border border-emerald-300 rounded-md hover:bg-emerald-100 flex items-center gap-1"
                  >
                    {copiedKey === "token" ? (
                      <Check className="w-3.5 h-3.5 text-emerald-700" />
                    ) : (
                      <Copy className="w-3.5 h-3.5" />
                    )}
                    Copiar
                  </button>
                </div>
              </div>
            )}

            {tokens.length > 0 && (
              <div className="mt-3 space-y-1.5">
                {tokens.map((t) => (
                  <div
                    key={t.id}
                    className="flex items-center justify-between px-3 py-2 rounded-lg border border-slate-100 bg-slate-50/60 text-xs"
                  >
                    <div>
                      <span className="font-medium text-slate-800">{t.name}</span>
                      <span className="ml-2 font-mono text-slate-400">
                        {t.token_prefix}...
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleDelete(t.id)}
                      className="text-slate-400 hover:text-red-600 p-1"
                      title="Revogar token"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Client Snippets */}
          <div>
            <h3 className="text-sm font-semibold text-slate-800 mb-2">
              2. Configurar no seu Cliente de IA
            </h3>
            <div className="flex flex-wrap gap-1.5 mb-3">
              {(
                [
                  { id: "chatgpt", label: "ChatGPT" },
                  { id: "claude-code", label: "Claude Code" },
                  { id: "claude", label: "Claude Desktop" },
                  { id: "gemini", label: "Gemini / Antigravity" },
                  { id: "copilot", label: "Copilot Web" },
                  { id: "muse-google", label: "Meta Muse / Google" },
                  { id: "universal", label: "Cursor / DeepSeek / JSON" },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveClient(tab.id)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-medium transition ${
                    activeClient === tab.id
                      ? "bg-[#2564cf] text-white"
                      : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            <div className="relative">
              <pre className="p-4 rounded-xl bg-slate-900 text-slate-100 text-xs font-mono overflow-x-auto whitespace-pre-wrap">
                {activeClient === "chatgpt"
                  ? chatgptInstructions
                  : activeClient === "claude-code"
                  ? claudeCodeSnippet
                  : activeClient === "claude"
                  ? claudeSnippet
                  : activeClient === "gemini"
                  ? geminiSnippet
                  : activeClient === "copilot"
                  ? copilotInstructions
                  : activeClient === "muse-google"
                  ? museGoogleInstructions
                  : universalSnippet}
              </pre>
              <button
                type="button"
                onClick={() =>
                  copyText(
                    "snippet",
                    activeClient === "chatgpt"
                      ? chatgptInstructions
                      : activeClient === "claude-code"
                      ? claudeCodeSnippet
                      : activeClient === "claude"
                      ? claudeSnippet
                      : activeClient === "gemini"
                      ? geminiSnippet
                      : activeClient === "copilot"
                      ? copilotInstructions
                      : activeClient === "muse-google"
                      ? museGoogleInstructions
                      : universalSnippet
                  )
                }
                className="absolute top-2.5 right-2.5 px-2.5 py-1 text-xs bg-slate-800 hover:bg-slate-700 text-slate-200 rounded-md flex items-center gap-1"
              >
                {copiedKey === "snippet" ? (
                  <Check className="w-3.5 h-3.5 text-emerald-400" />
                ) : (
                  <Copy className="w-3.5 h-3.5" />
                )}
                Copiar
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
