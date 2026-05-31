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
  const expectedState = cookieStore.get("notion_oauth_state")?.value;
  cookieStore.delete("notion_oauth_state");

  const { searchParams } = request.nextUrl;
  const code = searchParams.get("code");
  const state = searchParams.get("state");

  if (searchParams.get("error") || !code) {
    return redirect("/integrations?error=denied");
  }
  if (!expectedState || state !== expectedState) {
    return redirect("/integrations?error=state");
  }

  const credentials = Buffer.from(
    `${process.env.NOTION_CLIENT_ID}:${process.env.NOTION_CLIENT_SECRET}`
  ).toString("base64");

  const tokenRes = await fetch("https://api.notion.com/v1/oauth/token", {
    method: "POST",
    headers: {
      Authorization: `Basic ${credentials}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      grant_type: "authorization_code",
      code,
      redirect_uri: `${APP_URL}/api/integrations/notion/callback`,
    }),
  });

  if (!tokenRes.ok) {
    return redirect("/integrations?error=token");
  }

  const tokenData = await tokenRes.json();

  const {
    access_token,
    bot_id,
    workspace_id,
    workspace_name,
    workspace_icon,
  } = tokenData as {
    access_token?: string;
    bot_id?: string;
    workspace_id?: string;
    workspace_name?: string;
    workspace_icon?: string;
  };

  if (!access_token || !workspace_id) {
    return redirect("/integrations?error=token");
  }

  await db.integration.upsert({
    where: { workspaceId_type: { workspaceId, type: "NOTION" } },
    create: {
      workspaceId,
      type: "NOTION",
      config: {
        accessToken: access_token,
        botId: bot_id ?? "",
        notionWorkspaceId: workspace_id,
        notionWorkspaceName: workspace_name ?? "",
        notionWorkspaceIcon: workspace_icon ?? null,
        lastSyncAt: null,
      },
    },
    update: {
      config: {
        accessToken: access_token,
        botId: bot_id ?? "",
        notionWorkspaceId: workspace_id,
        notionWorkspaceName: workspace_name ?? "",
        notionWorkspaceIcon: workspace_icon ?? null,
        lastSyncAt: null,
      },
    },
  });

  after(() =>
    fetch(`${APP_URL}/api/integrations/notion/sync`, { method: "POST" }).catch(() => {})
  );

  return redirect("/integrations");
}
