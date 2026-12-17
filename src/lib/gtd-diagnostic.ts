import type { GtdItem, WorkflowStyle } from "./types";

export type DiagnosticLevel = "red" | "yellow" | "green";

export interface DiagnosticResult {
  itemId: string;
  originalTitle: string;
  level: DiagnosticLevel;
  guidance: string;
  suggestedNextAction?: string;
  suggestedType?: "next-actions" | "projects" | "waiting-for" | "someday";
}

const ACTION_VERBS = [
  "ligar", "enviar", "mandar", "escrever", "ler", "revisar", "pagar", "comprar",
  "agendar", "marcar", "buscar", "pesquisar", "criar", "montar", "atualizar",
  "responder", "confirmar", "solicitar", "cobrar", "preparar", "configurar",
  "testar", "baixar", "instalar", "organizar", "separar", "conversar", "alinhar",
  "verificar", "checar", "contratar", "fechar", "fazer", "abrir", "excluir",
  "call", "send", "email", "write", "read", "review", "pay", "buy", "schedule",
  "book", "check", "create", "update", "reply", "ask", "prepare", "test",
];

const PROJECT_HINTS = [
  "desenvolver", "planejar", "integracao", "integração", "viagem", "curso",
  "projeto", "implantar", "migrar", "reforma", "mudança", "evento", "churrasco",
  "fechar pacote", "organizar", "controle financeiro",
];

const WAITING_HINTS = [
  "aguardando", "esperando", "retorno de", "resposta de", "terceiro", "waiting",
];

function normalize(text: string): string {
  return text.trim().toLowerCase();
}

export function diagnoseGtdItem(
  item: GtdItem,
  style: WorkflowStyle = "balanced",
  hasSublist?: boolean
): DiagnosticResult {
  const text = (item.next_action || item.title).trim();
  const lower = normalize(text);
  const firstWord = lower.split(/\s+/)[0]?.replace(/[^a-zà-ú]/gi, "") ?? "";

  const startsWithVerb = ACTION_VERBS.includes(firstWord);
  const isWaiting = WAITING_HINTS.some((h) => lower.includes(h)) || Boolean(item.waiting_for);
  const looksLikeProject = PROJECT_HINTS.some((h) => lower.includes(h)) || item.is_project;
  const wordCount = text.split(/\s+/).length;

  if (isWaiting) {
    return {
      itemId: item.id,
      originalTitle: item.title,
      level: item.waiting_for ? "green" : "yellow",
      guidance: item.waiting_for
        ? `Aguardando "${item.waiting_for}". Mantenha na lista Aguardando Resposta com data de follow-up.`
        : "Parece depender de outra pessoa. Mova para Aguardando Resposta e registre quem/quando cobrar.",
      suggestedType: "waiting-for",
    };
  }

  if (looksLikeProject) {
    return {
      itemId: item.id,
      originalTitle: item.title,
      level: "red",
      guidance:
        "Parece um Projeto (exige 2+ ações). Mova para Projetos e defina uma Próxima Ação física e pequena para destravar.",
      suggestedNextAction: `Listar o próximo passo físico para: ${text}`,
      suggestedType: "projects",
    };
  }

  if (!startsWithVerb) {
    return {
      itemId: item.id,
      originalTitle: item.title,
      level: "red",
      guidance:
        "Não começa com verbo de ação física e visível. Reescreva começando pelo verbo exato do próximo passo (ou mova para Algum Dia/Talvez se for só uma intenção).",
      suggestedNextAction: `Definir verbo de ação para "${text}" (ex.: Pesquisar / Ligar / Enviar...)`,
      suggestedType: "next-actions",
    };
  }

  if (wordCount <= 2 && style !== "simple") {
    return {
      itemId: item.id,
      originalTitle: item.title,
      level: "yellow",
      guidance:
        "Começa com verbo, mas está muito genérico. Especifique o objeto/resultado para executar sem pensar de novo.",
      suggestedNextAction: `${text} (especificar o quê/com quem)`,
      suggestedType: "next-actions",
    };
  }

  if (style === "strict" && hasSublist === false) {
    return {
      itemId: item.id,
      originalTitle: item.title,
      level: "yellow",
      guidance:
        "Ação clara, mas no modo estrito falta organizar em uma sub-lista de Próximas Ações (ex.: Casa, Rua, Computador).",
      suggestedType: "next-actions",
    };
  }

  return {
    itemId: item.id,
    originalTitle: item.title,
    level: "green",
    guidance: "Próxima Ação clara, física e pronta para execução.",
    suggestedType: "next-actions",
  };
}
