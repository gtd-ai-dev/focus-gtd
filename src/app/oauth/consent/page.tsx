import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { CheckCircle2, ShieldCheck } from "lucide-react";

export const dynamic = "force-dynamic";

interface ConsentPageProps {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

function getParam(
  params: Record<string, string | string[] | undefined>,
  key: string
): string {
  const val = params[key];
  return Array.isArray(val) ? val[0] ?? "" : val ?? "";
}

export default async function OAuthConsentPage({
  searchParams,
}: ConsentPageProps) {
  const params = await searchParams;
  const clientId = getParam(params, "client_id") || "Agente IA";
  const redirectUri = getParam(params, "redirect_uri");
  const codeChallenge = getParam(params, "code_challenge");
  const state = getParam(params, "state");

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    const qs = new URLSearchParams();
    for (const [k, v] of Object.entries(params)) {
      if (typeof v === "string") qs.set(k, v);
    }
    const nextUrl = `/oauth/consent?${qs.toString()}`;
    redirect(`/login?next=${encodeURIComponent(nextUrl)}`);
  }

  if (!redirectUri) {
    return (
      <div className="min-h-screen flex items-center justify-center p-4 bg-[#f5f6f8]">
        <div className="bg-white rounded-2xl border border-slate-200 p-6 max-w-md w-full text-center">
          <h1 className="text-lg font-bold text-slate-900">
            Solicitação OAuth inválida
          </h1>
          <p className="text-xs text-slate-500 mt-2">
            Parâmetro <code>redirect_uri</code> ausente.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-[#eef4ff] via-[#f5f6f8] to-[#eef9f5] p-4">
      <div className="w-full max-w-md bg-white rounded-2xl shadow-lg border border-slate-200 p-6 sm:p-8">
        <div className="flex items-center gap-3 mb-5">
          <div className="w-10 h-10 rounded-xl bg-[#2564cf] text-white flex items-center justify-center">
            <CheckCircle2 className="w-6 h-6" />
          </div>
          <div>
            <h1 className="text-lg font-bold text-slate-900">
              Autorizar acesso ao FocusGTD
            </h1>
            <p className="text-xs text-slate-500">
              Logado como <strong>{user.email}</strong>
            </p>
          </div>
        </div>

        <div className="p-4 rounded-xl bg-slate-50 border border-slate-200/80 space-y-2 mb-6 text-xs text-slate-600">
          <div className="flex items-center gap-2 font-semibold text-slate-800">
            <ShieldCheck className="w-4 h-4 text-[#0f7b0f]" />
            <span>O cliente ({clientId}) solicita permissão para:</span>
          </div>
          <ul className="list-disc pl-5 space-y-1">
            <li>Ler suas listas e @contextos GTD customizados</li>
            <li>Capturar novos itens na sua Inbox</li>
            <li>Esclarecer, organizar e revisar suas tarefas</li>
          </ul>
        </div>

        <form action="/api/oauth/authorize" method="POST" className="flex gap-3">
          <input type="hidden" name="client_id" value={clientId} />
          <input type="hidden" name="redirect_uri" value={redirectUri} />
          <input type="hidden" name="code_challenge" value={codeChallenge} />
          <input type="hidden" name="state" value={state} />

          <button
            type="submit"
            name="decision"
            value="deny"
            className="flex-1 py-2.5 px-4 border border-slate-200 rounded-lg text-sm font-medium text-slate-600 hover:bg-slate-50 cursor-pointer"
          >
            Cancelar
          </button>
          <button
            type="submit"
            name="decision"
            value="approve"
            className="flex-1 py-2.5 px-4 bg-[#2564cf] hover:bg-[#1d52ad] text-white rounded-lg text-sm font-medium cursor-pointer"
          >
            Autorizar acesso
          </button>
        </form>
      </div>
    </div>
  );
}
