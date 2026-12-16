import { NextResponse } from "next/server";
import { getRequestOrigin } from "@/lib/oauth";

export async function GET(request: Request) {
  const origin = getRequestOrigin(request);
  return NextResponse.json(
    {
      resource: `${origin}/api/mcp`,
      authorization_servers: [origin],
      bearer_methods_supported: ["header"],
      scopes_supported: ["gtd:read", "gtd:write"],
    },
    {
      headers: {
        "Access-Control-Allow-Origin": "*",
        "Cache-Control": "no-store",
      },
    }
  );
}
