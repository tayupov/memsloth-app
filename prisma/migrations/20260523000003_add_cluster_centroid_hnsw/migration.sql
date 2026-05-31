-- Hand-authored: add HNSW index on MemoryCluster.centroid.
-- Prisma cannot generate HNSW indexes — same pattern as memories_embedding_hnsw on Memory.
CREATE INDEX cluster_centroid_hnsw ON "MemoryCluster" USING hnsw (centroid vector_cosine_ops);
