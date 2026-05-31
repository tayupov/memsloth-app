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
  const expectedState = cookieStore.get("slack_oauth_state")?.value;
  cookieStore.delete("slack_oauth_state");

  const { searchParams } = request.nextUrl;
  const code = searchParams.get("code");
  const state = searchParams.get("state");

  if (searchParams.get("error") || !code) {
    return redirect("/integrations?error=denied");
  }
  if (!expectedState || state !== expectedState) {
    return redirect("/integrations?error=state");
  }

  const tokenRes = await fetch("https://slack.com/api/oauth.v2.access", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      code,
      client_id: process.env.SLACK_CLIENT_ID!,
      client_secret: process.env.SLACK_CLIENT_SECRET!,
      redirect_uri: `${APP_URL}/api/integrations/slack/callback`,
    }),
  });

  if (!tokenRes.ok) {
    return redirect("/integrations?error=token");
  }

  const tokenData = await tokenRes.json();
  if (!tokenData.ok) {
    return redirect("/integrations?error=token");
  }

  const { access_token, team } = tokenData as {
    access_token?: string;
    team?: { id: string; name: string };
  };

  if (!access_token || !team?.id) {
    return redirect("/integrations?error=token");
  }

  await db.integration.upsert({
    where: { workspaceId_type: { workspaceId, type: "SLACK" } },
    create: {
      workspaceId,
      type: "SLACK",
      config: { accessToken: access_token, teamId: team.id, teamName: team.name },
    },
    update: {
      config: { accessToken: access_token, teamId: team.id, teamName: team.name },
    },
  });

  after(() =>
    fetch(`${APP_URL}/api/integrations/slack/sync`, { method: "POST" }).catch(() => {})
  );

  return redirect("/integrations?slack=setup");
}
