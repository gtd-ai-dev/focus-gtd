import { NextResponse, type NextRequest } from "next/server";
import type { EmailOtpType } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/server";
import { safeNext } from "@/lib/safe-redirect";

export const dynamic = "force-dynamic";

const ALLOWED_TYPES: EmailOtpType[] = [
  "signup",
  "recovery",
  "email",
  "email_change",
  "invite",
  "magiclink",
];

/**
 * Target of the links sent in Supabase auth e-mails:
 *   {{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}&type=signup|recovery|...
 * Verifies the OTP server-side (works even if the link is opened in another browser),
 * sets the session cookies and redirects to a same-site path.
 */
export async function GET(request: NextRequest) {
  const { searchParams, origin } = new URL(request.url);
  const tokenHash = searchParams.get("token_hash");
  const type = searchParams.get("type") as EmailOtpType | null;
  const defaultNext = type === "recovery" ? "/redefinir-senha" : "/";
  const next = safeNext(searchParams.get("next"), defaultNext);

  if (!tokenHash || !type || !ALLOWED_TYPES.includes(type)) {
    return NextResponse.redirect(`${origin}/login?error=link_invalido`);
  }

  const supabase = await createClient();
  const { error } = await supabase.auth.verifyOtp({ type, token_hash: tokenHash });

  if (error) {
    const target = type === "recovery" ? "/esqueci-senha" : "/login";
    return NextResponse.redirect(`${origin}${target}?error=link_expirado`);
  }

  return NextResponse.redirect(`${origin}${next}`);
}
