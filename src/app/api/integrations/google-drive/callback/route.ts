import { NextRequest, NextResponse } from "next/server";
import { after } from "next/server";
import { cookies } from "next/headers";
import { auth } from "@/lib/auth";
import { db } from "@/lib/db";
import { getWorkspaceMembership } from "@/lib/workspace";

const APP_URL = process.env.APP_URL;

function redirect(path: string) {
  return NextResponse.redirect(`${APP_URL}${path}`);
}

export async function GET(request: NextRequest) {
  const session = await auth();
  if (!session?.user?.id) {
    return redirect("/integrations?error=auth");
  }

  const membership = await getWorkspaceMembership(session.user.id);
  if (!membership || (membership.role !== "ADMIN" && membership.role !== "OWNER")) {
    return redirect("/integrations?error=forbidden");
  }
  const { workspaceId } = membership;

  const cookieStore = await cookies();
  const expectedState = cookieStore.get("gdrive_oauth_state")?.value;
  cookieStore.delete("gdrive_oauth_state");

  const { searchParams } = request.nextUrl;
  const code = searchParams.get("code");
  const state = searchParams.get("state");

  if (searchParams.get("error") || !code) {
    return redirect("/integrations?error=denied");
  }
  if (!expectedState || state !== expectedState) {
    return redirect("/integrations?error=state");
  }

  const tokenRes = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      code,
      client_id: process.env.GOOGLE_CLIENT_ID!,
      client_secret: process.env.GOOGLE_CLIENT_SECRET!,
      redirect_uri: `${APP_URL}/api/integrations/google-drive/callback`,
      grant_type: "authorization_code",
    }),
  });

  if (!tokenRes.ok) {
    return redirect("/integrations?error=token");
  }

  const tokenData = await tokenRes.json();
  const { access_token, refresh_token, expires_in } = tokenData as {
    access_token?: string;
    refresh_token?: string;
    expires_in?: number;
  };

  if (!access_token || !refresh_token) {
    return redirect("/integrations?error=token");
  }

  const expiresAt = new Date(Date.now() + (expires_in ?? 3600) * 1000).toISOString();

  await db.integration.upsert({
    where: { workspaceId_type: { workspaceId, type: "GOOGLE_DRIVE" } },
    create: {
      workspaceId,
      type: "GOOGLE_DRIVE",
      config: { accessToken: access_token, refreshToken: refresh_token, expiresAt },
    },
    update: {
      config: { accessToken: access_token, refreshToken: refresh_token, expiresAt },
    },
  });

  after(() =>
    fetch(`${APP_URL}/api/integrations/google-drive/sync`, { method: "POST" }).catch(() => {})
  );

  return redirect("/integrations");
}
