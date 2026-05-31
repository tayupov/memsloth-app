import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { db } from "@/lib/db";
import { getWorkspaceMembership } from "@/lib/workspace";

export interface SlackChannel {
  id: string;
  name: string;
}

export async function PATCH(request: Request) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }

  const membership = await getWorkspaceMembership(session.user.id);
  if (!membership || (membership.role !== "ADMIN" && membership.role !== "OWNER")) {
    return NextResponse.json({ error: "forbidden" }, { status: 403 });
  }
  const { workspaceId } = membership;

  const body = await request.json().catch(() => null);
  if (!body || !Array.isArray(body.channels)) {
    return NextResponse.json({ error: "invalid body" }, { status: 400 });
  }

  const integration = await db.integration.findUnique({
    where: { workspaceId_type: { workspaceId, type: "SLACK" } },
  });
  if (!integration) {
    return NextResponse.json({ error: "not connected" }, { status: 404 });
  }

  const existingChannels =
    ((integration.config as { channels?: SlackChannel[] }).channels ?? []);
  const newChannels = (body.channels as SlackChannel[]).map((c) => ({ id: c.id, name: c.name }));
  const channelAdded = newChannels.some((c) => !existingChannels.some((e) => e.id === c.id));

  await db.integration.update({
    where: { id: integration.id },
    data: { config: { ...(integration.config as object), channels: newChannels } },
  });

  return NextResponse.json({ ok: true, channelAdded });
}
