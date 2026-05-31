-- Replace the btree index Prisma created on Memory.embedding (fails on insert because
-- a 1536-dim float4 vector is 6160 bytes, above the btree max of 2704) with a proper
-- HNSW index. Prisma cannot generate HNSW indexes, so this migration is hand-authored.
-- HNSW also requires explicit dimensions on the column, so we retype it first.

DROP INDEX IF EXISTS "memories_embedding_hnsw";

ALTER TABLE "Memory" ALTER COLUMN embedding TYPE vector(1536);

CREATE INDEX memories_embedding_hnsw ON "Memory" USING hnsw (embedding vector_cosine_ops);
