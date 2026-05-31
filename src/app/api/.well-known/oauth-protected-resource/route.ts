import { NextResponse } from "next/server";

export async function GET() {
  const base = process.env.APP_URL;

  return NextResponse.json({
    resource: `${base}/api/mcp`,
    authorization_servers: [base],
  });
}
