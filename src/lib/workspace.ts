import { cache } from "react";
import { cookies } from "next/headers";
import { db } from "@/lib/db";

const MEMBERSHIP_SELECT = {
  workspaceId: true,
  role: true,
  workspace: { select: { name: true, plan: true } },
} as const;

export const getWorkspaceMembership = cache(async function getWorkspaceMembership(userId: string) {
  const preferredId = (await cookies()).get("ws")?.value;

  if (preferredId) {
    const preferred = await db.workspaceMembership.findFirst({
      where: { userId, workspaceId: preferredId, status: "ACTIVE" },
      select: MEMBERSHIP_SELECT,
    });
    if (preferred) return preferred;
  }

  return db.workspaceMembership.findFirst({
    where: { userId, status: "ACTIVE" },
    select: MEMBERSHIP_SELECT,
  });
});

export async function getAllWorkspaceMemberships(userId: string) {
  return db.workspaceMembership.findMany({
    where: { userId, status: "ACTIVE" },
    select: {
      workspaceId: true,
      workspace: { select: { name: true } },
    },
    orderBy: { createdAt: "asc" },
  });
}
