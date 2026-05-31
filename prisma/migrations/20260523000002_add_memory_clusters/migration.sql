-- CreateTable
CREATE TABLE "MemoryCluster" (
    "id" TEXT NOT NULL,
    "workspaceId" TEXT NOT NULL,
    "label" TEXT NOT NULL,
    "description" TEXT,
    "centroid" vector(1536),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "MemoryCluster_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "MemoryCluster_workspaceId_idx" ON "MemoryCluster"("workspaceId");

-- AlterTable
ALTER TABLE "Memory" ADD COLUMN "clusterId" TEXT;

-- AddForeignKey
ALTER TABLE "MemoryCluster" ADD CONSTRAINT "MemoryCluster_workspaceId_fkey" FOREIGN KEY ("workspaceId") REFERENCES "Workspace"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Memory" ADD CONSTRAINT "Memory_clusterId_fkey" FOREIGN KEY ("clusterId") REFERENCES "MemoryCluster"("id") ON DELETE SET NULL ON UPDATE CASCADE;
