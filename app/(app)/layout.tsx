import Link from "next/link";
import { requireUser } from "@/lib/auth/server";
import { aiStatus } from "@/lib/ai";
import { signOut } from "../auth/actions";

export const dynamic = "force-dynamic";

const SECTIONS = [
  { label: "Content Studio", eyebrow: "CREATE & PUBLISH", href: "/today", links: [{ href: "/today", label: "Daily posts" }, { href: "/history", label: "Post history" }, { href: "/linkedin", label: "LinkedIn audit" }] },
  { label: "CV Builder", eyebrow: "POSITION YOURSELF", href: "/cv", links: [{ href: "/cv", label: "Master CV" }, { href: "/apply", label: "Tailor for a job" }] },
  { label: "Network Assistant", eyebrow: "BUILD CONNECTIONS", href: "/outreach", links: [{ href: "/outreach", label: "Recruiter conversations" }] },
];

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const user = await requireUser();
  const ai = aiStatus();

  return (
    <div className="min-h-screen bg-[#f5f7f6] text-[#182a25]">
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-[258px] flex-col bg-[#102b24] text-white lg:flex">
        <Link href="/" className="flex h-[82px] items-center gap-3 border-b border-white/10 px-7">
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#bce5d2] text-lg font-black text-[#102b24]">U</span>
          <span><span className="block text-[17px] font-semibold tracking-tight">csm<span className="text-[#a6d8c0]">ultron</span></span><span className="block text-[10px] tracking-[.2em] text-white/45">CAREER WORKSPACE</span></span>
        </Link>
        <div className="px-5 pt-7 pb-3 text-[10px] font-semibold tracking-[.2em] text-white/40">YOUR WORKSPACE</div>
        <nav aria-label="Main navigation" className="flex-1 space-y-6 px-3">
          {SECTIONS.map((section, index) => (
            <div key={section.label}>
              <Link href={section.href} className="group flex items-center gap-3 rounded-xl px-3 py-2.5 transition hover:bg-white/10">
                <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-white/10 text-sm text-[#bce5d2]">{["✳", "▤", "◎"][index]}</span>
                <span className="text-[14px] font-semibold">{section.label}</span>
              </Link>
              <div className="ml-[52px] mt-1 space-y-1">
                {section.links.map((item) => <Link key={item.href} href={item.href} className="block rounded-md px-2 py-1.5 text-[12px] text-white/55 transition hover:bg-white/5 hover:text-white">{item.label}</Link>)}
              </div>
            </div>
          ))}
        </nav>
        <div className="m-4 rounded-2xl border border-white/10 bg-white/[.06] p-4">
          <div className="mb-2 text-[10px] font-semibold tracking-[.16em] text-[#a6d8c0]">YOUR NEXT MOVE</div>
          <p className="text-sm font-medium leading-5">Small steps. Stronger career momentum.</p>
          <p className="mt-2 text-xs leading-5 text-white/45">Build your story, show your value and make meaningful connections.</p>
        </div>
        <div className="border-t border-white/10 p-4">
          <Link href="/profile" className="flex items-center gap-3 rounded-xl p-2 hover:bg-white/5">
            <span className="flex h-9 w-9 items-center justify-center rounded-full bg-[#d8eee3] text-sm font-bold text-[#153b2e]">{(user.name || user.email || "U").slice(0,1).toUpperCase()}</span>
            <span className="min-w-0 flex-1"><span className="block truncate text-xs font-medium">{user.name || "Your profile"}</span><span className="block truncate text-[10px] text-white/45">Account settings</span></span>
            <span className="text-white/40">↗</span>
          </Link>
          <form action={signOut} className="mt-2"><button className="w-full rounded-lg px-3 py-2 text-left text-xs text-white/45 transition hover:bg-white/5 hover:text-white">Sign out</button></form>
        </div>
      </aside>

      <div className="lg:pl-[258px]">
        <header className="sticky top-0 z-20 border-b border-[#e4eae6] bg-white/90 backdrop-blur-xl">
          <div className="mx-auto flex min-h-[66px] max-w-[1440px] items-center justify-between gap-4 px-5 sm:px-8">
            <div className="flex items-center gap-3 lg:hidden">
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#102b24] font-bold text-[#bce5d2]">U</span>
              <span className="font-semibold">csmultron</span>
            </div>
            <div className="hidden text-xs text-[#82918a] lg:block">YOUR CUSTOMER SUCCESS CAREER, IN ONE PLACE</div>
            <div className="flex items-center gap-3">
              <span className="hidden rounded-full bg-[#edf5f0] px-3 py-1.5 text-[11px] font-medium text-[#32664f] sm:inline-flex">● Workspace active</span>
              <Link href="/profile" className="rounded-full border border-[#e3e9e5] px-3 py-2 text-xs font-medium text-[#40564c] hover:bg-[#f5f8f6]">Profile</Link>
              <form action={signOut} className="lg:hidden"><button className="text-xs text-[#6e7d75]">Sign out</button></form>
            </div>
          </div>
          <nav aria-label="Mobile navigation" className="flex gap-2 overflow-x-auto border-t border-[#edf0ed] px-5 py-2.5 lg:hidden">
            {SECTIONS.map((section) => <Link key={section.label} href={section.href} className="shrink-0 rounded-full bg-[#f0f5f1] px-3 py-1.5 text-xs font-semibold text-[#315a47]">{section.label}</Link>)}
          </nav>
        </header>
        {!ai.configured && <div className="border-b border-amber-200 bg-amber-50 px-5 py-2 text-sm text-amber-800">AI is not set up yet: {ai.problem}</div>}
        <main className="mx-auto max-w-[1440px] px-5 py-7 sm:px-8 sm:py-9">{children}</main>
      </div>
    </div>
  );
}
