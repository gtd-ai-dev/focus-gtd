import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { WebStandardStreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/webStandardStreamableHttp.js";
import { z } from "zod";
import { authenticateMcpRequest } from "@/lib/mcp-auth";
import { createAdminClient } from "@/lib/supabase/admin";
import {
  captureItem,
  clarifyAndOrganizeItem,
  getUserStructure,
  getWeeklyReviewSummary,
  listItems,
} from "@/lib/gtd-service";
import { diagnoseGtdItem } from "@/lib/gtd-diagnostic";
import { getRequestOrigin } from "@/lib/oauth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const CORS_HEADERS: Record<string, string> = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, DELETE, OPTIONS",
  "Access-Control-Allow-Headers":
    "Content-Type, Authorization, mcp-session-id, mcp-protocol-version",
};

function withCors(res: Response): Response {
  const headers = new Headers(res.headers);
  for (const [k, v] of Object.entries(CORS_HEADERS)) {
    headers.set(k, v);
  }
  return new Response(res.body, {
    status: res.status,
    statusText: res.statusText,
    headers,
  });
}

function buildMcpServerForUser(userId: string) {
  const admin = createAdminClient();
  const server = new McpServer({
    name: "focusgtd-mcp",
    version: "0.1.0",
  });

  server.tool(
    "obter_estrutura_gtd",
    "Retorna as listas GTD customizadas do usuário, seus sub-listas (contextos) e suas regras pessoais de fluxo GTD.",
    {},
    async () => {
      const structure = await getUserStructure(admin, userId);
      return {
        content: [{ type: "text", text: JSON.stringify(structure, null, 2) }],
      };
    }
  );

  server.tool(
    "capturar_item",
    "Captura uma nova tarefa, ideia ou pendência no sistema GTD do usuário (por padrão vai para a Inbox).",
    {
      title: z.string().min(1).describe("Título curto da demanda ou ideia capturada"),
      notes: z.string().optional().describe("Detalhes adicionais ou contexto"),
      listSlugOrId: z
        .string()
        .optional()
        .describe("Slug ou nome da lista de destino (opcional; padrão é Inbox)"),
      contextNameOrId: z
        .string()
        .optional()
        .describe("Nome da sub-lista de Próximas Ações (ex: Casa, Rua). Só use se o usuário disser onde a ação será feita; caso contrário deixe vazio e o item fica na Inbox"),
      dueDate: z
        .string()
        .optional()
        .describe("Prazo no formato YYYY-MM-DD (opcional)"),
      isImportant: z
        .boolean()
        .optional()
        .describe("Marcar como Importante (estrela)"),
      isMyDay: z
        .boolean()
        .optional()
        .describe("Adicionar ao Meu Dia (foco de hoje)"),
    },
    async (args) => {
      const created = await captureItem(admin, userId, {
        ...args,
        source: "mcp",
      });
      return {
        content: [{ type: "text", text: JSON.stringify(created, null, 2) }],
      };
    }
  );

  server.tool(
    "listar_itens",
    "Lista tarefas/itens do usuário filtrando opcionalmente por lista GTD, @contexto ou status.",
    {
      listSlugOrId: z
        .string()
        .optional()
        .describe("Slug ou nome da lista (ex: inbox, next-actions, projects)"),
      contextNameOrId: z.string().optional().describe("Nome da sub-lista de Próximas Ações (ex: Casa)"),
      status: z
        .enum(["pending", "in_progress", "paused", "done", "canceled"])
        .optional()
        .describe("Status do item"),
    },
    async (args) => {
      const items = await listItems(admin, userId, args);
      return {
        content: [{ type: "text", text: JSON.stringify(items, null, 2) }],
      };
    }
  );

  server.tool(
    "esclarecer_e_organizar",
    "Esclarece e organiza um item existente: define Próxima Ação física/visível, move de lista, move para uma sub-lista (contexto), marca como Projeto ou Aguardando Resposta.",
    {
      itemId: z.string().uuid().describe("ID do item a ser atualizado"),
      targetListSlugOrId: z
        .string()
        .optional()
        .describe("Slug ou nome da lista de destino (ex: next-actions, projects, waiting-for, someday, archive)"),
      title: z.string().optional().describe("Novo título (opcional)"),
      nextAction: z
        .string()
        .optional()
        .describe("Próxima ação física e visível começando com verbo"),
      contextNameOrId: z
        .string()
        .nullable()
        .optional()
        .describe("Nome da sub-lista de Próximas Ações (ex: Telefone) ou null para voltar à lista Próximas Ações sem sub-lista"),
      isProject: z
        .boolean()
        .optional()
        .describe("True se exigir 2 ou mais ações"),
      isImportant: z
        .boolean()
        .optional()
        .describe("Marcar/desmarcar como Importante"),
      isMyDay: z
        .boolean()
        .optional()
        .describe("Adicionar/remover de Meu Dia"),
      steps: z
        .array(
          z.object({
            id: z.string(),
            title: z.string(),
            done: z.boolean(),
          })
        )
        .optional()
        .describe("Subtarefas/etapas do item"),
      recurrence: z
        .string()
        .nullable()
        .optional()
        .describe("Recorrência: daily, weekly, monthly ou null"),
      waitingFor: z
        .string()
        .nullable()
        .optional()
        .describe("Pessoa ou área de quem se aguarda resposta"),
      dueDate: z
        .string()
        .nullable()
        .optional()
        .describe("Data limite YYYY-MM-DD ou null"),
      notes: z.string().optional().describe("Anotações adicionais"),
      status: z
        .enum(["pending", "in_progress", "paused", "done", "canceled"])
        .optional(),
    },
    async (args) => {
      const updated = await clarifyAndOrganizeItem(admin, userId, args);
      return {
        content: [{ type: "text", text: JSON.stringify(updated, null, 2) }],
      };
    }
  );

  server.tool(
    "revisao_semanal",
    "Retorna o resumo completo da Revisão Semanal GTD + diagnóstico automático (red/yellow/green) dos itens na Inbox.",
    {},
    async () => {
      const summary = await getWeeklyReviewSummary(admin, userId);
      const inboxDiagnostics = summary.inbox_items_to_clarify.map((item) =>
        diagnoseGtdItem(item, summary.workflow_style)
      );
      return {
        content: [
          {
            type: "text",
            text: JSON.stringify({ ...summary, inboxDiagnostics }, null, 2),
          },
        ],
      };
    }
  );

  return server;
}

async function handleMcp(request: Request): Promise<Response> {
  const userId = await authenticateMcpRequest(
    request.headers.get("authorization")
  );
  if (!userId) {
    const origin = getRequestOrigin(request);
    return withCors(
      new Response(
        JSON.stringify({
          error:
            "Unauthorized: autentique via OAuth 2.1 ou forneça Authorization: Bearer <SEU_TOKEN_MCP>.",
        }),
        {
          status: 401,
          headers: {
            "Content-Type": "application/json",
            "WWW-Authenticate": `Bearer resource_metadata="${origin}/.well-known/oauth-protected-resource"`,
          },
        }
      )
    );
  }

  const transport = new WebStandardStreamableHTTPServerTransport({
    sessionIdGenerator: undefined,
  });
  const server = buildMcpServerForUser(userId);
  await server.connect(transport);

  const response = await transport.handleRequest(request);
  return withCors(response);
}

export async function OPTIONS() {
  return new Response(null, { status: 204, headers: CORS_HEADERS });
}

export async function POST(request: Request) {
  return handleMcp(request);
}

export async function GET(request: Request) {
  return handleMcp(request);
}

export async function DELETE(request: Request) {
  return handleMcp(request);
}
