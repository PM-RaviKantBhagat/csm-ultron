import Link from "next/link";
import { requireUser } from "@/lib/auth/server";
import { aiStatus } from "@/lib/ai";
import { signOut } from "../auth/actions";

// Every page here reads the session cookie.
export const dynamic = "force-dynamic";

const NAV = [
  { href: "/", label: "Home" },
  { href: "/today", label: "Today" },
  { href: "/history", label: "History" },
  { href: "/outreach", label: "Recruiters" },
  { href: "/apply", label: "Apply" },
  { href: "/cv", label: "CV" },
  { href: "/interview", label: "Interview" },
  { href: "/profile", label: "Profile" },
  { href: "/linkedin", label: "LinkedIn audit" },
];

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const user = await requireUser();
  const ai = aiStatus();
  return (
    <div className="min-h-screen">
      <header className="border-b border-line bg-surface">
        <div className="mx-auto flex max-w-5xl flex-wrap items-center gap-x-6 gap-y-2 px-4 py-3">
          <Link href="/" className="font-semibold text-accent">CSM Ultron</Link>
          <nav className="flex flex-wrap gap-4 text-sm">
            {NAV.map((n) => (
              <Link key={n.href} href={n.href} className="text-muted hover:text-ink">{n.label}</Link>
            ))}
          </nav>
          <div className="ml-auto flex items-center gap-3 text-sm text-muted">
            <span className="hidden sm:inline">{user.name || user.email}</span>
            <form action={signOut}><button className="hover:text-ink">Sign out</button></form>
          </div>
        </div>
      </header>
      {!ai.configured && (
        <div className="border-b border-line bg-warn-soft">
          <p className="mx-auto max-w-5xl px-4 py-2 text-sm text-warn">AI is not set up yet: {ai.problem}</p>
        </div>
      )}
      <main className="mx-auto max-w-5xl px-4 py-8">{children}</main>
    </div>
  );
}
