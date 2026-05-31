import OpenAI from "openai";
import { db } from "@/lib/db";

const openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });

type MemoryRow = { id: string; content: string; vec: number[] };

function dot(a: number[], b: number[]): number {
  let s = 0;
  for (let i = 0; i < a.length; i++) s += a[i] * b[i];
  return s;
}

function norm(a: number[]): number {
  return Math.sqrt(dot(a, a));
}

function normalise(a: number[]): number[] {
  const n = norm(a);
  return n === 0 ? a : a.map((x) => x / n);
}

function cosineDist(a: number[], b: number[]): number {
  // Assumes both are already normalised → dot product = cosine similarity
  return 1 - dot(a, b);
}

function meanVec(vecs: number[][]): number[] {
  if (vecs.length === 0) return [];
  const dim = vecs[0].length;
  const sum = new Array<number>(dim).fill(0);
  for (const v of vecs) for (let i = 0; i < dim; i++) sum[i] += v[i];
  return normalise(sum.map((x) => x / vecs.length));
}

function parseVecText(text: string): number[] {
  return text.replace(/^\[|\]$/g, "").split(",").map(Number);
}

async function labelCluster(
  memories: { id: string; content: string }[],
  fallbackIndex: number
): Promise<{ label: string; description: string | null }> {
  const list = memories.map((m, i) => `${i + 1}. ${m.content}`).join("\n");
  try {
    const response = await openai.chat.completions.create({
      model: "gpt-4o-mini",
      max_tokens: 150,
      messages: [
        {
          role: "system",
          content: "You generate concise cluster labels for groups of related memories.",
        },
        {
          role: "user",
          content:
            `These memories form a semantic cluster. Give a label (2-4 word noun phrase, ` +
            `title case) and a one-sentence description (max 20 words).\n` +
            `Respond only with valid JSON: {"label": "...", "description": "..."}.\n` +
            `Memories:\n${list}`,
        },
      ],
    });
    const raw = response.choices[0].message.content ?? "";
    const parsed = JSON.parse(raw);
    return {
      label: typeof parsed.label === "string" ? parsed.label : `Cluster ${fallbackIndex}`,
      description: typeof parsed.description === "string" ? parsed.description : null,
    };
  } catch {
    return { label: `Cluster ${fallbackIndex}`, description: null };
  }
}

const DEDUP_THRESHOLD = 0.85;

function dedupIndices(memories: MemoryRow[]): {
  uniqueIndices: number[];
  origToUniquePos: Map<number, number>;
} {
  const n = memories.length;
  const parent = Array.from({ length: n }, (_, i) => i);
  function find(x: number): number {
    if (parent[x] !== x) parent[x] = find(parent[x]);
    return parent[x];
  }
  for (let i = 0; i < n; i++) {
    for (let j = i + 1; j < n; j++) {
      if (dot(memories[i].vec, memories[j].vec) >= DEDUP_THRESHOLD) {
        parent[find(i)] = find(j);
      }
    }
  }
  const rootSet = new Set<number>();
  for (let i = 0; i < n; i++) rootSet.add(find(i));
  const uniqueIndices = [...rootSet];
  const rootToPos = new Map(uniqueIndices.map((r, pos) => [r, pos]));
  const origToUniquePos = new Map<number, number>();
  for (let i = 0; i < n; i++) origToUniquePos.set(i, rootToPos.get(find(i))!);
  return { uniqueIndices, origToUniquePos };
}

export async function buildClustersForWorkspace(workspaceId: string): Promise<void> {
  // 1. Load memories with embeddings
  const rows = await db.$queryRaw<{ id: string; content: string; embedding: string }[]>`
    SELECT id, content, embedding::text AS embedding
    FROM "Memory"
    WHERE "workspaceId" = ${workspaceId} AND embedding IS NOT NULL
  `;

  const memories: MemoryRow[] = rows.map((r) => ({
    id: r.id,
    content: r.content,
    vec: normalise(parseVecText(r.embedding)),
  }));

  const count = memories.length;
  console.log(`[cluster] workspace=${workspaceId} memories=${count}`);

  if (count < 6) {
    console.log(`[cluster] skipping — fewer than 6 memories`);
    return;
  }

  // 2. Dedup — group near-duplicates, run k-means only on unique representatives
  const { uniqueIndices, origToUniquePos } = dedupIndices(memories);
  const unique = uniqueIndices.map((i) => memories[i]);
  const uniqueCount = unique.length;
  console.log(`[cluster] unique=${uniqueCount} (${count - uniqueCount} near-duplicates filtered)`);

  // 3. Choose k based on unique count
  const k = Math.max(3, Math.min(20, Math.round(Math.sqrt(uniqueCount / 1.5))));
  console.log(`[cluster] k=${k}`);

  // 4. k-means++ initialisation
  const centroids: number[][] = [];
  const firstIdx = Math.floor(Math.random() * uniqueCount);
  centroids.push(unique[firstIdx].vec);

  while (centroids.length < k) {
    const dists = unique.map((m) => {
      const minDist = Math.min(...centroids.map((c) => cosineDist(m.vec, c)));
      return minDist * minDist;
    });
    const total = dists.reduce((a, b) => a + b, 0);
    let rand = Math.random() * total;
    let chosen = 0;
    for (let i = 0; i < dists.length; i++) {
      rand -= dists[i];
      if (rand <= 0) { chosen = i; break; }
    }
    centroids.push(unique[chosen].vec);
  }

  // 5. k-means iterations over unique representatives only
  const assignments = new Array<number>(uniqueCount).fill(0);
  let iterations = 0;

  for (let iter = 0; iter < 50; iter++) {
    iterations++;
    // Assign
    for (let i = 0; i < uniqueCount; i++) {
      let best = 0;
      let bestDist = cosineDist(unique[i].vec, centroids[0]);
      for (let j = 1; j < k; j++) {
        const d = cosineDist(unique[i].vec, centroids[j]);
        if (d < bestDist) { bestDist = d; best = j; }
      }
      assignments[i] = best;
    }

    // Recompute centroids + measure max shift
    let maxShift = 0;
    for (let j = 0; j < k; j++) {
      const members = unique.filter((_, i) => assignments[i] === j).map((m) => m.vec);
      if (members.length === 0) continue;
      const newCentroid = meanVec(members);
      maxShift = Math.max(maxShift, cosineDist(centroids[j], newCentroid));
      centroids[j] = newCentroid;
    }

    if (maxShift < 0.001) break;
  }

  console.log(`[cluster] iterations=${iterations}`);

  // 6. Gather representatives + label each cluster (all before any DB write)
  const clusterData: {
    label: string;
    description: string | null;
    centroid: number[];
    memberIds: string[];
  }[] = [];

  for (let j = 0; j < k; j++) {
    const uniqueMemberIdxs = unique
      .map((_, i) => i)
      .filter((i) => assignments[i] === j);

    // All original memories (unique + duplicates) assigned to this cluster
    const memberIds: string[] = [];
    for (let origIdx = 0; origIdx < count; origIdx++) {
      if (assignments[origToUniquePos.get(origIdx)!] === j) {
        memberIds.push(memories[origIdx].id);
      }
    }

    // Find up to 6 unique members closest to centroid as label context
    const representatives = uniqueMemberIdxs
      .map((i) => ({ ...unique[i], dist: cosineDist(unique[i].vec, centroids[j]) }))
      .sort((a, b) => a.dist - b.dist)
      .slice(0, 6)
      .map((m) => ({ id: m.id, content: m.content }));

    const { label, description } = await labelCluster(representatives, j + 1);
    clusterData.push({ label, description, centroid: centroids[j], memberIds });
  }

  // 7. Atomic swap in a single transaction
  await db.$transaction(async (tx) => {
    // Delete existing clusters (Memory.clusterId nullifies via SetNull cascade)
    await tx.memoryCluster.deleteMany({ where: { workspaceId } });

    for (const cluster of clusterData) {
      const centroidLiteral = `[${cluster.centroid.join(",")}]`;
      const id = crypto.randomUUID();

      await tx.$executeRaw`
        INSERT INTO "MemoryCluster" (id, "workspaceId", label, description, centroid, "createdAt", "updatedAt")
        VALUES (
          ${id},
          ${workspaceId},
          ${cluster.label},
          ${cluster.description},
          ${centroidLiteral}::vector,
          now(),
          now()
        )
      `;

      // Batch-update Memory.clusterId for all members
      if (cluster.memberIds.length > 0) {
        await tx.$executeRaw`
          UPDATE "Memory"
          SET "clusterId" = ${id}
          WHERE id = ANY(${cluster.memberIds}::text[])
        `;
      }
    }
  });

  console.log(`[cluster] created ${clusterData.length} clusters for workspace=${workspaceId}`);
}
