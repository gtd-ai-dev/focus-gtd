import { NextResponse } from "next/server";
import { authenticateMcpRequest } from "@/lib/mcp-auth";
import { createAdminClient } from "@/lib/supabase/admin";
import { captureItem } from "@/lib/gtd-service";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const userId = await authenticateMcpRequest(
    request.headers.get("authorization")
  );
  if (!userId) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await request.json().catch(() => null);
  if (!body || typeof body.title !== "string" || !body.title.trim()) {
    return NextResponse.json(
      { error: "Campo 'title' é obrigatório." },
      { status: 400 }
    );
  }

  try {
    const item = await captureItem(createAdminClient(), userId, {
      title: body.title,
      notes: typeof body.notes === "string" ? body.notes : undefined,
      listSlugOrId:
        typeof body.listSlugOrId === "string" ? body.listSlugOrId : undefined,
      contextNameOrId:
        typeof body.contextNameOrId === "string"
          ? body.contextNameOrId
          : undefined,
      dueDate: typeof body.dueDate === "string" ? body.dueDate : undefined,
      isImportant: typeof body.isImportant === "boolean" ? body.isImportant : undefined,
      isMyDay: typeof body.isMyDay === "boolean" ? body.isMyDay : undefined,
      source: typeof body.source === "string" ? body.source : "mcp",
    });
    return NextResponse.json(item, { status: 201 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Erro ao capturar item" },
      { status: 400 }
    );
  }
}
