import NextAuth from "next-auth";
import { authConfig } from "@/lib/auth.config";

// Use the edge-safe config — no Prisma/pg in this import chain.
const { auth } = NextAuth(authConfig);

export default auth((req) => {
  if (!req.auth && req.nextUrl.pathname !== "/login") {
    const url = new URL("/login", req.url);
    url.searchParams.set("callbackUrl", req.nextUrl.pathname + req.nextUrl.search);
    return Response.redirect(url);
  }
});

export const config = {
  matcher: [
    "/((?!api/auth|api/process|api/mcp|api/oauth|api/integrations|api/.well-known|.well-known|oauth/authorize|login|_next/static|_next/image|favicon.ico).*)",
  ],
};
