"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, KeyRound, Lock, Mail, User } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { PhoneInput } from "./PhoneInput";
import { requireCaptchaToken, useTurnstile } from "./Turnstile";
import { Alert } from "./AuthCard";
import { parseE164, toE164, validatePassword } from "@/lib/phone";
import { translateAuthError } from "@/lib/auth-errors";

interface ProfileFormProps {
  email: string;
  initialName: string;
  initialPhone: string | null;
  createdAt: string;
}

const inputCls =
  "w-full pl-9 pr-3 py-2.5 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#2564cf]/30 focus:border-[#2564cf] disabled:bg-slate-50 disabled:text-slate-500";
const labelCls = "block text-xs font-medium text-slate-600 mb-1.5";
const primaryBtn =
  "py-2.5 px-5 bg-[#2564cf] hover:bg-[#1d52ad] disabled:opacity-60 disabled:cursor-not-allowed text-white text-sm font-medium rounded-lg transition cursor-pointer";

export function ProfileForm({ email, initialName, initialPhone, createdAt }: ProfileFormProps) {
  const router = useRouter();
  const parsed = parseE164(initialPhone);

  // Profile
  const [name, setName] = useState(initialName);
  const [country, setCountry] = useState(parsed.country);
  const [national, setNational] = useState(parsed.national);
  const [profileBusy, setProfileBusy] = useState(false);
  const [profileMsg, setProfileMsg] = useState<{ kind: "error" | "success"; text: string } | null>(null);

  // Password
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [confirm, setConfirm] = useState("");
  const [pwBusy, setPwBusy] = useState(false);
  const [pwMsg, setPwMsg] = useState<{ kind: "error" | "success"; text: string } | null>(null);
  const turnstile = useTurnstile((m) => setPwMsg({ kind: "error", text: m }));

  async function saveProfile(e: React.FormEvent) {
    e.preventDefault();
    setProfileMsg(null);
    const trimmed = name.trim();
    if (trimmed.length < 2) return setProfileMsg({ kind: "error", text: "Informe seu nome." });
    const phone = toE164(country, national);
    if (phone === undefined) {
      return setProfileMsg({ kind: "error", text: "Telefone inválido. Confira o país e o número ou deixe em branco." });
    }
    setProfileBusy(true);
    try {
      const supabase = createClient();
      const { data: auth } = await supabase.auth.getUser();
      if (!auth.user) throw new Error("Sessão expirada. Entre novamente.");
      const { error } = await supabase
        .from("profiles")
        .upsert({ user_id: auth.user.id, full_name: trimmed, phone }, { onConflict: "user_id" });
      if (error) throw error;
      setProfileMsg({ kind: "success", text: "Perfil atualizado." });
      router.refresh();
    } catch (err) {
      setProfileMsg({ kind: "error", text: translateAuthError(err) });
    } finally {
      setProfileBusy(false);
    }
  }

  async function changePassword(e: React.FormEvent) {
    e.preventDefault();
    setPwMsg(null);
    const rule = validatePassword(next);
    if (rule) return setPwMsg({ kind: "error", text: rule });
    if (next !== confirm) return setPwMsg({ kind: "error", text: "A nova senha e a confirmação não conferem." });
    if (next === current) return setPwMsg({ kind: "error", text: "A nova senha precisa ser diferente da atual." });

    setPwBusy(true);
    try {
      const captchaToken = requireCaptchaToken(turnstile.token);
      const supabase = createClient();
      // Re-authenticate with the current password so a stolen session alone cannot change it.
      const { error: verifyError } = await supabase.auth.signInWithPassword({
        email,
        password: current,
        options: { captchaToken },
      });
      if (verifyError) {
        const bad = /invalid login credentials/i.test(verifyError.message);
        throw bad ? new Error("A senha atual está incorreta.") : verifyError;
      }
      const { error: updateError } = await supabase.auth.updateUser({ password: next });
      if (updateError) throw updateError;
      // Sign out every other device/session; this one stays logged in.
      await supabase.auth.signOut({ scope: "others" });
      setCurrent("");
      setNext("");
      setConfirm("");
      setPwMsg({ kind: "success", text: "Senha alterada. Os outros dispositivos foram desconectados." });
    } catch (err) {
      setPwMsg({ kind: "error", text: translateAuthError(err) });
    } finally {
      turnstile.reset();
      setPwBusy(false);
    }
  }

  const since = new Date(createdAt).toLocaleDateString("pt-BR");

  return (
    <div className="min-h-screen bg-gradient-to-br from-[#eef4ff] via-[#f5f6f8] to-[#eef9f5] p-4 sm:p-8">
      <div className="max-w-xl mx-auto space-y-5">
        <Link href="/" className="inline-flex items-center gap-1.5 text-sm text-slate-500 hover:text-slate-900">
          <ArrowLeft className="w-4 h-4" /> Voltar para o FocusGTD
        </Link>

        <section className="bg-white rounded-2xl shadow-sm border border-slate-200/80 p-6">
          <div className="flex items-center gap-3 mb-5">
            <div className="w-12 h-12 rounded-full bg-[#2564cf] text-white flex items-center justify-center text-lg font-bold">
              {(name.trim() || email).charAt(0).toUpperCase()}
            </div>
            <div className="min-w-0">
              <h1 className="text-lg font-bold text-slate-900 truncate">{name.trim() || "Meu perfil"}</h1>
              <p className="text-xs text-slate-500 truncate">{email} · membro desde {since}</p>
            </div>
          </div>

          <form onSubmit={saveProfile} className="space-y-4">
            <div>
              <label htmlFor="p-name" className={labelCls}>Nome</label>
              <div className="relative">
                <User className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input id="p-name" required maxLength={120} autoComplete="name" value={name}
                  onChange={(e) => setName(e.target.value)} className={inputCls} />
              </div>
            </div>
            <div>
              <label htmlFor="p-email" className={labelCls}>E-mail</label>
              <div className="relative">
                <Mail className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input id="p-email" value={email} disabled readOnly className={inputCls} />
              </div>
            </div>
            <div>
              <label htmlFor="p-phone" className={labelCls}>
                Telefone <span className="text-slate-400 font-normal">(opcional)</span>
              </label>
              <PhoneInput id="p-phone" country={country} national={national}
                onChange={(c, n) => { setCountry(c); setNational(n); }} />
            </div>
            {profileMsg && <Alert kind={profileMsg.kind}>{profileMsg.text}</Alert>}
            <div className="flex justify-end">
              <button type="submit" disabled={profileBusy} className={primaryBtn}>
                {profileBusy ? "Salvando..." : "Salvar perfil"}
              </button>
            </div>
          </form>
        </section>

        <section className="bg-white rounded-2xl shadow-sm border border-slate-200/80 p-6">
          <div className="flex items-center gap-2 mb-1">
            <KeyRound className="w-4 h-4 text-[#2564cf]" />
            <h2 className="text-base font-bold text-slate-900">Alterar senha</h2>
          </div>
          <p className="text-xs text-slate-500 mb-5">
            Use pelo menos 8 caracteres, com letras e números. Ao alterar, os outros dispositivos são desconectados.
          </p>
          <form onSubmit={changePassword} className="space-y-4">
            {[
              { id: "pw-current", label: "Senha atual", value: current, set: setCurrent, auto: "current-password" },
              { id: "pw-new", label: "Nova senha", value: next, set: setNext, auto: "new-password" },
              { id: "pw-confirm", label: "Confirmar nova senha", value: confirm, set: setConfirm, auto: "new-password" },
            ].map((f) => (
              <div key={f.id}>
                <label htmlFor={f.id} className={labelCls}>{f.label}</label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input id={f.id} type="password" required autoComplete={f.auto} value={f.value}
                    onChange={(e) => f.set(e.target.value)} className={inputCls} />
                </div>
              </div>
            ))}
            {pwMsg && <Alert kind={pwMsg.kind}>{pwMsg.text}</Alert>}
            {turnstile.box}
            <div className="flex items-center justify-between">
              <Link href="/esqueci-senha" className="text-xs text-[#2564cf] hover:underline">
                Esqueci minha senha atual
              </Link>
              <button type="submit" disabled={pwBusy || (turnstile.enabled && !turnstile.token)} className={primaryBtn}>
                {pwBusy ? "Alterando..." : "Alterar senha"}
              </button>
            </div>
          </form>
        </section>
      </div>
    </div>
  );
}
