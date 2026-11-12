import Link from "next/link";
import { requireUser } from "@/lib/auth/server";
import { aiStatus } from "@/lib/ai";
import { signOut } from "../auth/actions";

// Every page here reads the session cookie.
export const dynamic = "force-dynamic";

const SECTIONS = [
  {
    label: "Content Studio",
    href: "/today",
    links: [
      { href: "/today", label: "Daily posts" },
      { href: "/history", label: "Post history" },
      { href: "/linkedin", label: "LinkedIn audit" },
    ],
  },
  {
    label: "CV Builder",
    href: "/cv",
    links: [
      { href: "/cv", label: "Master CV" },
      { href: "/apply", label: "Tailor for a job" },
    ],
  },
  {
    label: "Network Assistant",
    href: "/outreach",
    links: [
      { href: "/outreach", label: "Recruiter conversations" },
    ],
  },
];

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const user = await requireUser();
  const ai = aiStatus();

  return (
    <div className="min-h-screen">
      <header className="border-b border-line bg-surface">
        <div className="mx-auto max-w-6xl px-4 py-3">
          <div className="flex flex-wrap items-center gap-4">
            <Link href="/" className="font-semibold text-accent">CSM Ultron</Link>
            <nav aria-label="Main navigation" className="grid flex-1 grid-cols-1 gap-3 sm:grid-cols-3">
              {SECTIONS.map((section) => (
                <div key={section.label} className="min-w-0">
                  <Link href={section.href} className="text-sm font-semibold text-ink hover:text-accent">
                    {section.label}
                  </Link>
                  <div className="mt-1 flex flex-wrap gap-x-3 gap-y-1">
                    {section.links.map((item) => (
                      <Link key={item.href} href={item.href} className="text-xs text-muted hover:text-ink">
                        {item.label}
                      </Link>
                    ))}
                  </div>
                </div>
              ))}
            </nav>
            <div className="ml-auto flex items-center gap-3 text-sm text-muted">
              <Link href="/profile" className="hover:text-ink">Profile</Link>
              <span className="hidden sm:inline">{user.name || user.email}</span>
              <form action={signOut}><button className="hover:text-ink">Sign out</button></form>
            </div>
          </div>
        </div>
      </header>
      {!ai.configured && (
        <div className="border-b border-line bg-warn-soft">
          <p className="mx-auto max-w-6xl px-4 py-2 text-sm text-warn">AI is not set up yet: {ai.problem}</p>
        </div>
      )}
      <main className="mx-auto max-w-6xl px-4 py-8">{children}</main>
    </div>
  );
}
