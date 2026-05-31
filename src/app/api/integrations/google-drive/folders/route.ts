import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { db } from "@/lib/db";
import { getWorkspaceMembership } from "@/lib/workspace";

export interface DriveFolder {
  id: string;
  name: string;
}

export async function PATCH(request: Request) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }

  const membership = await getWorkspaceMembership(session.user.id);
  if (!membership || (membership.role !== "ADMIN" && membership.role !== "OWNER")) {
    return NextResponse.json({ error: "forbidden" }, { status: 403 });
  }
  const { workspaceId } = membership;

  const body = await request.json().catch(() => null);
  if (!body || !Array.isArray(body.folders)) {
    return NextResponse.json({ error: "invalid body" }, { status: 400 });
  }

  const integration = await db.integration.findUnique({
    where: { workspaceId_type: { workspaceId, type: "GOOGLE_DRIVE" } },
  });
  if (!integration) {
    return NextResponse.json({ error: "not connected" }, { status: 404 });
  }

  const existingFolders =
    ((integration.config as { folders?: DriveFolder[] }).folders ?? []);
  const newFolders = (body.folders as DriveFolder[]).map((f) => ({ id: f.id, name: f.name }));
  const folderAdded = newFolders.some((f) => !existingFolders.some((e) => e.id === f.id));

  await db.integration.update({
    where: { id: integration.id },
    data: {
      config: {
        ...(integration.config as object),
        folders: newFolders,
      },
    },
  });

  return NextResponse.json({ ok: true, folderAdded });
}
