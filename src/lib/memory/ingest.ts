import { RawDocument } from "@prisma/client";
import { db } from "@/lib/db";

interface IngestInput {
  workspaceId: string;
  sourceType: string;
  sourceId: string;
  content: string;
  metadata?: Record<string, unknown>;
}

export async function ingest(input: IngestInput): Promise<RawDocument> {
  const { workspaceId, sourceType, sourceId, content, metadata = {} } = input;

  const existing = await db.rawDocument.findUnique({
    where: { workspaceId_sourceType_sourceId: { workspaceId, sourceType, sourceId } },
  });

  if (existing && existing.content === content) {
    return existing;
  }

  return db.rawDocument.upsert({
    where: { workspaceId_sourceType_sourceId: { workspaceId, sourceType, sourceId } },
    create: { workspaceId, sourceType, sourceId, content, metadata: metadata as object },
    update: { content, metadata: metadata as object, processedAt: null, status: "PENDING" },
  });
}
