import { NextResponse } from "next/server";
import { randomBytes } from "crypto";
import { cookies } from "next/headers";
import { auth } from "@/lib/auth";
import { getWorkspaceMembership } from "@/lib/workspace";

export async function GET() {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }

  const membership = await getWorkspaceMembership(session.user.id);
  if (!membership || (membership.role !== "ADMIN" && membership.role !== "OWNER")) {
    return NextResponse.json({ error: "forbidden" }, { status: 403 });
  }
  const { workspaceId } = membership;

  const state = randomBytes(16).toString("hex");
  const cookieStore = await cookies();
  cookieStore.set("gdrive_oauth_state", state, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    maxAge: 600,
    sameSite: "lax",
    path: "/",
  });

  const params = new URLSearchParams({
    client_id: process.env.GOOGLE_CLIENT_ID!,
    redirect_uri: `${process.env.APP_URL}/api/integrations/google-drive/callback`,
    response_type: "code",
    scope: "https://www.googleapis.com/auth/drive.readonly",
    access_type: "offline",
    prompt: "consent",
    state,
  });

  return NextResponse.redirect(
    `https://accounts.google.com/o/oauth2/v2/auth?${params}`
  );
}
