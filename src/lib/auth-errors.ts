/** Maps Supabase auth errors to friendly pt-BR messages without leaking internals. */
export function translateAuthError(err: unknown): string {
  const raw = err instanceof Error ? err.message : "";
  const msg = raw.toLowerCase();
  if (msg.includes("invalid login credentials")) return "E-mail ou senha incorretos.";
  if (msg.includes("email not confirmed"))
    return "Confirme seu e-mail antes de entrar. Verifique sua caixa de entrada.";
  if (msg.includes("rate limit") || msg.includes("too many") || msg.includes("security purposes"))
    return "Muitas tentativas. Aguarde alguns minutos e tente de novo.";
  if (msg.includes("captcha")) return "Verificação de segurança falhou. Tente novamente.";
  if (msg.includes("weak") || msg.includes("pwned") || msg.includes("easy to guess"))
    return "Senha fraca ou vazada. Escolha uma senha mais forte.";
  if (msg.includes("same password") || msg.includes("different from the old"))
    return "A nova senha precisa ser diferente da atual.";
  if (msg.includes("session") && msg.includes("missing"))
    return "Sessão expirada. Entre novamente.";
  // Messages already written by this app (pt-BR) are shown as-is; anything else is generic.
  if (err instanceof Error && /[ãçéíóúâêô]|Informe|Complete|Telefone|Use |Senha|A senha|As senhas/.test(raw)) {
    return raw;
  }
  return "Não foi possível concluir. Tente novamente.";
}
