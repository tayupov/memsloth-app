import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { db } from "@/lib/db";
import { getWorkspaceMembership } from "@/lib/workspace";

const PAGE_SIZE = 20;

export async function GET(req: NextRequest) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const membership = await getWorkspaceMembership(session.user.id);
  if (!membership) {
    return NextResponse.json({ error: "No workspace" }, { status: 403 });
  }
  const { workspaceId } = membership;

  const { searchParams } = req.nextUrl;
  const page = Math.max(1, parseInt(searchParams.get("page") ?? "1", 10));
  const q = searchParams.get("q")?.trim() ?? "";
  const source = searchParams.get("source") ?? "";
  const clusterId = searchParams.get("clusterId") ?? "";

  const where = {
    workspaceId,
    ...(q ? { content: { contains: q, mode: "insensitive" as const } } : {}),
    ...(source ? { sources: { some: { rawDocument: { sourceType: source } } } } : {}),
    ...(clusterId ? { clusterId } : {}),
  };

  const [total, rows] = await Promise.all([
    db.memory.count({ where }),
    db.memory.findMany({
      where,
      orderBy: { createdAt: "desc" },
      skip: (page - 1) * PAGE_SIZE,
      take: PAGE_SIZE,
      select: {
        id: true,
        content: true,
        tags: true,
        createdAt: true,
        sources: {
          take: 1,
          select: {
            rawDocument: {
              select: { sourceType: true, sourceId: true, content: true, metadata: true },
            },
          },
        },
      },
    }),
  ]);

  const memories = rows.map((m) => {
    const raw = m.sources[0]?.rawDocument ?? null;
    return {
      id: m.id,
      content: m.content,
      tags: m.tags,
      createdAt: m.createdAt,
      sourceType: raw?.sourceType ?? null,
      sourceId: raw?.sourceId ?? null,
      sourceContent: raw?.content ?? null,
      sourceMetadata: raw?.metadata ?? null,
    };
  });

  return NextResponse.json({ memories, total, page, pageSize: PAGE_SIZE });
}
