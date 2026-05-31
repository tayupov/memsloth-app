import { createHash } from "crypto";
import { after } from "next/server";
import { ingest } from "@/lib/memory/ingest";
import { searchMemories } from "@/lib/memory/search";
import { db } from "@/lib/db";

export async function saveMemory(
  workspaceId: string,
  params: { content: string; tags?: string[] }
) {
  const { content, tags = [] } = params;
  const sourceId = createHash("sha256").update(content).digest("hex");
  await ingest({ workspaceId, sourceType: "claude", sourceId, content, metadata: { tags } });

  // Trigger processing after response is sent. after() keeps the function alive on Vercel
  // until the fetch completes — plain fire-and-forget is non-deterministic in serverless.
  const baseUrl = process.env.APP_URL;
  after(() => fetch(`${baseUrl}/api/process`, { method: "POST" }).catch(() => {}));

  return { saved: true };
}

export async function searchMemoriesTool(
  workspaceId: string,
  params: { query: string; limit?: number }
) {
  const { query, limit = 5 } = params;
  const memories = await searchMemories({ workspaceId, query, limit });
  return {
    memories: memories.map((m) => ({
      id: m.id,
      content: m.content,
      tags: m.tags,
      createdAt: m.createdAt,
    })),
  };
}

export async function listRecentMemories(
  workspaceId: string,
  params: { limit?: number }
) {
  const { limit = 10 } = params;
  const memories = await db.memory.findMany({
    where: {
      workspaceId,
      sources: { some: { rawDocument: { processedAt: { not: null } } } },
    },
    include: {
      sources: {
        include: { rawDocument: { select: { sourceType: true } } },
        take: 1,
      },
    },
    orderBy: { createdAt: "desc" },
    take: limit,
  });

  return {
    memories: memories.map((m) => ({
      id: m.id,
      content: m.content,
      tags: m.tags,
      sourceType: m.sources[0]?.rawDocument.sourceType ?? "unknown",
      createdAt: m.createdAt,
    })),
  };
}
