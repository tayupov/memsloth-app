import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { db } from "@/lib/db";
import { getWorkspaceMembership } from "@/lib/workspace";

type Params = { params: Promise<{ id: string }> };

// PATCH /api/workspace/members/[id] — change role (MEMBER ↔ ADMIN)
export async function PATCH(request: Request, { params }: Params) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }

  const callerMembership = await getWorkspaceMembership(session.user.id);
  if (!callerMembership) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const { workspaceId, role: callerRole } = callerMembership;

  if (callerRole !== "ADMIN" && callerRole !== "OWNER") {
    return NextResponse.json({ error: "forbidden" }, { status: 403 });
  }

  const { id } = await params;
  const target = await db.workspaceMembership.findUnique({
    where: { id },
    select: { id: true, role: true, workspaceId: true },
  });

  if (!target || target.workspaceId !== workspaceId) {
    return NextResponse.json({ error: "not found" }, { status: 404 });
  }
  if (target.role === "OWNER") {
    return NextResponse.json({ error: "cannot change owner role" }, { status: 403 });
  }

  const body = await request.json().catch(() => null);
  const newRole = body?.role;
  if (newRole !== "ADMIN" && newRole !== "MEMBER") {
    return NextResponse.json({ error: "role must be ADMIN or MEMBER" }, { status: 400 });
  }

  const updated = await db.workspaceMembership.update({
    where: { id },
    data: { role: newRole },
    select: { id: true, role: true, status: true },
  });

  return NextResponse.json(updated);
}

// DELETE /api/workspace/members/[id] — suspend, activate, or remove (never OWNER)
// Body: { action: "suspend" | "activate" | "remove" }
export async function DELETE(request: Request, { params }: Params) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }

  const callerMembership = await getWorkspaceMembership(session.user.id);
  if (!callerMembership) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const { workspaceId, role: callerRole } = callerMembership;

  if (callerRole !== "ADMIN" && callerRole !== "OWNER") {
    return NextResponse.json({ error: "forbidden" }, { status: 403 });
  }

  const { id } = await params;
  const target = await db.workspaceMembership.findUnique({
    where: { id },
    select: { id: true, role: true, workspaceId: true },
  });

  if (!target || target.workspaceId !== workspaceId) {
    return NextResponse.json({ error: "not found" }, { status: 404 });
  }
  if (target.role === "OWNER") {
    return NextResponse.json({ error: "cannot modify owner" }, { status: 403 });
  }

  const body = await request.json().catch(() => null);
  const action = body?.action;

  if (action === "remove") {
    await db.workspaceMembership.delete({ where: { id } });
    return NextResponse.json({ removed: true });
  }

  if (action === "suspend") {
    const updated = await db.workspaceMembership.update({
      where: { id },
      data: { status: "SUSPENDED" },
      select: { id: true, role: true, status: true },
    });
    return NextResponse.json(updated);
  }

  if (action === "activate") {
    const updated = await db.workspaceMembership.update({
      where: { id },
      data: { status: "ACTIVE" },
      select: { id: true, role: true, status: true },
    });
    return NextResponse.json(updated);
  }

  return NextResponse.json({ error: "action must be suspend, activate, or remove" }, { status: 400 });
}
