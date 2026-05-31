-- Rollback: remove memory clustering additions from add_memory_cluster migration

ALTER TABLE "Memory" DROP CONSTRAINT IF EXISTS "Memory_clusterId_fkey";
ALTER TABLE "Memory" DROP COLUMN IF EXISTS "clusterId";
ALTER TABLE "Memory" DROP COLUMN IF EXISTS "clusterDist";

DROP TABLE IF EXISTS "MemoryCluster";
