"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import Script from "next/script";
import { createClient } from "@/lib/supabase/client";
import { CheckCircle2, Sparkles, Lock, Mail, ArrowRight } from "lucide-react";

declare global {
  interface Window {
    turnstile?: {
      render: (
        container: HTMLElement,
        options: {
          sitekey: string;
          theme?: "light" | "dark" | "auto";
          language?: string;
          callback?: (token: string) => void;
          "expired-callback"?: () => void;
          "error-callback"?: () => void;
        }
      ) => string;
      reset: (widgetId?: string) => void;
      remove: (widgetId?: string) => void;
    };
  }
}

const TURNSTILE_SITE_KEY = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY || "";

export default function LoginPage() {
  const router = useRouter();
  const [mode, setMode] = useState<"login" | "signup">("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [turnstileToken, setTurnstileToken] = useState<string | null>(null);
  const [scriptLoaded, setScriptLoaded] = useState(false);

  const turnstileRef = useRef<HTMLDivElement | null>(null);
  const widgetIdRef = useRef<string | null>(null);

  const resetTurnstile = useCallback(() => {
    setTurnstileToken(null);
    if (typeof window !== "undefined" && window.turnstile && widgetIdRef.current) {
      window.turnstile.reset(widgetIdRef.current);
    }
  }, []);

  const renderTurnstile = useCallback(() => {
    if (
      !TURNSTILE_SITE_KEY ||
      typeof window === "undefined" ||
      !window.turnstile ||
      !turnstileRef.current
    ) {
      return;
    }

    if (widgetIdRef.current) {
      window.turnstile.remove(widgetIdRef.current);
      widgetIdRef.current = null;
    }

    widgetIdRef.current = window.turnstile.render(turnstileRef.current, {
      sitekey: TURNSTILE_SITE_KEY,
      theme: "light",
      language: "pt-br",
      callback: (token: string) => {
        setTurnstileToken(token);
        setError(null);
      },
      "expired-callback": () => {
        setTurnstileToken(null);
      },
      "error-callback": () => {
        setTurnstileToken(null);
        setError("Falha na verificação de segurança. Recarregue o desafio.");
      },
    });
  }, []);

  useEffect(() => {
    if (scriptLoaded || (typeof window !== "undefined" && window.turnstile)) {
      renderTurnstile();
    }
    return () => {
      if (typeof window !== "undefined" && window.turnstile && widgetIdRef.current) {
        window.turnstile.remove(widgetIdRef.current);
        widgetIdRef.current = null;
      }
    };
  }, [scriptLoaded, renderTurnstile]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    setMessage(null);

    try {
      if (TURNSTILE_SITE_KEY) {
        if (!turnstileToken) {
          throw new Error("Complete a verificação de segurança (Cloudflare Turnstile).");
        }

        const verifyRes = await fetch("/api/auth/verify-turnstile", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ token: turnstileToken }),
        });

        const verifyData = (await verifyRes.json()) as { ok?: boolean; error?: string };
        if (!verifyRes.ok || !verifyData.ok) {
          resetTurnstile();
          throw new Error(
            verifyData.error || "Verificação anti-bot falhou. Tente novamente."
          );
        }
      }

      const supabase = createClient();
      if (mode === "login") {
        const { error: signInError } = await supabase.auth.signInWithPassword({
          email,
          password,
        });
        if (signInError) {
          resetTurnstile();
          throw signInError;
        }
        const nextUrl =
          typeof window !== "undefined"
            ? new URLSearchParams(window.location.search).get("next") || "/"
            : "/";
        router.push(nextUrl);
        router.refresh();
      } else {
        const { data, error: signUpError } = await supabase.auth.signUp({
          email,
          password,
        });
        if (signUpError) {
          resetTurnstile();
          throw signUpError;
        }
        if (data.session) {
          const nextUrl =
            typeof window !== "undefined"
              ? new URLSearchParams(window.location.search).get("next") || "/"
              : "/";
          router.push(nextUrl);
          router.refresh();
        } else {
          setMessage(
            "Conta criada! Verifique seu e-mail para confirmar o cadastro ou faça login."
          );
          setMode("login");
          resetTurnstile();
        }
      }
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Erro ao autenticar. Tente novamente."
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-[#eef4ff] via-[#f5f6f8] to-[#eef9f5] p-4">
      {TURNSTILE_SITE_KEY && (
        <Script
          src="https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit"
          strategy="afterInteractive"
          onLoad={() => setScriptLoaded(true)}
        />
      )}
      <div className="w-full max-w-md bg-white rounded-2xl shadow-lg border border-slate-200/80 p-6 sm:p-8">
        <div className="flex items-center gap-3 mb-6">
          <div className="w-10 h-10 rounded-xl bg-[#2564cf] text-white flex items-center justify-center shadow-sm">
            <CheckCircle2 className="w-6 h-6" />
          </div>
          <div>
            <h1 className="text-xl font-bold text-slate-900">FocusGTD</h1>
            <p className="text-xs text-slate-500">
              Sistema GTD customizável + MCP para IAs
            </p>
          </div>
        </div>

        <div className="flex rounded-lg bg-slate-100 p-1 mb-6">
          <button
            type="button"
            onClick={() => {
              setMode("login");
              setError(null);
            }}
            className={`flex-1 py-2 text-sm font-medium rounded-md transition ${
              mode === "login"
                ? "bg-white text-slate-900 shadow-sm"
                : "text-slate-500 hover:text-slate-700"
            }`}
          >
            Entrar
          </button>
          <button
            type="button"
            onClick={() => {
              setMode("signup");
              setError(null);
            }}
            className={`flex-1 py-2 text-sm font-medium rounded-md transition ${
              mode === "signup"
                ? "bg-white text-slate-900 shadow-sm"
                : "text-slate-500 hover:text-slate-700"
            }`}
          >
            Criar conta
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1.5">
              E-mail
            </label>
            <div className="relative">
              <Mail className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="voce@exemplo.com"
                className="w-full pl-9 pr-3 py-2.5 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#2564cf]/30 focus:border-[#2564cf]"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1.5">
              Senha
            </label>
            <div className="relative">
              <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="password"
                required
                minLength={6}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Mínimo 6 caracteres"
                className="w-full pl-9 pr-3 py-2.5 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#2564cf]/30 focus:border-[#2564cf]"
              />
            </div>
          </div>

          {error && (
            <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700">
              {error}
            </div>
          )}

          {message && (
            <div className="p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-xs text-emerald-700">
              {message}
            </div>
          )}

          {TURNSTILE_SITE_KEY && (
            <div className="flex justify-center items-center min-h-[65px]">
              <div ref={turnstileRef} />
            </div>
          )}

          <button
            type="submit"
            disabled={loading || (Boolean(TURNSTILE_SITE_KEY) && !turnstileToken)}
            className="w-full py-2.5 px-4 bg-[#2564cf] hover:bg-[#1d52ad] disabled:opacity-60 disabled:cursor-not-allowed text-white text-sm font-medium rounded-lg flex items-center justify-center gap-2 transition cursor-pointer"
          >
            {loading
              ? "Processando..."
              : mode === "login"
              ? "Entrar no FocusGTD"
              : "Criar minha conta GTD"}
            <ArrowRight className="w-4 h-4" />
          </button>
        </form>

        <div className="mt-6 pt-5 border-t border-slate-100 flex items-start gap-2.5 text-xs text-slate-500">
          <Sparkles className="w-4 h-4 text-[#2564cf] shrink-0 mt-0.5" />
          <p>
            Ao criar sua conta, você recebe um template GTD completo (Inbox,
            Próximas Ações, Projetos, Aguardando Resposta, Algum Dia/Talvez) que
            pode customizar livremente e conectar via MCP ao Claude, Gemini ou
            Copilot.
          </p>
        </div>
      </div>
    </div>
  );
}
