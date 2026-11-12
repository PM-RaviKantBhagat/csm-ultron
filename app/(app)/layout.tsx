import Link from "next/link";
import { requireUser } from "@/lib/auth/server";
import { aiStatus } from "@/lib/ai";
import { signOut } from "../auth/actions";

export const dynamic = "force-dynamic";

const SECTIONS = [
  { label: "Content Studio", href: "/today", icon: "✦", links: [{ href: "/today", label: "Daily content" }, { href: "/history", label: "Content history" }, { href: "/linkedin", label: "LinkedIn audit" }] },
  { label: "CV Builder", href: "/cv", icon: "▤", links: [{ href: "/cv", label: "Master CV" }, { href: "/apply", label: "Job-specific CV" }] },
  { label: "Network Assistant", href: "/outreach", icon: "◎", links: [{ href: "/outreach", label: "Recruiter outreach" }] },
];

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const user = await requireUser();
  const ai = aiStatus();
  const initial = (user.name || user.email || "U").slice(0, 1).toUpperCase();

  return (
    <div className="min-h-screen bg-[radial-gradient(ellipse_at_top_left,_#8b45f5_0%,_#5b24b7_35%,_#32116e_100%)] p-2.5 text-[#20202b] sm:p-5 lg:p-7">
      <div className="mx-auto flex min-h-[calc(100vh-20px)] max-w-[1800px] overflow-hidden rounded-[24px] border border-white/50 bg-[#f7f8fc] shadow-[0_24px_90px_rgba(22,7,53,.28)] sm:min-h-[calc(100vh-40px)] lg:min-h-[calc(100vh-56px)]">
        <aside className="hidden w-[246px] shrink-0 flex-col border-r border-[#ececf2] bg-white lg:flex">
          <Link href="/" className="flex h-[82px] items-center gap-3 border-b border-[#f0eff4] px-6">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-[#a66aff] to-[#7138e8] text-xl text-white shadow-lg shadow-purple-200">✦</span>
            <span><span className="block text-[16px] font-bold tracking-tight text-[#22212a]">CSM Ultron</span><span className="block text-[10px] text-[#20202b]">Career workspace</span></span>
          </Link>
          <div className="px-5 pt-5">
            <div className="flex items-center gap-2 rounded-xl border border-[#ececf2] bg-[#fafafe] px-3 py-2.5 text-xs text-[#20202b]"><span>⌕</span><span>Search workspace</span><span className="ml-auto rounded border border-[#e7e6ed] px-1.5 py-0.5 text-[9px]">⌘ K</span></div>
          </div>
          <div className="px-5 pb-2 pt-7 text-[9px] font-bold tracking-[.18em] text-[#20202b]">WORKSPACE</div>
          <nav aria-label="Main navigation" className="flex-1 space-y-5 px-3">
            <Link href="/" className="flex items-center gap-3 rounded-xl bg-gradient-to-r from-[#8b45f5] to-[#7137e8] px-3 py-3 text-[13px] font-semibold text-white shadow-md shadow-purple-200"><span className="text-base">▦</span> Overview</Link>
            {SECTIONS.map((section) => <div key={section.label}>
              <Link href={section.href} className="flex items-center gap-3 rounded-xl px-3 py-2 text-[13px] font-semibold text-[#20202b] transition hover:bg-[#f5f1ff] hover:text-[#7137e8]"><span className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#f2edff] text-sm text-[#7b43e8]">{section.icon}</span>{section.label}</Link>
              <div className="ml-10 mt-1 space-y-1">{section.links.map((item) => <Link key={item.href} href={item.href} className="block rounded-lg px-2 py-1.5 text-[11px] text-[#20202b] transition hover:bg-[#f8f5ff] hover:text-[#7137e8]">{item.label}</Link>)}</div>
            </div>)}
          </nav>
          <div className="mx-4 mb-4 rounded-2xl border border-[#eee7ff] bg-gradient-to-br from-[#f7f1ff] to-[#eee7ff] p-4">
            <div className="text-[10px] font-bold tracking-[.12em] text-[#7c48d7]">CAREER MOMENTUM</div>
            <p className="mt-2 text-xs font-semibold leading-5 text-[#343044]">Make your next move count.</p>
            <p className="mt-1 text-[10px] leading-4 text-[#20202b]">Build your story. Grow your network. Find your next role.</p>
          </div>
          <div className="border-t border-[#f0eff4] p-4">
            <Link href="/profile" className="flex items-center gap-3 rounded-xl p-2 transition hover:bg-[#f8f7fb]">
              <span className="flex h-9 w-9 items-center justify-center rounded-full bg-[#eee5ff] text-xs font-bold text-[#7137e8]">{initial}</span>
              <span className="min-w-0 flex-1"><span className="block truncate text-xs font-semibold text-[#353341]">{user.name || "Your profile"}</span><span className="block truncate text-[10px] text-[#20202b]">Account settings</span></span><span className="text-[#555463]">⌄</span>
            </Link>
            <form action={signOut} className="mt-1"><button className="w-full rounded-lg px-3 py-2 text-left text-[11px] text-[#20202b] hover:bg-[#f8f7fb] hover:text-[#6f39d9]">Sign out</button></form>
          </div>
        </aside>

        <div className="min-w-0 flex-1">
          <header className="sticky top-0 z-20 border-b border-[#ececf2] bg-white/95 backdrop-blur-xl">
            <div className="flex min-h-[68px] items-center justify-between gap-4 px-5 sm:px-7">
              <div className="flex items-center gap-2 lg:hidden"><span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#8245ed] text-white">✦</span><span className="text-sm font-bold">CSM Ultron</span></div>
              <div className="hidden items-center gap-1 rounded-full bg-[#f5f5f9] p-1 lg:flex">
                <Link href="/" className="rounded-full bg-white px-4 py-2 text-[11px] font-semibold text-[#363440] shadow-sm">Overview</Link>
                {SECTIONS.map((section) => <Link key={section.label} href={section.href} className="rounded-full px-3 py-2 text-[11px] font-medium text-[#858391] transition hover:bg-white hover:text-[#7137e8]">{section.label}</Link>)}
              </div>
              <div className="ml-auto flex items-center gap-3">
                <span className="hidden rounded-full bg-[#effaf4] px-3 py-1.5 text-[10px] font-semibold text-[#2f9660] sm:inline-flex">● Workspace active</span>
                <Link href="/profile" className="flex h-9 w-9 items-center justify-center rounded-full border border-[#eceaf1] bg-white text-xs font-bold text-[#7541df]">{initial}</Link>
                <form action={signOut} className="lg:hidden"><button className="text-xs text-[#777583]">Sign out</button></form>
              </div>
            </div>
            <nav aria-label="Mobile navigation" className="flex gap-2 overflow-x-auto border-t border-[#f0eff4] px-4 py-2 lg:hidden">
              <Link href="/" className="shrink-0 rounded-full bg-[#8245ed] px-3 py-1.5 text-[11px] font-semibold text-white">Overview</Link>
              {SECTIONS.map((section) => <Link key={section.label} href={section.href} className="shrink-0 rounded-full bg-[#f5f1ff] px-3 py-1.5 text-[11px] font-semibold text-[#7140d3]">{section.label}</Link>)}
            </nav>
          </header>
          {!ai.configured && <div className="border-b border-amber-200 bg-amber-50 px-5 py-2 text-xs text-amber-800">AI is not set up yet: {ai.problem}</div>}
          <main className="mx-auto max-w-[1500px] px-5 py-6 sm:px-7 sm:py-8">{children}</main>
          <footer className="mx-auto flex max-w-[1500px] flex-wrap gap-x-5 gap-y-2 border-t border-[#ececf2] px-5 py-5 text-xs text-[#777583] sm:px-7"><span>© 2026 Ravi Kant Bhagat. All rights reserved.</span><Link href="/privacy" className="hover:text-[#7137e8]">Privacy Policy</Link><Link href="/terms" className="hover:text-[#7137e8]">Terms of Use</Link><Link href="/copyright" className="hover:text-[#7137e8]">Copyright & IP</Link></footer>
        </div>
      </div>
    </div>
  );
}
