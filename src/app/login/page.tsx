"use client";

import { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { CheckCircle2, Sparkles, Lock, Mail, ArrowRight, User } from "lucide-react";
import { PhoneInput } from "@/components/PhoneInput";
import { requireCaptchaToken, useTurnstile } from "@/components/Turnstile";
import {
  DEFAULT_COUNTRY_ISO,
  findCountry,
  toE164,
  validatePassword,
  type Country,
} from "@/lib/phone";
import { safeNext } from "@/lib/safe-redirect";
import { translateAuthError } from "@/lib/auth-errors";
import { AuthorCredit } from "@/components/AuthorCredit";

const URL_ERRORS: Record<string, string> = {
  link_invalido: "Link inválido. Peça um novo e-mail.",
  link_expirado: "Esse link expirou ou já foi usado. Entre ou peça um novo.",
};

function LoginForm() {
  const router = useRouter();
  const params = useSearchParams();
  const [mode, setMode] = useState<"login" | "signup">("login");
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [country, setCountry] = useState<Country>(findCountry(DEFAULT_COUNTRY_ISO));
  const [national, setNational] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  const turnstile = useTurnstile((msg) => setError(msg));

  useEffect(() => {
    const code = params.get("error");
    if (code && URL_ERRORS[code]) setError(URL_ERRORS[code]);
    if (params.get("senha") === "alterada") {
      setMessage("Senha alterada com sucesso. Entre com a nova senha.");
    }
  }, [params]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    setMessage(null);

    try {
      const captchaToken = requireCaptchaToken(turnstile.token);
      const supabase = createClient();
      const nextUrl = safeNext(params.get("next"));

      if (mode === "login") {
        const { error: signInError } = await supabase.auth.signInWithPassword({
          email: email.trim(),
          password,
          options: { captchaToken },
        });
        if (signInError) throw signInError;
        router.push(nextUrl);
        router.refresh();
        return;
      }

      const name = fullName.trim();
      if (name.length < 2) throw new Error("Informe seu nome.");
      const passwordError = validatePassword(password);
      if (passwordError) throw new Error(passwordError);
      const phone = toE164(country, national);
      if (phone === undefined) {
        throw new Error("Telefone inválido. Confira o país e o número ou deixe em branco.");
      }

      const { data, error: signUpError } = await supabase.auth.signUp({
        email: email.trim(),
        password,
        options: {
          captchaToken,
          emailRedirectTo: `${window.location.origin}/auth/confirm`,
          data: { full_name: name, ...(phone ? { phone } : {}) },
        },
      });
      if (signUpError) throw signUpError;

      if (data.session) {
        router.push(nextUrl);
        router.refresh();
      } else {
        setMessage(
          "Conta criada! Enviamos um link de confirmação para o seu e-mail. Confirme para entrar."
        );
        setMode("login");
        setPassword("");
      }
    } catch (err) {
      setError(translateAuthError(err));
    } finally {
      turnstile.reset();
      setLoading(false);
    }
  }

  const inputCls =
    "w-full pl-9 pr-3 py-2.5 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#2564cf]/30 focus:border-[#2564cf]";

  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-[#eef4ff] via-[#f5f6f8] to-[#eef9f5] p-4">
      <div className="w-full max-w-md bg-white rounded-2xl shadow-lg border border-slate-200/80 p-6 sm:p-8">
        <div className="flex items-center gap-3 mb-6">
          <div className="w-10 h-10 rounded-xl bg-[#2564cf] text-white flex items-center justify-center shadow-sm">
            <CheckCircle2 className="w-6 h-6" />
          </div>
          <div>
            <h1 className="text-xl font-bold text-slate-900">Foco</h1>
            <p className="text-xs text-slate-500">
              Sistema GTD customizável + MCP para IAs
            </p>
          </div>
        </div>

        <div className="flex rounded-lg bg-slate-100 p-1 mb-6" role="tablist">
          {(["login", "signup"] as const).map((m) => (
            <button
              key={m}
              type="button"
              role="tab"
              aria-selected={mode === m}
              onClick={() => {
                setMode(m);
                setError(null);
                setMessage(null);
              }}
              className={`flex-1 py-2 text-sm font-medium rounded-md transition ${
                mode === m
                  ? "bg-white text-slate-900 shadow-sm"
                  : "text-slate-500 hover:text-slate-700"
              }`}
            >
              {m === "login" ? "Entrar" : "Criar conta"}
            </button>
          ))}
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          {mode === "signup" && (
            <div>
              <label htmlFor="full_name" className="block text-xs font-medium text-slate-600 mb-1.5">
                Nome
              </label>
              <div className="relative">
                <User className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  id="full_name"
                  type="text"
                  required
                  autoComplete="name"
                  maxLength={120}
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Seu nome"
                  className={inputCls}
                />
              </div>
            </div>
          )}

          <div>
            <label htmlFor="email" className="block text-xs font-medium text-slate-600 mb-1.5">
              E-mail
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
                className={inputCls}
              />
            </div>
          </div>

          {mode === "signup" && (
            <div>
              <label htmlFor="phone" className="block text-xs font-medium text-slate-600 mb-1.5">
                Telefone <span className="text-slate-400 font-normal">(opcional)</span>
              </label>
              <PhoneInput
                id="phone"
                country={country}
                national={national}
                onChange={(c, n) => {
                  setCountry(c);
                  setNational(n);
                }}
              />
            </div>
          )}

          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label htmlFor="password" className="block text-xs font-medium text-slate-600">
                Senha
              </label>
              {mode === "login" && (
                <Link
                  href="/esqueci-senha"
                  className="text-xs font-medium text-[#2564cf] hover:underline"
                >
                  Esqueci minha senha
                </Link>
              )}
            </div>
            <div className="relative">
              <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                id="password"
                type="password"
                required
                minLength={mode === "signup" ? 8 : undefined}
                autoComplete={mode === "signup" ? "new-password" : "current-password"}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder={mode === "signup" ? "Mínimo 8 caracteres, com letras e números" : "Sua senha"}
                className={inputCls}
              />
            </div>
          </div>

          {error && (
            <div role="alert" className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700">
              {error}
            </div>
          )}

          {message && (
            <div role="status" className="p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-xs text-emerald-700">
              {message}
            </div>
          )}

          {turnstile.box}

          <button
            type="submit"
            disabled={loading || (turnstile.enabled && !turnstile.token)}
            className="w-full py-2.5 px-4 bg-[#2564cf] hover:bg-[#1d52ad] disabled:opacity-60 disabled:cursor-not-allowed text-white text-sm font-medium rounded-lg flex items-center justify-center gap-2 transition cursor-pointer"
          >
            {loading
              ? "Processando..."
              : mode === "login"
              ? "Entrar no Foco"
              : "Criar minha conta"}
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

        <div className="mt-4 p-3 rounded-lg bg-amber-50 border border-amber-200 text-[11px] leading-relaxed text-amber-900">
          <strong>Versão piloto, sem garantia de disponibilidade.</strong> Suas
          tarefas ficam armazenadas em um banco de dados mantido pelo
          desenvolvedor, que tem acesso técnico a elas. Não registre senhas,
          dados pessoais sensíveis nem informações confidenciais da sua empresa.
          Você pode pedir a exclusão da sua conta e dos seus dados a qualquer
          momento ao desenvolvedor.
        </div>

        <p className="mt-4 text-[10px] leading-relaxed text-slate-400">
          Projeto independente e sem fins lucrativos, inspirado no método
          Getting Things Done. Sem afiliação com a David Allen Company,
          Microsoft ou Meta. Todas as marcas pertencem aos seus respectivos
          donos.
        </p>

        <AuthorCredit className="mt-5" />
      </div>
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense fallback={null}>
      <LoginForm />
    </Suspense>
  );
}
