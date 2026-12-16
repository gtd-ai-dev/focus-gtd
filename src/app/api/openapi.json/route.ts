import { NextResponse } from "next/server";
import { getRequestOrigin } from "@/lib/oauth";

export async function GET(request: Request) {
  const origin = getRequestOrigin(request);

  const spec = {
    openapi: "3.1.0",
    info: {
      title: "FocusGTD API",
      version: "1.0.0",
      description:
        "API REST GTD customizável para agentes autônomos (Meta Muse, Google Workspace Studio, Copilot e Custom GPTs).",
    },
    servers: [{ url: origin }],
    components: {
      securitySchemes: {
        BearerAuth: {
          type: "http",
          scheme: "bearer",
          description: "Token MCP/API gerado dentro do FocusGTD (fgtd_...).",
        },
      },
    },
    security: [{ BearerAuth: [] }],
    paths: {
      "/api/gtd/structure": {
        get: {
          operationId: "getGtdStructure",
          summary: "Obtém listas customizadas, @contextos e regras pessoais do usuário",
          responses: {
            "200": { description: "Estrutura GTD do usuário" },
          },
        },
      },
      "/api/gtd/capture": {
        post: {
          operationId: "captureGtdItem",
          summary: "Captura uma nova tarefa, ideia ou pendência na Inbox GTD",
          requestBody: {
            required: true,
            content: {
              "application/json": {
                schema: {
                  type: "object",
                  required: ["title"],
                  properties: {
                    title: { type: "string", description: "Título da demanda capturada" },
                    notes: { type: "string", description: "Detalhes ou resumo de e-mail" },
                    listSlugOrId: { type: "string", description: "Opcional; padrão Inbox" },
                    contextNameOrId: { type: "string", description: "Ex: @computador, @casa" },
                    dueDate: { type: "string", description: "YYYY-MM-DD" },
                    isImportant: { type: "boolean", description: "Marcar como Importante" },
                    isMyDay: { type: "boolean", description: "Adicionar ao Meu Dia" },
                  },
                },
              },
            },
          },
          responses: {
            "201": { description: "Item capturado com sucesso" },
          },
        },
      },
      "/api/gtd/items": {
        get: {
          operationId: "listGtdItems",
          summary: "Lista tarefas GTD com filtros opcionais",
          parameters: [
            { name: "list", in: "query", schema: { type: "string" } },
            { name: "context", in: "query", schema: { type: "string" } },
            {
              name: "status",
              in: "query",
              schema: { type: "string", enum: ["pending", "in_progress", "paused", "done"] },
            },
          ],
          responses: {
            "200": { description: "Lista de itens" },
          },
        },
      },
      "/api/gtd/items/{id}": {
        patch: {
          operationId: "clarifyAndOrganizeGtdItem",
          summary: "Esclarece e organiza um item (próxima ação, lista, contexto, projeto)",
          parameters: [
            { name: "id", in: "path", required: true, schema: { type: "string" } },
          ],
          requestBody: {
            required: true,
            content: {
              "application/json": {
                schema: {
                  type: "object",
                  properties: {
                    targetListSlugOrId: { type: "string" },
                    nextAction: { type: "string" },
                    contextNameOrId: { type: "string", nullable: true },
                    isProject: { type: "boolean" },
                    waitingFor: { type: "string", nullable: true },
                    dueDate: { type: "string", nullable: true },
                    status: {
                      type: "string",
                      enum: ["pending", "in_progress", "paused", "done", "canceled"],
                    },
                    isImportant: { type: "boolean" },
                    isMyDay: { type: "boolean" },
                  },
                },
              },
            },
          },
          responses: {
            "200": { description: "Item atualizado" },
          },
        },
      },
    },
  };

  return NextResponse.json(spec, {
    headers: {
      "Access-Control-Allow-Origin": "*",
      "Cache-Control": "no-store",
    },
  });
}
