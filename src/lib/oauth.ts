import { createHash, createHmac, timingSafeEqual } from "crypto";

export interface AuthCodePayload {
  userId: string;
  clientId: string;
  redirectUri: string;
  codeChallenge: string;
  exp: number;
}

function getSigningSecret(): string {
  const secret = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!secret) {
    throw new Error("Missing SUPABASE_SERVICE_ROLE_KEY for OAuth signing");
  }
  return secret;
}

function toBase64Url(input: Buffer | string): string {
  return Buffer.from(input)
    .toString("base64")
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/g, "");
}

function fromBase64Url(input: string): Buffer {
  const pad = input.length % 4 === 0 ? "" : "=".repeat(4 - (input.length % 4));
  return Buffer.from(input.replace(/-/g, "+").replace(/_/g, "/") + pad, "base64");
}

export function signAuthCode(payload: Omit<AuthCodePayload, "exp">): string {
  const fullPayload: AuthCodePayload = {
    ...payload,
    exp: Date.now() + 5 * 60 * 1000, // 5 minutes
  };
  const data = toBase64Url(JSON.stringify(fullPayload));
  const sig = toBase64Url(
    createHmac("sha256", getSigningSecret()).update(data).digest()
  );
  return `${data}.${sig}`;
}

export function verifyAuthCode(code: string): AuthCodePayload | null {
  const parts = code.split(".");
  if (parts.length !== 2) return null;
  const [data, sig] = parts;
  if (!data || !sig) return null;

  const expectedSig = toBase64Url(
    createHmac("sha256", getSigningSecret()).update(data).digest()
  );

  const sigBuf = Buffer.from(sig);
  const expectedBuf = Buffer.from(expectedSig);
  if (
    sigBuf.length !== expectedBuf.length ||
    !timingSafeEqual(sigBuf, expectedBuf)
  ) {
    return null;
  }

  try {
    const parsed = JSON.parse(fromBase64Url(data).toString("utf8")) as AuthCodePayload;
    if (!parsed.exp || parsed.exp < Date.now()) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function verifyPkceS256(
  codeVerifier: string,
  codeChallenge: string
): boolean {
  if (!codeVerifier || !codeChallenge) return false;
  const computed = toBase64Url(
    createHash("sha256").update(codeVerifier).digest()
  );
  return computed === codeChallenge;
}

export function getRequestOrigin(request: Request): string {
  const forwardedHost = request.headers.get("x-forwarded-host");
  const forwardedProto = request.headers.get("x-forwarded-proto") || "https";
  if (forwardedHost) {
    return `${forwardedProto}://${forwardedHost}`;
  }
  return new URL(request.url).origin;
}
