import { NextResponse } from "next/server";
import { verifyAuthCode, verifyPkceS256 } from "@/lib/oauth";
import { generateMcpToken } from "@/lib/mcp-auth";
import { createAdminClient } from "@/lib/supabase/admin";

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization",
};

export async function OPTIONS() {
  return new Response(null, { status: 204, headers: CORS });
}

export async function POST(request: Request) {
  const contentType = request.headers.get("content-type") || "";
  let params: Record<string, string> = {};

  if (contentType.includes("application/x-www-form-urlencoded")) {
    const text = await request.text();
    const sp = new URLSearchParams(text);
    sp.forEach((v, k) => {
      params[k] = v;
    });
  } else {
    params = (await request.json().catch(() => ({}))) as Record<string, string>;
  }

  const { grant_type, code, redirect_uri, code_verifier } = params;

  if (grant_type !== "authorization_code") {
    return NextResponse.json(
      { error: "unsupported_grant_type" },
      { status: 400, headers: CORS }
    );
  }

  if (!code) {
    return NextResponse.json(
      { error: "invalid_request", error_description: "Missing code" },
      { status: 400, headers: CORS }
    );
  }

  const payload = verifyAuthCode(code);
  if (!payload) {
    return NextResponse.json(
      { error: "invalid_grant", error_description: "Invalid or expired code" },
      { status: 400, headers: CORS }
    );
  }

  if (redirect_uri && redirect_uri !== payload.redirectUri) {
    return NextResponse.json(
      { error: "invalid_grant", error_description: "redirect_uri mismatch" },
      { status: 400, headers: CORS }
    );
  }

  if (
    payload.codeChallenge &&
    !verifyPkceS256(code_verifier || "", payload.codeChallenge)
  ) {
    return NextResponse.json(
      { error: "invalid_grant", error_description: "PKCE verification failed" },
      { status: 400, headers: CORS }
    );
  }

  const { rawToken, tokenHash, tokenPrefix } = generateMcpToken();
  const admin = createAdminClient();
  const { error } = await admin.from("mcp_tokens").insert({
    user_id: payload.userId,
    name: `OAuth MCP (${payload.clientId.slice(0, 18)})`,
    token_hash: tokenHash,
    token_prefix: tokenPrefix,
  });

  if (error) {
    return NextResponse.json(
      { error: "server_error", error_description: error.message },
      { status: 500, headers: CORS }
    );
  }

  return NextResponse.json(
    {
      access_token: rawToken,
      token_type: "Bearer",
      expires_in: 2592000,
      scope: "gtd:read gtd:write",
    },
    { status: 200, headers: CORS }
  );
}
