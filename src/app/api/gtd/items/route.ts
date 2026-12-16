import { NextResponse } from "next/server";
import { authenticateMcpRequest } from "@/lib/mcp-auth";
import { createAdminClient } from "@/lib/supabase/admin";
import { listItems } from "@/lib/gtd-service";
import type { ItemStatus } from "@/lib/types";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const userId = await authenticateMcpRequest(
    request.headers.get("authorization")
  );
  if (!userId) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { searchParams } = new URL(request.url);
  const listSlugOrId = searchParams.get("list") || undefined;
  const contextNameOrId = searchParams.get("context") || undefined;
  const statusParam = searchParams.get("status") as ItemStatus | null;

  try {
    const items = await listItems(createAdminClient(), userId, {
      listSlugOrId,
      contextNameOrId,
      status: statusParam ?? undefined,
    });
    return NextResponse.json({ items });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Erro ao listar itens" },
      { status: 400 }
    );
  }
}
