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
 * Pass the token to Supabase as `captchaToken` (see `requireCaptchaToken`).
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

/**
 * The token is validated by Supabase Auth itself (Authentication > Attack Protection > CAPTCHA),
 * so it must be passed as `captchaToken` to signIn/signUp/resetPasswordForEmail.
 * Tokens are single-use: never send the same token to another endpoint first.
 */
export function requireCaptchaToken(token: string | null): string | undefined {
  if (!TURNSTILE_SITE_KEY) return undefined;
  if (!token) {
    throw new Error("Complete a verificação de segurança (Cloudflare Turnstile).");
  }
  return token;
}
