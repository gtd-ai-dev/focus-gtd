import { createHash, randomBytes } from "crypto";
import { createAdminClient } from "./supabase/admin";

export function hashToken(rawToken: string): string {
  return createHash("sha256").update(rawToken).digest("hex");
}

export function generateMcpToken(): {
  rawToken: string;
  tokenHash: string;
  tokenPrefix: string;
} {
  const rawToken = `fgtd_${randomBytes(24).toString("hex")}`;
  return {
    rawToken,
    tokenHash: hashToken(rawToken),
    tokenPrefix: rawToken.slice(0, 12),
  };
}

export async function authenticateMcpRequest(
  authHeader: string | null
): Promise<string | null> {
  if (!authHeader) return null;
  const match = authHeader.match(/^Bearer\s+(.+)$/i);
  const rawToken = match?.[1]?.trim();
  if (!rawToken) return null;

  const tokenHash = hashToken(rawToken);
  const admin = createAdminClient();

  const { data, error } = await admin
    .from("mcp_tokens")
    .select("id, user_id")
    .eq("token_hash", tokenHash)
    .maybeSingle();

  if (error || !data) return null;

  await admin
    .from("mcp_tokens")
    .update({ last_used_at: new Date().toISOString() })
    .eq("id", data.id);

  return data.user_id;
}
