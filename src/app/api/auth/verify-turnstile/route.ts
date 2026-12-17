import { NextRequest, NextResponse } from "next/server";

interface TurnstileVerifyResponse {
  success: boolean;
  "error-codes"?: string[];
}

export async function POST(request: NextRequest) {
  const secretKey = process.env.TURNSTILE_SECRET_KEY;

  if (!secretKey) {
    if (process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY) {
      return NextResponse.json(
        { ok: false, error: "Configuração de segurança Turnstile incompleta no servidor." },
        { status: 500 }
      );
    }
    return NextResponse.json({ ok: true, skipped: true });
  }

  let body: { token?: unknown };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { ok: false, error: "Requisição inválida." },
      { status: 400 }
    );
  }

  const token = typeof body.token === "string" ? body.token.trim() : "";
  if (!token) {
    return NextResponse.json(
      { ok: false, error: "Complete a verificação de segurança (Cloudflare Turnstile)." },
      { status: 400 }
    );
  }

  const formData = new URLSearchParams();
  formData.append("secret", secretKey);
  formData.append("response", token);

  const forwardedFor = request.headers.get("x-forwarded-for");
  const remoteIp = forwardedFor ? forwardedFor.split(",")[0].trim() : request.headers.get("x-real-ip");
  if (remoteIp) {
    formData.append("remoteip", remoteIp);
  }

  try {
    const verifyRes = await fetch(
      "https://challenges.cloudflare.com/turnstile/v0/siteverify",
      {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: formData.toString(),
      }
    );

    const data = (await verifyRes.json()) as TurnstileVerifyResponse;
    if (!data.success) {
      return NextResponse.json(
        {
          ok: false,
          error: "Verificação anti-bot falhou. Tente novamente.",
        },
        { status: 400 }
      );
    }

    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json(
      { ok: false, error: "Erro ao validar verificação de segurança." },
      { status: 502 }
    );
  }
}
