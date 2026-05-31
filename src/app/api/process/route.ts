import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { processDocument } from "@/lib/memory/process";

async function runProcessing() {
  const docs = await db.rawDocument.findMany({
    where: { processedAt: null },
    orderBy: { createdAt: "asc" },
    take: 10,
  });

  let processed = 0;

  for (const doc of docs) {
    try {
      await processDocument(doc);
      processed++;
    } catch (err) {
      await db.rawDocument.update({
        where: { id: doc.id },
        data: { status: "ERROR", errorMessage: String(err) },
      });
    }
  }

  return processed;
}

export async function GET(request: NextRequest) {
  const cronSecret = process.env.CRON_SECRET;
  const authHeader = request.headers.get("authorization");

  if (!cronSecret || authHeader !== `Bearer ${cronSecret}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const processed = await runProcessing();
  return NextResponse.json({ processed });
}

export async function POST() {
  const processed = await runProcessing();
  return NextResponse.json({ processed });
}
