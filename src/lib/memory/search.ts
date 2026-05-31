import { Memory } from "@prisma/client";
import { db } from "@/lib/db";
import { embed } from "./embed";

interface SearchInput {
  workspaceId: string;
  query: string;
  limit?: number;
}

export async function searchMemories({ workspaceId, query, limit = 5 }: SearchInput): Promise<Memory[]> {
  const embedding = await embed(query);
  const embeddingLiteral = `[${embedding.join(",")}]`;

  return db.$queryRaw<Memory[]>`
    SELECT id, content, tags, "workspaceId", "createdAt", "updatedAt"
    FROM "Memory"
    WHERE "workspaceId" = ${workspaceId}
    ORDER BY embedding <=> ${embeddingLiteral}::vector
    LIMIT ${limit}
  `;
}
