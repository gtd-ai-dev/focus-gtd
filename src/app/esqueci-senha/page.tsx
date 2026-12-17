"use client";

import { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { ArrowLeft, ArrowRight, Mail } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { requireCaptchaToken, useTurnstile } from "@/components/Turnstile";
import { Alert, AuthCard, authInputCls } from "@/components/AuthCard";
import { translateAuthError } from "@/lib/auth-errors";

function ForgotForm() {
  const params = useSearchParams();
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const turnstile = useTurnstile((m) => setError(m));

  useEffect(() => {
    if (params.get("error") === "link_expirado") {
      setError("Esse link expirou ou já foi usado. Peça um novo abaixo.");
    }
  }, [params]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const captchaToken = requireCaptchaToken(turnstile.token);
      const supabase = createClient();
      const { error: resetError } = await supabase.auth.resetPasswordForEmail(email.trim(), {
        captchaToken,
        redirectTo: `${window.location.origin}/auth/confirm?next=/redefinir-senha`,
      });
      // Only surface throttling/captcha problems. Unknown e-mails look identical to
      // known ones so this form cannot be used to discover who has an account.
      if (resetError && /rate|captcha|many|security/i.test(resetError.message)) throw resetError;
      setSent(true);
    } catch (err) {
      setError(translateAuthError(err));
    } finally {
      turnstile.reset();
      setLoading(false);
    }
  }

  return (
    <AuthCard title="Recuperar senha" subtitle="Enviaremos um link para você criar uma nova senha">
      {sent ? (
        <div className="space-y-4">
          <Alert kind="success">
            Se esse e-mail tiver uma conta, enviamos um link de redefinição. Ele vale por 1 hora.
            Confira também o spam.
          </Alert>
          <Link href="/login" className="inline-flex items-center gap-1.5 text-sm font-medium text-[#2564cf] hover:underline">
            <ArrowLeft className="w-4 h-4" /> Voltar para o login
          </Link>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label htmlFor="email" className="block text-xs font-medium text-slate-600 mb-1.5">
              E-mail da conta
            </label>
            <div className="relative">
              <Mail className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                id="email"
                type="email"
                required
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="voce@exemplo.com"
                className={authInputCls}
              />
            </div>
          </div>
          {error && <Alert kind="error">{error}</Alert>}
          {turnstile.box}
          <button
            type="submit"
            disabled={loading || (turnstile.enabled && !turnstile.token)}
            className="w-full py-2.5 px-4 bg-[#2564cf] hover:bg-[#1d52ad] disabled:opacity-60 disabled:cursor-not-allowed text-white text-sm font-medium rounded-lg flex items-center justify-center gap-2 transition cursor-pointer"
          >
            {loading ? "Enviando..." : "Enviar link de redefinição"}
            <ArrowRight className="w-4 h-4" />
          </button>
          <Link href="/login" className="inline-flex items-center gap-1.5 text-sm text-slate-500 hover:text-slate-800">
            <ArrowLeft className="w-4 h-4" /> Voltar para o login
          </Link>
        </form>
      )}
    </AuthCard>
  );
}

export default function ForgotPasswordPage() {
  return (
    <Suspense fallback={null}>
      <ForgotForm />
    </Suspense>
  );
}
