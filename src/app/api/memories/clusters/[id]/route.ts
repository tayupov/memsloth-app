import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { getWorkspaceMembership } from "@/lib/workspace";
import { db } from "@/lib/db";

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await auth();
  if (!session?.user?.id) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const membership = await getWorkspaceMembership(session.user.id);
  if (!membership) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const { workspaceId } = membership;

  const { id } = await params;

  const cluster = await db.memoryCluster.findFirst({
    where: { id, workspaceId },
    include: { _count: { select: { memories: true } } },
  });

  if (!cluster) return NextResponse.json({ error: "not found" }, { status: 404 });

  const { _count, ...rest } = cluster;
  return NextResponse.json({ cluster: { ...rest, memoryCount: _count.memories } });
}
