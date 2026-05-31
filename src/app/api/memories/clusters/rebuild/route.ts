import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { buildClustersForWorkspace } from "@/lib/memory/cluster";

async function rebuildAll() {
  const workspaces = await db.workspace.findMany({ select: { id: true } });

  let rebuilt = 0;
  for (const { id } of workspaces) {
    try {
      await buildClustersForWorkspace(id);
      rebuilt++;
    } catch (err) {
      console.error(`Cluster rebuild failed for workspace ${id}:`, err);
    }
  }
  return rebuilt;
}

export async function GET(request: NextRequest) {
  const cronSecret = process.env.CRON_SECRET;
  const authHeader = request.headers.get("authorization");
  if (!cronSecret || authHeader !== `Bearer ${cronSecret}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const rebuilt = await rebuildAll();
  return NextResponse.json({ rebuilt });
}

export async function POST(request: Request) {
  const { workspaceId } = await request.json();
  if (!workspaceId || typeof workspaceId !== "string") {
    return NextResponse.json({ error: "workspaceId required" }, { status: 400 });
  }
  await buildClustersForWorkspace(workspaceId);
  return NextResponse.json({ ok: true });
}
