import { NextResponse } from "next/server";
import { authenticateMcpRequest } from "@/lib/mcp-auth";
import { createAdminClient } from "@/lib/supabase/admin";
import { clarifyAndOrganizeItem } from "@/lib/gtd-service";

export const dynamic = "force-dynamic";

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const userId = await authenticateMcpRequest(
    request.headers.get("authorization")
  );
  if (!userId) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await context.params;
  const body = await request.json().catch(() => ({}));

  try {
    const updated = await clarifyAndOrganizeItem(createAdminClient(), userId, {
      itemId: id,
      targetListSlugOrId: body.targetListSlugOrId,
      title: body.title,
      nextAction: body.nextAction,
      contextNameOrId: body.contextNameOrId,
      isProject: body.isProject,
      isImportant: body.isImportant,
      isMyDay: body.isMyDay,
      steps: body.steps,
      recurrence: body.recurrence,
      waitingFor: body.waitingFor,
      dueDate: body.dueDate,
      notes: body.notes,
      status: body.status,
    });
    return NextResponse.json(updated);
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Erro ao atualizar item" },
      { status: 400 }
    );
  }
}
