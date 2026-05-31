import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { db } from "@/lib/db";

export async function POST(req: NextRequest) {
  const session = await auth();
  if (!session?.user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const userId = (session.user as { id?: string }).id;
  if (!userId) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const formData = await req.formData();
  const action = formData.get("action") as string;
  const client_id = formData.get("client_id") as string;
  const redirect_uri = formData.get("redirect_uri") as string;
  const code_challenge = formData.get("code_challenge") as string;
  const state = (formData.get("state") as string) ?? "";

  if (!client_id || !redirect_uri || !code_challenge) {
    return NextResponse.json({ error: "invalid_request" }, { status: 400 });
  }

  const client = await db.oAuthClient.findUnique({ where: { clientId: client_id } });
  if (!client || !client.redirectUris.includes(redirect_uri)) {
    return NextResponse.json({ error: "invalid_client" }, { status: 400 });
  }

  const redirectUrl = new URL(redirect_uri);

  if (action === "deny") {
    redirectUrl.searchParams.set("error", "access_denied");
    if (state) redirectUrl.searchParams.set("state", state);
    return NextResponse.redirect(redirectUrl.toString(), { status: 303 });
  }

  const expiresAt = new Date(Date.now() + 10 * 60 * 1000);

  const oauthCode = await db.oAuthCode.create({
    data: {
      clientId: client_id,
      userId,
      redirectUri: redirect_uri,
      codeChallenge: code_challenge,
      expiresAt,
    },
  });

  redirectUrl.searchParams.set("code", oauthCode.code);
  if (state) redirectUrl.searchParams.set("state", state);

  return NextResponse.redirect(redirectUrl.toString(), { status: 303 });
}
