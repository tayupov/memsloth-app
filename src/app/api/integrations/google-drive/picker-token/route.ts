import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { db } from "@/lib/db";
import { refreshGoogleDriveToken } from "@/lib/google-drive";
import { getWorkspaceMembership } from "@/lib/workspace";

interface DriveConfig {
  accessToken: string;
  refreshToken: string;
  expiresAt: string;
}

const FIVE_MINUTES_MS = 5 * 60 * 1000;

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
    where: { workspaceId_type: { workspaceId, type: "GOOGLE_DRIVE" } },
  });
  if (!integration) {
    return NextResponse.json({ error: "not connected" }, { status: 404 });
  }

  let config = integration.config as unknown as DriveConfig;

  if (new Date(config.expiresAt) <= new Date(Date.now() + FIVE_MINUTES_MS)) {
    const refreshed = await refreshGoogleDriveToken(config.refreshToken);
    config = { ...config, ...refreshed };
    await db.integration.update({
      where: { id: integration.id },
      data: { config: config as object },
    });
  }

  return NextResponse.json({ accessToken: config.accessToken });
}
