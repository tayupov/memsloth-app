import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { syncNotion } from "@/lib/notion";

const APP_URL = process.env.APP_URL;

async function runSync() {
  const integrations = await db.integration.findMany({
    where: { type: "NOTION" },
    select: { workspaceId: true },
  });

  let totalPagesFound = 0;
  let totalIngested = 0;
  for (const integration of integrations) {
    try {
      const result = await syncNotion(integration.workspaceId);
      totalPagesFound += result.pagesFound;
      totalIngested += result.ingested;
      await db.syncLog.create({
        data: {
          workspaceId: integration.workspaceId,
          sourceType: "NOTION",
          itemsFound: result.pagesFound,
          itemsIngested: result.ingested,
        },
      });
    } catch (err) {
      console.error(`Notion sync failed for workspace ${integration.workspaceId}:`, err);
    }
  }
  return { pagesFound: totalPagesFound, ingested: totalIngested };
}

export async function GET(request: NextRequest) {
  const cronSecret = process.env.CRON_SECRET;
  const authHeader = request.headers.get("authorization");
  if (!cronSecret || authHeader !== `Bearer ${cronSecret}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { pagesFound, ingested } = await runSync();
  return NextResponse.json({ pagesFound, ingested });
}

export async function POST() {
  const { pagesFound, ingested } = await runSync();
  if (ingested > 0) {
    fetch(`${APP_URL}/api/process`, { method: "POST" }).catch(() => {});
  }
  return NextResponse.json({ pagesFound, ingested });
}
