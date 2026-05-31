import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { getWorkspaceMembership } from "@/lib/workspace";
import { db } from "@/lib/db";

type EntityRow = {
  clusterId: string;
  entityId: string;
  name: string;
  type: string;
  cnt: bigint;
};

export async function GET() {
  const session = await auth();
  if (!session?.user?.id) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const membership = await getWorkspaceMembership(session.user.id);
  if (!membership) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const { workspaceId } = membership;

  const clusters = await db.memoryCluster.findMany({
    where: { workspaceId },
    include: { _count: { select: { memories: true } } },
    orderBy: { memories: { _count: "desc" } },
  });

  const entitiesRaw = await db.$queryRaw<EntityRow[]>`
    SELECT m."clusterId", e.id as "entityId", e.name, e.type, COUNT(*) as cnt
    FROM "Memory" m
    JOIN "MemoryEntity" me ON m.id = me."memoryId"
    JOIN "Entity" e ON me."entityId" = e.id
    WHERE m."workspaceId" = ${workspaceId}
      AND m."clusterId" IS NOT NULL
    GROUP BY m."clusterId", e.id, e.name, e.type
    ORDER BY m."clusterId", cnt DESC
  `;

  const topByCluster: Record<string, Array<{ id: string; name: string; type: string }>> = {};
  for (const row of entitiesRaw) {
    if (!topByCluster[row.clusterId]) topByCluster[row.clusterId] = [];
    if (topByCluster[row.clusterId].length < 5) {
      topByCluster[row.clusterId].push({ id: row.entityId, name: row.name, type: row.type });
    }
  }

  const result = clusters.map(({ _count, ...cluster }) => ({
    ...cluster,
    memoryCount: _count.memories,
    topEntities: topByCluster[cluster.id] ?? [],
  }));

  return NextResponse.json({ clusters: result });
}
