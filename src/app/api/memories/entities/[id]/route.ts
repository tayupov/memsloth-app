import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { getWorkspaceMembership } from "@/lib/workspace";
import { db } from "@/lib/db";

export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }
  const membership = await getWorkspaceMembership(session.user.id);
  if (!membership) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }
  const { workspaceId } = membership;
  const { id } = await params;

  const entity = await db.entity.findUnique({ where: { id } });
  if (!entity || entity.workspaceId !== workspaceId) {
    return NextResponse.json({ error: "not found" }, { status: 404 });
  }

  const { searchParams } = new URL(request.url);
  const page = Math.max(1, parseInt(searchParams.get("page") ?? "1", 10));
  const limit = Math.min(100, Math.max(1, parseInt(searchParams.get("limit") ?? "20", 10)));
  const skip = (page - 1) * limit;

  const [memories, total] = await Promise.all([
    db.memory.findMany({
      where: { entities: { some: { entityId: id } } },
      select: { id: true, content: true, tags: true, createdAt: true, updatedAt: true },
      orderBy: { createdAt: "desc" },
      skip,
      take: limit,
    }),
    db.memoryEntity.count({ where: { entityId: id } }),
  ]);

  return NextResponse.json({ entity, memories, total });
}
