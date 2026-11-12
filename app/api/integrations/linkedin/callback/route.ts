import { timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { requireUser } from "@/lib/auth/server";
import { sql } from "@/lib/db";

export async function GET(request: Request) {
  const url = new URL(request.url);
  const jar = await cookies();
  const expected = jar.get("linkedin_oauth_state")?.value ?? "";
  const received = url.searchParams.get("state") ?? "";
  jar.delete("linkedin_oauth_state");
  const valid = expected.length === received.length && expected.length > 0 && timingSafeEqual(Buffer.from(expected), Buffer.from(received));
  if (!valid) return NextResponse.redirect(new URL("/outreach?linkedin=invalid_state", url.origin));
  if (url.searchParams.has("error")) return NextResponse.redirect(new URL("/outreach?linkedin=cancelled", url.origin));
  const code = url.searchParams.get("code");
  const clientId = process.env.LINKEDIN_CLIENT_ID;
  const clientSecret = process.env.LINKEDIN_CLIENT_SECRET;
  if (!code || !clientId || !clientSecret) return NextResponse.redirect(new URL("/outreach?linkedin=not_configured", url.origin));
  try {
    const callback = process.env.LINKEDIN_REDIRECT_URI ?? new URL("/api/integrations/linkedin/callback", url.origin).toString();
    const tokenResponse = await fetch("https://www.linkedin.com/oauth/v2/accessToken", {
      method: "POST",
      headers: { "content-type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({ grant_type: "authorization_code", code, redirect_uri: callback, client_id: clientId, client_secret: clientSecret }),
      cache: "no-store",
    });
    if (!tokenResponse.ok) throw new Error("LinkedIn token exchange failed.");
    const token = await tokenResponse.json() as { access_token?: string };
    if (!token.access_token) throw new Error("LinkedIn did not return an access token.");
    const profileResponse = await fetch("https://api.linkedin.com/v2/userinfo", { headers: { authorization: `Bearer ${token.access_token}` }, cache: "no-store" });
    if (!profileResponse.ok) throw new Error("Could not read your LinkedIn profile.");
    const member = await profileResponse.json() as { sub?: string; name?: string };
    if (!member.sub) throw new Error("LinkedIn did not return a member identifier.");
    const user = await requireUser();
    await sql`insert into profiles (user_id,linkedin_sub) values (${user.id},${member.sub}) on conflict (user_id) do update set linkedin_sub=excluded.linkedin_sub, updated_at=now()`;
    return NextResponse.redirect(new URL("/outreach?linkedin=connected", url.origin));
  } catch {
    return NextResponse.redirect(new URL("/outreach?linkedin=failed", url.origin));
  }
}
