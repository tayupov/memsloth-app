import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { syncSlack } from "@/lib/slack";

const APP_URL = process.env.APP_URL;

async function runSync() {
  const integrations = await db.integration.findMany({
    where: { type: "SLACK" },
    select: { workspaceId: true },
  });

  let totalMessagesFound = 0;
  let totalIngested = 0;
  for (const integration of integrations) {
    try {
      const result = await syncSlack(integration.workspaceId);
      totalMessagesFound += result.messagesFound;
      totalIngested += result.ingested;
      await db.syncLog.create({
        data: {
          workspaceId: integration.workspaceId,
          sourceType: "SLACK",
          itemsFound: result.messagesFound,
          itemsIngested: result.ingested,
        },
      });
    } catch (err) {
      console.error(`Slack sync failed for workspace ${integration.workspaceId}:`, err);
    }
  }
  return { messagesFound: totalMessagesFound, ingested: totalIngested };
}

export async function GET(request: NextRequest) {
  const cronSecret = process.env.CRON_SECRET;
  const authHeader = request.headers.get("authorization");
  if (!cronSecret || authHeader !== `Bearer ${cronSecret}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { messagesFound, ingested } = await runSync();
  return NextResponse.json({ messagesFound, ingested });
}

export async function POST() {
  const { messagesFound, ingested } = await runSync();
  if (ingested > 0) {
    fetch(`${APP_URL}/api/process`, { method: "POST" }).catch(() => {});
  }
  return NextResponse.json({ messagesFound, ingested });
}
