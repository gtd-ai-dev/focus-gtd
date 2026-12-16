import { NextResponse } from "next/server";
import { authenticateMcpRequest } from "@/lib/mcp-auth";
import { createAdminClient } from "@/lib/supabase/admin";
import { getUserStructure } from "@/lib/gtd-service";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const userId = await authenticateMcpRequest(
    request.headers.get("authorization")
  );
  if (!userId) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const structure = await getUserStructure(createAdminClient(), userId);
  return NextResponse.json(structure);
}
