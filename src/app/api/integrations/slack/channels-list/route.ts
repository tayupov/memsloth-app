import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { db } from "@/lib/db";
import { getSlackChannels } from "@/lib/slack";
import { getWorkspaceMembership } from "@/lib/workspace";

interface SlackConfig {
  accessToken: string;
}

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

  const integration = await db.integration.findUnique({
    where: { workspaceId_type: { workspaceId, type: "SLACK" } },
  });
  if (!integration) {
    return NextResponse.json({ error: "not connected" }, { status: 404 });
  }

  const config = integration.config as unknown as SlackConfig;
  const channels = await getSlackChannels(config.accessToken);

  return NextResponse.json({ channels });
}
