import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { db } from "@/lib/db";
import { sendInviteEmail } from "@/lib/email";
import { getWorkspaceMembership } from "@/lib/workspace";

export async function GET() {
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

  const memberships = await db.workspaceMembership.findMany({
    where: { workspaceId },
    include: { user: { select: { id: true, name: true, email: true } } },
    orderBy: { createdAt: "asc" },
  });

  return NextResponse.json(
    memberships.map((m) => ({
      id: m.id,
      userId: m.userId,
      name: m.user.name,
      email: m.user.email,
      role: m.role,
      status: m.status,
      joinedAt: m.joinedAt,
    }))
  );
}

export async function POST(request: Request) {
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

  const ws = await db.workspace.findUnique({
    where: { id: workspaceId },
    select: { plan: true },
  });
  if (ws?.plan === "FREE") {
    return NextResponse.json(
      { error: "PLAN_LIMIT_REACHED", message: "Upgrade to Team to invite members" },
      { status: 403 }
    );
  }

  const body = await request.json().catch(() => null);
  const email = typeof body?.email === "string" ? body.email.trim().toLowerCase() : "";
  if (!email) return NextResponse.json({ error: "email required" }, { status: 400 });

  const alreadyMember = await db.workspaceMembership.findFirst({
    where: { workspaceId, user: { email } },
  });
  if (alreadyMember) {
    return NextResponse.json({ error: "user is already a member" }, { status: 409 });
  }

  const expiresAt = new Date(Date.now() + 2 * 24 * 60 * 60 * 1000);

  const invite = await db.workspaceInvite.upsert({
    where: { email_workspaceId: { email, workspaceId } },
    create: { email, workspaceId, invitedById: session.user.id, expiresAt },
    update: { invitedById: session.user.id, expiresAt, acceptedAt: null },
  });

  const appUrl = process.env.APP_URL;
  const inviteUrl = `${appUrl}/onboarding?token=${invite.token}`;

  const [inviter, workspace] = await Promise.all([
    db.user.findUnique({ where: { id: session.user.id }, select: { name: true } }),
    db.workspace.findUnique({ where: { id: workspaceId }, select: { name: true } }),
  ]);

  sendInviteEmail({
    to: email,
    inviterName: inviter?.name ?? "A teammate",
    workspaceName: workspace?.name ?? "their workspace",
    inviteUrl,
  }).catch((err) => console.error("[invite email]", err));

  return NextResponse.json({ token: invite.token, inviteUrl, expiresAt: invite.expiresAt.toISOString() });
}
