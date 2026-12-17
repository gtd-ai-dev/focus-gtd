"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight, Lock } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { Alert, AuthCard, authInputCls } from "@/components/AuthCard";
import { validatePassword } from "@/lib/phone";
import { translateAuthError } from "@/lib/auth-errors";

export default function ResetPasswordPage() {
  const router = useRouter();
  const [ready, setReady] = useState<"checking" | "ok" | "none">("checking");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // The recovery link (/auth/confirm) already created a session; without one this page is useless.
  useEffect(() => {
    createClient()
      .auth.getUser()
      .then(({ data }) => setReady(data.user ? "ok" : "none"));
  }, []);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    const rule = validatePassword(password);
    if (rule) return setError(rule);
    if (password !== confirm) return setError("As senhas não conferem.");

    setLoading(true);
    try {
      const supabase = createClient();
      const { error: updateError } = await supabase.auth.updateUser({ password });
      if (updateError) throw updateError;
      // Invalidate every session (including whoever may have triggered the reset), then log in fresh.
      await supabase.auth.signOut({ scope: "global" });
      router.push("/login?senha=alterada");
      router.refresh();
    } catch (err) {
      setError(translateAuthError(err));
    } finally {
      setLoading(false);
    }
  }

  return (
    <AuthCard title="Nova senha" subtitle="Defina uma nova senha para a sua conta">
      {ready === "checking" && <p className="text-sm text-slate-500">Verificando link...</p>}
      {ready === "none" && (
        <div className="space-y-4">
          <Alert kind="error">Link inválido ou expirado. Peça um novo link de redefinição.</Alert>
          <Link href="/esqueci-senha" className="text-sm font-medium text-[#2564cf] hover:underline">
            Pedir novo link
          </Link>
        </div>
      )}
      {ready === "ok" && (
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label htmlFor="new" className="block text-xs font-medium text-slate-600 mb-1.5">Nova senha</label>
            <div className="relative">
              <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input id="new" type="password" required autoComplete="new-password" value={password}
                onChange={(e) => setPassword(e.target.value)} placeholder="Mínimo 8 caracteres, com letras e números"
                className={authInputCls} />
            </div>
          </div>
          <div>
            <label htmlFor="confirm" className="block text-xs font-medium text-slate-600 mb-1.5">Confirmar nova senha</label>
            <div className="relative">
              <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input id="confirm" type="password" required autoComplete="new-password" value={confirm}
                onChange={(e) => setConfirm(e.target.value)} placeholder="Repita a nova senha"
                className={authInputCls} />
            </div>
          </div>
          {error && <Alert kind="error">{error}</Alert>}
          <button type="submit" disabled={loading}
            className="w-full py-2.5 px-4 bg-[#2564cf] hover:bg-[#1d52ad] disabled:opacity-60 text-white text-sm font-medium rounded-lg flex items-center justify-center gap-2 transition cursor-pointer">
            {loading ? "Salvando..." : "Salvar nova senha"}
            <ArrowRight className="w-4 h-4" />
          </button>
        </form>
      )}
    </AuthCard>
  );
}
