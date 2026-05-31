import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { handleMcpRequest } from "@/lib/mcp/handler";

const issuer = process.env.APP_URL;

function unauthorized() {
  return NextResponse.json(
    { error: "Unauthorized" },
    { status: 401, headers: { "WWW-Authenticate": `Bearer realm="${issuer}"` } }
  );
}

export async function GET() {
  return NextResponse.json(
    { error: "Method Not Allowed" },
    { status: 405, headers: { Allow: "POST" } }
  );
}

export async function POST(req: NextRequest) {
  const authHeader = req.headers.get("authorization");
  if (!authHeader?.startsWith("Bearer ")) {
    return unauthorized();
  }

  const accessToken = authHeader.slice(7);
  const token = await db.oAuthToken.findUnique({
    where: { accessToken },
    include: {
      user: {
        include: {
          memberships: { where: { status: "ACTIVE" }, select: { workspaceId: true } },
        },
      },
    },
  });

  const workspaceId = token?.user.memberships[0]?.workspaceId;
  if (!token || token.expiresAt < new Date() || !workspaceId) {
    return unauthorized();
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json(
      { jsonrpc: "2.0", id: null, error: { code: -32700, message: "Parse error" } },
      { status: 400 }
    );
  }

  const response = await handleMcpRequest(body, workspaceId);

  if (response === null) {
    return new NextResponse(null, { status: 202 });
  }

  return NextResponse.json(response);
}
