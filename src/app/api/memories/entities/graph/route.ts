import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { getWorkspaceMembership } from "@/lib/workspace";
import { db } from "@/lib/db";

type EdgeRow = { source: string; target: string; weight: bigint };

export async function GET() {
  const session = await auth();
  if (!session?.user?.id) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const membership = await getWorkspaceMembership(session.user.id);
  if (!membership) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const { workspaceId } = membership;

  const entities = await db.entity.findMany({
    where: { workspaceId },
    include: { _count: { select: { memories: true } } },
  });

  const nodes = entities.map(({ _count, ...entity }) => ({
    id: entity.id,
    name: entity.name,
    type: entity.type,
    memoryCount: _count.memories,
  }));

  const edges = await db.$queryRaw<EdgeRow[]>`
    SELECT me1."entityId" as source, me2."entityId" as target, COUNT(*) as weight
    FROM "MemoryEntity" me1
    JOIN "MemoryEntity" me2
      ON me1."memoryId" = me2."memoryId"
     AND me1."entityId" < me2."entityId"
    JOIN "Entity" e ON me1."entityId" = e.id
    WHERE e."workspaceId" = ${workspaceId}
    GROUP BY me1."entityId", me2."entityId"
    HAVING COUNT(*) >= 2
    ORDER BY weight DESC
    LIMIT 300
  `;

  return NextResponse.json({
    nodes,
    edges: edges.map((e) => ({ source: e.source, target: e.target, weight: Number(e.weight) })),
  });
}
