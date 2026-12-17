"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Script from "next/script";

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

export const TURNSTILE_SITE_KEY = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY || "";

/**
 * Cloudflare Turnstile as a hook + box. `token` is null until solved.
 * Always verify the token server-side with `verifyTurnstile` before trusting it.
 */
export function useTurnstile(onError?: (msg: string) => void) {
  const [token, setToken] = useState<string | null>(null);
  const [scriptLoaded, setScriptLoaded] = useState(false);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const widgetIdRef = useRef<string | null>(null);

  const reset = useCallback(() => {
    setToken(null);
    if (typeof window !== "undefined" && window.turnstile && widgetIdRef.current) {
      window.turnstile.reset(widgetIdRef.current);
    }
  }, []);

  useEffect(() => {
    if (!TURNSTILE_SITE_KEY) return;
    if (!(scriptLoaded || (typeof window !== "undefined" && window.turnstile))) return;
    if (!window.turnstile || !containerRef.current) return;

    if (widgetIdRef.current) {
      window.turnstile.remove(widgetIdRef.current);
      widgetIdRef.current = null;
    }
    widgetIdRef.current = window.turnstile.render(containerRef.current, {
      sitekey: TURNSTILE_SITE_KEY,
      theme: "light",
      language: "pt-br",
      callback: (t: string) => setToken(t),
      "expired-callback": () => setToken(null),
      "error-callback": () => {
        setToken(null);
        onError?.("Falha na verificação de segurança. Recarregue o desafio.");
      },
    });

    return () => {
      if (window.turnstile && widgetIdRef.current) {
        window.turnstile.remove(widgetIdRef.current);
        widgetIdRef.current = null;
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [scriptLoaded]);

  const box = TURNSTILE_SITE_KEY ? (
    <>
      <Script
        src="https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit"
        strategy="afterInteractive"
        onLoad={() => setScriptLoaded(true)}
      />
      <div className="flex justify-center items-center min-h-[65px]">
        <div ref={containerRef} />
      </div>
    </>
  ) : null;

  return { token, reset, box, enabled: Boolean(TURNSTILE_SITE_KEY) };
}

/** Server-side check through /api/auth/verify-turnstile. Throws a user-facing message on failure. */
export async function verifyTurnstile(token: string | null): Promise<void> {
  if (!TURNSTILE_SITE_KEY) return;
  if (!token) {
    throw new Error("Complete a verificação de segurança (Cloudflare Turnstile).");
  }
  const res = await fetch("/api/auth/verify-turnstile", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ token }),
  });
  const data = (await res.json().catch(() => ({}))) as { ok?: boolean; error?: string };
  if (!res.ok || !data.ok) {
    throw new Error(data.error || "Verificação anti-bot falhou. Tente novamente.");
  }
}
