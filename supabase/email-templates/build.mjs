// Generates the Supabase Auth e-mail templates (pt-BR) with the FocusGTD look.
// Run: node supabase/email-templates/build.mjs
// Then paste each file into Supabase > Authentication > Emails > Templates.
import { writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const dir = dirname(fileURLToPath(import.meta.url));
const BLUE = "#2564cf";

function layout({ preheader, title, intro, button, link, outro }) {
  const btn = button
    ? `<tr><td align="center" style="padding:8px 0 24px;">
        <a href="${link}" style="display:inline-block;background:${BLUE};color:#ffffff;font-weight:600;font-size:15px;line-height:20px;text-decoration:none;padding:13px 28px;border-radius:10px;">${button}</a>
      </td></tr>
      <tr><td style="padding:0 0 20px;font-size:12px;line-height:18px;color:#64748b;">
        Se o botão não funcionar, copie e cole este endereço no navegador:<br>
        <a href="${link}" style="color:${BLUE};word-break:break-all;">${link}</a>
      </td></tr>`
    : "";
  return `<!DOCTYPE html>
<html lang="pt-BR">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="color-scheme" content="light">
<title>${title}</title>
</head>
<body style="margin:0;padding:0;background:#f5f6f8;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;">
<div style="display:none;max-height:0;overflow:hidden;opacity:0;color:transparent;">${preheader}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f5f6f8;padding:32px 12px;">
<tr><td align="center">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:480px;background:#ffffff;border:1px solid #e2e8f0;border-radius:16px;">
    <tr><td style="padding:28px 28px 8px;">
      <table role="presentation" cellpadding="0" cellspacing="0"><tr>
        <td style="width:40px;height:40px;background:${BLUE};border-radius:10px;text-align:center;vertical-align:middle;color:#ffffff;font-size:22px;font-weight:700;line-height:40px;">&#10003;</td>
        <td style="padding-left:12px;">
          <div style="font-size:20px;font-weight:700;color:#0f172a;line-height:24px;">FocusGTD</div>
          <div style="font-size:12px;color:#64748b;line-height:16px;">Sistema GTD customizável + MCP para IAs</div>
        </td>
      </tr></table>
    </td></tr>
    <tr><td style="padding:20px 28px 0;">
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0">
        <tr><td style="font-size:20px;font-weight:700;color:#0f172a;line-height:28px;padding-bottom:12px;">${title}</td></tr>
        <tr><td style="font-size:15px;line-height:24px;color:#334155;padding-bottom:20px;">${intro}</td></tr>
        ${btn}
        <tr><td style="border-top:1px solid #f1f5f9;padding:16px 0 28px;font-size:12px;line-height:18px;color:#94a3b8;">${outro}</td></tr>
      </table>
    </td></tr>
  </table>
  <div style="max-width:480px;padding:16px 8px 0;font-size:11px;line-height:16px;color:#94a3b8;text-align:center;">
    FocusGTD &middot; Você recebeu este e-mail porque ele foi usado em uma conta FocusGTD.
  </div>
</td></tr>
</table>
</body>
</html>
`;
}

const confirmLink = (type, next = "") =>
  `{{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}&amp;type=${type}${next}`;

const templates = {
  "confirm-signup": {
    subject: "Confirme seu e-mail no FocusGTD",
    html: layout({
      preheader: "Falta só um passo para ativar sua conta GTD.",
      title: "Confirme seu e-mail",
      intro:
        "Bem-vindo(a) ao FocusGTD! Confirme que este endereço é seu para ativar a conta e receber seu template GTD completo (Inbox, Próximas Ações, Projetos, Aguardando Resposta e Algum Dia/Talvez).",
      button: "Confirmar meu e-mail",
      link: confirmLink("signup"),
      outro: "Se você não criou uma conta no FocusGTD, pode ignorar este e-mail com segurança.",
    }),
  },
  "reset-password": {
    subject: "Redefinir sua senha do FocusGTD",
    html: layout({
      preheader: "Use o link para criar uma nova senha. Ele vale por 1 hora.",
      title: "Redefinir sua senha",
      intro:
        "Recebemos um pedido para redefinir a senha da sua conta FocusGTD. Clique no botão abaixo para escolher uma nova senha. O link vale por 1 hora e só pode ser usado uma vez.",
      button: "Criar nova senha",
      link: confirmLink("recovery", "&amp;next=/redefinir-senha"),
      outro:
        "Não pediu essa alteração? Ignore este e-mail: sua senha atual continua valendo. Se isso se repetir, entre na sua conta e altere a senha em Meu perfil.",
    }),
  },
  "magic-link": {
    subject: "Seu link de acesso ao FocusGTD",
    html: layout({
      preheader: "Entre no FocusGTD com um clique.",
      title: "Entrar no FocusGTD",
      intro: "Clique no botão abaixo para entrar na sua conta. O link expira em pouco tempo e só funciona uma vez.",
      button: "Entrar agora",
      link: confirmLink("magiclink"),
      outro: "Se você não pediu este acesso, ignore este e-mail.",
    }),
  },
  "change-email": {
    subject: "Confirme a alteração de e-mail no FocusGTD",
    html: layout({
      preheader: "Confirme o novo endereço da sua conta.",
      title: "Confirme seu novo e-mail",
      intro:
        "Você pediu para trocar o e-mail da conta FocusGTD de {{ .Email }} para {{ .NewEmail }}. Confirme abaixo para concluir a alteração.",
      button: "Confirmar novo e-mail",
      link: `{{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}&amp;type=email_change`,
      outro: "Não foi você? Ignore este e-mail e altere sua senha em Meu perfil.",
    }),
  },
  invite: {
    subject: "Você foi convidado(a) para o FocusGTD",
    html: layout({
      preheader: "Aceite o convite para criar sua conta.",
      title: "Você recebeu um convite",
      intro: "Você foi convidado(a) para usar o FocusGTD. Aceite o convite para criar sua conta.",
      button: "Aceitar convite",
      link: confirmLink("invite"),
      outro: "Se você não esperava este convite, pode ignorar este e-mail.",
    }),
  },
  reauthentication: {
    subject: "Seu código de confirmação do FocusGTD",
    html: layout({
      preheader: "Código de confirmação de segurança.",
      title: "Código de confirmação",
      intro: `Use o código abaixo para confirmar a ação:<br><br><span style="display:inline-block;font-size:28px;letter-spacing:6px;font-weight:700;color:#0f172a;background:#f1f5f9;border-radius:10px;padding:10px 18px;">{{ .Token }}</span>`,
      button: null,
      link: "",
      outro: "Se você não pediu este código, ignore este e-mail e considere alterar sua senha.",
    }),
  },
  "password-changed": {
    subject: "Sua senha do FocusGTD foi alterada",
    html: layout({
      preheader: "Aviso de segurança: a senha da sua conta mudou.",
      title: "Sua senha foi alterada",
      intro:
        "A senha da conta FocusGTD associada a {{ .Email }} acabou de ser alterada. Se foi você, não precisa fazer nada.",
      button: "Redefinir senha agora",
      link: "{{ .SiteURL }}/esqueci-senha",
      outro:
        "Não reconhece essa alteração? Redefina a senha imediatamente pelo botão acima, pois alguém pode ter acesso à sua conta.",
    }),
  },
  "email-changed": {
    subject: "O e-mail da sua conta FocusGTD foi alterado",
    html: layout({
      preheader: "Aviso de segurança: o e-mail da conta mudou.",
      title: "E-mail da conta alterado",
      intro:
        "O e-mail da sua conta FocusGTD foi alterado de {{ .OldEmail }} para {{ .Email }}. Se foi você, não precisa fazer nada.",
      button: null,
      link: "",
      outro: "Não reconhece essa alteração? Responda a este e-mail ou entre em contato imediatamente.",
    }),
  },
};

const subjects = {};
for (const [name, t] of Object.entries(templates)) {
  writeFileSync(join(dir, `${name}.html`), t.html, "utf8");
  subjects[name] = t.subject;
}
writeFileSync(join(dir, "subjects.json"), JSON.stringify(subjects, null, 2) + "\n", "utf8");
console.log("generated:", Object.keys(templates).join(", "));
