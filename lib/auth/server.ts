import { createNeonAuth } from "@neon/auth/next/server";
import { redirect } from "next/navigation";

export const auth = createNeonAuth({
  baseUrl: process.env.NEON_AUTH_BASE_URL!,
  cookies: { secret: process.env.NEON_AUTH_COOKIE_SECRET! },
});

export interface AppUser {
  id: string;
  name: string;
  email: string;
}

/** The signed-in user, or a redirect to sign-in. Use in every protected page and server action. */
export async function requireUser(): Promise<AppUser> {
  const { data: session } = await auth.getSession();
  const u = session?.user;
  if (!u) redirect("/auth/sign-in");
  return { id: u.id, name: u.name ?? "", email: u.email ?? "" };
}

/**
 * Who may create an account.
 * - ALLOWED_EMAILS set (comma-separated): only those emails.
 * - Otherwise: anyone, until MAX_USERS accounts exist (default 5). This protects the free AI quota
 *   if someone else finds the link.
 */
export async function canSignUp(email: string): Promise<{ ok: true } | { ok: false; reason: string }> {
  const allowed = (process.env.ALLOWED_EMAILS ?? "")
    .split(",")
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);
  if (allowed.length) {
    return allowed.includes(email.trim().toLowerCase()) ? { ok: true } : { ok: false, reason: "This app is private. Ask the owner to add your email." };
  }
  const max = Number(process.env.MAX_USERS ?? 5);
  const { sql } = await import("@/lib/db");
  const [{ n }] = await sql`select count(*)::int as n from profiles`;
  return n < max ? { ok: true } : { ok: false, reason: "This app is full. Ask the owner to raise MAX_USERS." };
}
