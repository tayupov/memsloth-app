import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { ingest } from "@/lib/memory/ingest";
import {
  refreshGoogleDriveToken,
  listModifiedFiles,
  fetchFileContent,
} from "@/lib/google-drive";

interface DriveConfig {
  accessToken: string;
  refreshToken: string;
  expiresAt: string;
  lastSyncAt?: string;
  folders?: Array<{ id: string; name: string }>;
}

const APP_URL = process.env.APP_URL;
const FIVE_MINUTES_MS = 5 * 60 * 1000;

async function syncWorkspace(integrationId: string, workspaceId: string, rawConfig: unknown) {
  let config = rawConfig as DriveConfig;

  if (new Date(config.expiresAt) <= new Date(Date.now() + FIVE_MINUTES_MS)) {
    const refreshed = await refreshGoogleDriveToken(config.refreshToken);
    config = { ...config, ...refreshed };
    await db.integration.update({
      where: { id: integrationId },
      data: { config: config as object },
    });
  }

  const folderIds = config.folders?.map((f) => f.id);
  if (!folderIds || folderIds.length === 0) return { filesFound: 0, ingested: 0 };

  const since = config.lastSyncAt ?? new Date(0).toISOString();
  const files = await listModifiedFiles(config.accessToken, since, folderIds);
  const filesFound = files.length;

  let ingested = 0;
  for (const file of files) {
    try {
      const content = await fetchFileContent(config.accessToken, file);
      if (!content) continue;

      await ingest({
        workspaceId,
        sourceType: "GOOGLE_DRIVE",
        sourceId: file.id,
        content,
        metadata: {
          fileName: file.name,
          mimeType: file.mimeType,
          modifiedTime: file.modifiedTime,
        },
      });
      ingested++;
    } catch {
      // skip individual file failures; they'll retry next sync
    }
  }

  await db.integration.update({
    where: { id: integrationId },
    data: {
      config: { ...config, lastSyncAt: new Date().toISOString() } as object,
    },
  });

  return { filesFound, ingested };
}

async function runSync() {
  const integrations = await db.integration.findMany({
    where: { type: "GOOGLE_DRIVE" },
  });

  let totalFilesFound = 0;
  let totalIngested = 0;
  for (const integration of integrations) {
    try {
      const result = await syncWorkspace(
        integration.id,
        integration.workspaceId,
        integration.config
      );
      totalFilesFound += result.filesFound;
      totalIngested += result.ingested;
      await db.syncLog.create({
        data: {
          workspaceId: integration.workspaceId,
          sourceType: "GOOGLE_DRIVE",
          itemsFound: result.filesFound,
          itemsIngested: result.ingested,
        },
      });
    } catch (err) {
      console.error(
        `Google Drive sync failed for workspace ${integration.workspaceId}:`,
        err
      );
    }
  }
  return { filesFound: totalFilesFound, ingested: totalIngested };
}

export async function GET(request: NextRequest) {
  const cronSecret = process.env.CRON_SECRET;
  const authHeader = request.headers.get("authorization");
  if (!cronSecret || authHeader !== `Bearer ${cronSecret}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { filesFound, ingested } = await runSync();
  return NextResponse.json({ filesFound, ingested });
}

export async function POST() {
  const { filesFound, ingested } = await runSync();
  if (ingested > 0) {
    fetch(`${APP_URL}/api/process`, { method: "POST" }).catch(() => {});
  }
  return NextResponse.json({ filesFound, ingested });
}
