import { NextResponse } from "next/server";
import { getRequestOrigin } from "@/lib/oauth";

export async function GET(request: Request) {
  const origin = getRequestOrigin(request);

  return NextResponse.json(
    {
      name: "FocusGTD",
      description:
        "Agente e sistema GTD customizável para captura, esclarecimento, organização por @contextos e revisão semanal.",
      url: origin,
      version: "1.0.0",
      protocolVersion: "0.2.0",
      capabilities: {
        streaming: false,
        pushNotifications: false,
      },
      interfaces: {
        mcp: `${origin}/api/mcp`,
        openapi: `${origin}/api/openapi.json`,
      },
      authentication: {
        schemes: ["oauth2", "bearer"],
        oauthMetadata: `${origin}/.well-known/oauth-authorization-server`,
      },
      skills: [
        {
          id: "gtd_capture",
          name: "Capturar na Inbox GTD",
          description: "Registra demandas vindas de e-mails, mensagens ou ideias na Inbox do usuário.",
        },
        {
          id: "gtd_clarify_organize",
          name: "Esclarecer e Organizar",
          description: "Define próxima ação física, projetos, aguardando resposta e @contextos.",
        },
        {
          id: "gtd_weekly_review",
          name: "Revisão Semanal GTD",
          description: "Gera diagnóstico e resumo de pendências por lista e contexto.",
        },
      ],
    },
    {
      headers: {
        "Access-Control-Allow-Origin": "*",
        "Cache-Control": "no-store",
      },
    }
  );
}
