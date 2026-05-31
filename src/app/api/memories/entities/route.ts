import { NextResponse } from "next/server";
import { EntityType } from "@prisma/client";
import { auth } from "@/lib/auth";
import { getWorkspaceMembership } from "@/lib/workspace";
import { db } from "@/lib/db";

const VALID_TYPES = new Set<string>(Object.values(EntityType));

export async function GET(request: Request) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }
  const membership = await getWorkspaceMembership(session.user.id);
  if (!membership) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }
  const { workspaceId } = membership;

  const { searchParams } = new URL(request.url);
  const typeParam = searchParams.get("type");

  if (typeParam !== null && !VALID_TYPES.has(typeParam)) {
    return NextResponse.json({ error: "invalid type" }, { status: 400 });
  }

  const entities = await db.entity.findMany({
    where: {
      workspaceId,
      ...(typeParam ? { type: typeParam as EntityType } : {}),
    },
    include: { _count: { select: { memories: true } } },
    orderBy: { name: "asc" },
  });

  const grouped: Record<string, unknown[]> = {};
  for (const { _count, ...entity } of entities) {
    const key = entity.type;
    if (!grouped[key]) grouped[key] = [];
    grouped[key].push({ ...entity, memoryCount: _count.memories });
  }

  return NextResponse.json(grouped);
}
