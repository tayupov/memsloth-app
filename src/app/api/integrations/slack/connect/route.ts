import { NextResponse } from "next/server";
import { randomBytes } from "crypto";
import { cookies } from "next/headers";
import { auth } from "@/lib/auth";
import { getWorkspaceMembership } from "@/lib/workspace";

const APP_URL = process.env.APP_URL;

export async function GET() {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }

  const membership = await getWorkspaceMembership(session.user.id);
  if (!membership || (membership.role !== "ADMIN" && membership.role !== "OWNER")) {
    return NextResponse.json({ error: "forbidden" }, { status: 403 });
  }
  const { workspaceId } = membership;

  const state = randomBytes(16).toString("hex");
  const cookieStore = await cookies();
  cookieStore.set("slack_oauth_state", state, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    maxAge: 600,
    sameSite: "lax",
    path: "/",
  });

  const params = new URLSearchParams({
    client_id: process.env.SLACK_CLIENT_ID!,
    scope: "channels:history,channels:join,channels:read,groups:history,groups:read,users:read",
    redirect_uri: `${APP_URL}/api/integrations/slack/callback`,
    state,
  });

  return NextResponse.redirect(
    `https://slack.com/oauth/v2/authorize?${params}`
  );
}
