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

/** Sign-up is limited to the emails in ALLOWED_EMAILS (comma-separated). Empty = nobody can sign up. */
export function isAllowedEmail(email: string): boolean {
  const allowed = (process.env.ALLOWED_EMAILS ?? "")
    .split(",")
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);
  return allowed.includes(email.trim().toLowerCase());
}
