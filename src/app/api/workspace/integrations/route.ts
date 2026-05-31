import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { db } from "@/lib/db";
import { getWorkspaceMembership } from "@/lib/workspace";

// DELETE body: { type: "MCP_CLAUDE", userId?: string }
// If userId provided: revoke only that member's tokens.
// Otherwise: revoke all workspace member tokens.
export async function DELETE(request: Request) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }

  const membership = await getWorkspaceMembership(session.user.id);
  if (!membership) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const { workspaceId, role } = membership;

  if (role !== "ADMIN" && role !== "OWNER") {
    return NextResponse.json({ error: "forbidden" }, { status: 403 });
  }

  const body = await request.json().catch(() => null);
  if (body?.type !== "MCP_CLAUDE") {
    return NextResponse.json({ error: "invalid integration type" }, { status: 400 });
  }

  const targetUserId: string | undefined = body?.userId;

  if (targetUserId) {
    // Verify the target user is actually a member of this workspace
    const membership = await db.workspaceMembership.findUnique({
      where: { userId_workspaceId: { userId: targetUserId, workspaceId } },
      select: { id: true },
    });
    if (!membership) {
      return NextResponse.json({ error: "user not in workspace" }, { status: 404 });
    }
    await db.oAuthToken.deleteMany({ where: { userId: targetUserId } });
  } else {
    const memberUserIds = await db.workspaceMembership.findMany({
      where: { workspaceId, status: "ACTIVE" },
      select: { userId: true },
    });
    await db.oAuthToken.deleteMany({
      where: { userId: { in: memberUserIds.map((m) => m.userId) } },
    });
  }

  return NextResponse.json({ ok: true });
}
