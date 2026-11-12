import { auth } from "@/lib/auth/server";

// Every app page needs a signed-in user. Auth pages, the auth API and cron endpoints stay open
// (cron endpoints check their own secret).
export default auth.middleware({ loginUrl: "/auth/sign-in" });

export const config = {
  matcher: ["/((?!auth|api/auth|api/cron|_next/static|_next/image|favicon.ico).*)"],
};
