import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";

const THIRTY_DAYS_MS = 30 * 24 * 60 * 60 * 1000;
const ONE_HOUR_MS = 60 * 60 * 1000;

function invalidGrant() {
  return NextResponse.json({ error: "invalid_grant" }, { status: 400 });
}

async function verifyPkce(codeVerifier: string, codeChallenge: string): Promise<boolean> {
  const encoder = new TextEncoder();
  const data = encoder.encode(codeVerifier);
  const digest = await crypto.subtle.digest("SHA-256", data);
  const base64url = Buffer.from(digest)
    .toString("base64")
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "");
  return base64url === codeChallenge;
}

export async function POST(req: NextRequest) {
  let params: URLSearchParams;
  try {
    const text = await req.text();
    params = new URLSearchParams(text);
  } catch {
    return NextResponse.json({ error: "invalid_request" }, { status: 400 });
  }

  const grant_type = params.get("grant_type");

  if (grant_type === "authorization_code") {
    const code = params.get("code");
    const redirect_uri = params.get("redirect_uri");
    const client_id = params.get("client_id");
    const code_verifier = params.get("code_verifier");

    if (!code || !redirect_uri || !client_id || !code_verifier) {
      return invalidGrant();
    }

    const oauthCode = await db.oAuthCode.findUnique({ where: { code } });

    if (!oauthCode) return invalidGrant();
    if (oauthCode.used) return invalidGrant();
    if (oauthCode.expiresAt < new Date()) return invalidGrant();
    if (oauthCode.clientId !== client_id) return invalidGrant();
    if (oauthCode.redirectUri !== redirect_uri) return invalidGrant();

    const pkceValid = await verifyPkce(code_verifier, oauthCode.codeChallenge);
    if (!pkceValid) return invalidGrant();

    await db.oAuthCode.update({ where: { id: oauthCode.id }, data: { used: true } });

    const token = await db.oAuthToken.create({
      data: {
        clientId: client_id,
        userId: oauthCode.userId,
        expiresAt: new Date(Date.now() + ONE_HOUR_MS),
      },
    });

    return NextResponse.json({
      access_token: token.accessToken,
      refresh_token: token.refreshToken,
      token_type: "Bearer",
      expires_in: 3600,
    });
  }

  if (grant_type === "refresh_token") {
    const refresh_token = params.get("refresh_token");
    const client_id = params.get("client_id");

    if (!refresh_token || !client_id) return invalidGrant();

    const oldToken = await db.oAuthToken.findUnique({ where: { refreshToken: refresh_token } });

    if (!oldToken) return invalidGrant();
    if (oldToken.clientId !== client_id) return invalidGrant();
    if (oldToken.createdAt.getTime() + THIRTY_DAYS_MS < Date.now()) return invalidGrant();

    const newToken = await db.oAuthToken.create({
      data: {
        clientId: client_id,
        userId: oldToken.userId,
        expiresAt: new Date(Date.now() + ONE_HOUR_MS),
      },
    });

    await db.oAuthToken.delete({ where: { id: oldToken.id } });

    return NextResponse.json({
      access_token: newToken.accessToken,
      refresh_token: newToken.refreshToken,
      token_type: "Bearer",
      expires_in: 3600,
    });
  }

  return NextResponse.json({ error: "unsupported_grant_type" }, { status: 400 });
}
