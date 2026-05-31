import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";

export async function POST(req: NextRequest) {
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "invalid_request" }, { status: 400 });
  }

  const { redirect_uris, client_name } = body as Record<string, unknown>;

  if (!Array.isArray(redirect_uris) || redirect_uris.length === 0) {
    return NextResponse.json(
      { error: "invalid_request", error_description: "redirect_uris must be a non-empty array" },
      { status: 400 }
    );
  }

  if (!redirect_uris.every((u) => typeof u === "string")) {
    return NextResponse.json(
      { error: "invalid_request", error_description: "redirect_uris must be strings" },
      { status: 400 }
    );
  }

  const client = await db.oAuthClient.create({
    data: {
      redirectUris: redirect_uris as string[],
      name: typeof client_name === "string" ? client_name : null,
    },
  });

  return NextResponse.json(
    {
      client_id: client.clientId,
      redirect_uris: client.redirectUris,
      client_name: client.name,
    },
    { status: 201 }
  );
}
