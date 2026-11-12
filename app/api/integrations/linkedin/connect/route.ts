import { randomBytes } from "node:crypto";
import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { requireUser } from "@/lib/auth/server";

export async function GET(request: Request) {
  await requireUser();
  const clientId = process.env.LINKEDIN_CLIENT_ID;
  if (!clientId) return NextResponse.redirect(new URL("/outreach?linkedin=not_configured", request.url));
  const state = randomBytes(24).toString("hex");
  const jar = await cookies();
  jar.set("linkedin_oauth_state", state, { httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax", path: "/", maxAge: 600 });
  const callback = process.env.LINKEDIN_REDIRECT_URI ?? new URL("/api/integrations/linkedin/callback", request.url).toString();
  const url = new URL("https://www.linkedin.com/oauth/v2/authorization");
  url.searchParams.set("response_type", "code");
  url.searchParams.set("client_id", clientId);
  url.searchParams.set("redirect_uri", callback);
  url.searchParams.set("state", state);
  url.searchParams.set("scope", "openid profile email");
  return NextResponse.redirect(url);
}
