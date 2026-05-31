"use server";

import { cookies } from "next/headers";

export async function switchWorkspace(workspaceId: string) {
  (await cookies()).set("ws", workspaceId, {
    path: "/",
    httpOnly: true,
    maxAge: 60 * 60 * 24 * 365,
    sameSite: "lax",
  });
}
