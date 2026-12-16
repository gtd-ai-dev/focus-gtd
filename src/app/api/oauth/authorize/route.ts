import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { signAuthCode } from "@/lib/oauth";

export async function POST(request: Request) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: "Não autenticado" }, { status: 401 });
  }

  const formData = await request.formData();
  const clientId = String(formData.get("client_id") ?? "mcp-client");
  const redirectUri = String(formData.get("redirect_uri") ?? "");
  const codeChallenge = String(formData.get("code_challenge") ?? "");
  const state = String(formData.get("state") ?? "");
  const decision = String(formData.get("decision") ?? "approve");

  if (!redirectUri) {
    return NextResponse.json({ error: "redirect_uri obrigatório" }, { status: 400 });
  }

  const target = new URL(redirectUri);

  if (decision !== "approve") {
    target.searchParams.set("error", "access_denied");
    if (state) target.searchParams.set("state", state);
    return NextResponse.redirect(target.toString(), 302);
  }

  const code = signAuthCode({
    userId: user.id,
    clientId,
    redirectUri,
    codeChallenge,
  });

  target.searchParams.set("code", code);
  if (state) target.searchParams.set("state", state);

  return NextResponse.redirect(target.toString(), 302);
}
