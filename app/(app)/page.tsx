import Link from "next/link";
import { requireUser } from "@/lib/auth/server";
import { completeness, ensureProfile, listStories } from "@/lib/profile";
import { sql } from "@/lib/db";

export default async function Home() {
  const user = await requireUser();
  const profile = await ensureProfile(user.id, user.name);
  const stories = await listStories(user.id);
  const { checks, percent } = completeness(profile, stories.length);
  const [{ n: todayCount }] = await sql`
    select count(*)::int as n from posts p join generation_runs r on r.id = p.run_id
    where p.user_id = ${user.id} and (r.run_at at time zone 'Asia/Kolkata')::date = (now() at time zone 'Asia/Kolkata')::date`;
  const [{ n: convoCount }] = await sql`select count(*)::int as n from recruiter_conversations where user_id = ${user.id}`;
  const [audit] = await sql`select uploaded_at, posts_count, status from linkedin_imports where user_id = ${user.id} order by uploaded_at desc limit 1`;
  const firstName = (profile.name || user.name || "there").split(" ")[0];

  const cards = [
    { number: "01", title: "Content Studio", kicker: "CREATE & PUBLISH", icon: "✳", description: "Build a clear point of view and turn your Customer Success experience into content people want to read.", metric: String(todayCount), metricLabel: "post options ready today", href: "/today", action: "Open Content Studio", links: [{ href: "/history", label: "Post history" }, { href: "/linkedin", label: "LinkedIn audit" }], tint: "bg-[#e8f3ed]", iconColor: "text-[#286348]" },
    { number: "02", title: "CV Builder", kicker: "POSITION YOURSELF", icon: "▤", description: "Keep one strong Master CV and tailor focused versions for the roles you want next.", metric: profile.cv_imported_at ? "READY" : "START", metricLabel: profile.cv_imported_at ? "Master CV imported" : "Add your Master CV", href: "/cv", action: "Open CV Builder", links: [{ href: "/apply", label: "Tailor for a job" }], tint: "bg-[#eef0fa]", iconColor: "text-[#515c9a]" },
    { number: "03", title: "Network Assistant", kicker: "BUILD CONNECTIONS", icon: "◎", description: "Organize recruiter conversations and build relationships across the Customer Success community.", metric: String(convoCount), metricLabel: "conversations tracked", href: "/outreach", action: "Open Network Assistant", links: [], tint: "bg-[#fbf0e5]", iconColor: "text-[#9a6332]" },
  ];

  return (
    <div className="space-y-8">
      <section className="relative overflow-hidden rounded-[26px] bg-[#14382d] px-6 py-8 text-white shadow-[0_18px_50px_rgba(16,43,36,.12)] sm:px-9 sm:py-10">
        <div className="pointer-events-none absolute -right-16 -top-28 h-80 w-80 rounded-full border border-white/10" />
        <div className="pointer-events-none absolute -right-2 -top-12 h-56 w-56 rounded-full border border-white/10" />
        <div className="relative max-w-2xl">
          <div className="mb-4 inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/[.07] px-3 py-1.5 text-[10px] font-semibold tracking-[.18em] text-[#c0e4d1]"><span className="h-1.5 w-1.5 rounded-full bg-[#8fd0ad]" /> YOUR CAREER GROWTH WORKSPACE</div>
          <h1 className="text-3xl font-semibold tracking-tight sm:text-[40px] sm:leading-[1.15]">Good to see you, {firstName}<span className="text-[#9ed6b8]">.</span></h1>
          <p className="mt-3 max-w-xl text-sm leading-6 text-white/65 sm:text-[15px]">Your next Customer Success opportunity starts with a stronger story, a sharper profile and the right conversations.</p>
          <div className="mt-7 flex flex-wrap gap-3">
            <Link href="/today" className="inline-flex items-center gap-2 rounded-xl bg-[#c2e8d2] px-4 py-3 text-xs font-bold text-[#163c2e] transition hover:bg-white">Create today&apos;s content <span>↗</span></Link>
            <Link href="/profile" className="inline-flex items-center rounded-xl border border-white/20 px-4 py-3 text-xs font-semibold text-white transition hover:bg-white/10">Complete your profile</Link>
          </div>
        </div>
        <div className="relative mt-8 grid max-w-2xl grid-cols-3 gap-3 border-t border-white/15 pt-5 sm:absolute sm:bottom-9 sm:right-9 sm:mt-0 sm:w-[340px] sm:border-l sm:border-t-0 sm:pl-7 sm:pt-0">
          <div><div className="text-2xl font-semibold">{todayCount}</div><div className="mt-1 text-[10px] text-white/50">Today&apos;s posts</div></div>
          <div><div className="text-2xl font-semibold">{convoCount}</div><div className="mt-1 text-[10px] text-white/50">Conversations</div></div>
          <div><div className="text-2xl font-semibold">{percent}%</div><div className="mt-1 text-[10px] text-white/50">Profile ready</div></div>
        </div>
      </section>

      <section>
        <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
          <div><p className="text-[10px] font-bold tracking-[.2em] text-[#779083]">YOUR TOOLKIT</p><h2 className="mt-1 text-xl font-semibold tracking-tight text-[#1b3028]">Three ways to move forward</h2></div>
          <span className="text-xs text-[#89968f]">Everything in one workspace</span>
        </div>
        <div className="grid gap-4 xl:grid-cols-3">
          {cards.map((card) => (
            <article key={card.number} className="group flex min-h-[300px] flex-col rounded-[22px] border border-[#e5ebe7] bg-white p-5 shadow-[0_3px_14px_rgba(26,52,40,.035)] transition duration-200 hover:-translate-y-1 hover:shadow-[0_16px_35px_rgba(26,52,40,.09)] sm:p-6">
              <div className="flex items-start justify-between">
                <span className={`flex h-11 w-11 items-center justify-center rounded-2xl text-xl ${card.tint} ${card.iconColor}`}>{card.icon}</span>
                <span className="text-[11px] font-semibold tracking-[.15em] text-[#a2ada6]">{card.number}</span>
              </div>
              <p className="mt-5 text-[9px] font-bold tracking-[.2em] text-[#87978e]">{card.kicker}</p>
              <h3 className="mt-1 text-[19px] font-semibold tracking-tight text-[#1c3028]">{card.title}</h3>
              <p className="mt-2 min-h-[60px] text-[13px] leading-[1.65] text-[#75837b]">{card.description}</p>
              <div className="mt-4 flex items-center justify-between rounded-xl bg-[#f6f8f6] px-4 py-3">
                <div><div className="text-xl font-semibold tracking-tight text-[#20392d]">{card.metric}</div><div className="mt-0.5 text-[10px] text-[#87938c]">{card.metricLabel}</div></div>
                <span className="text-lg text-[#9aa79f]">↗</span>
              </div>
              <div className="mt-auto flex flex-wrap items-center gap-x-4 gap-y-2 pt-5">
                <Link href={card.href} className="inline-flex items-center gap-2 rounded-lg bg-[#173b2e] px-3.5 py-2.5 text-[11px] font-semibold text-white transition hover:bg-[#285b45]">{card.action} <span>→</span></Link>
                {card.links.map((link) => <Link key={link.href} href={link.href} className="text-[11px] font-medium text-[#718278] hover:text-[#1d5c40]">{link.label}</Link>)}
              </div>
            </article>
          ))}
        </div>
      </section>

      <section className="grid gap-4 lg:grid-cols-[1.2fr_.8fr]">
        <div className="rounded-[22px] border border-[#e5ebe7] bg-white p-5 sm:p-6">
          <div className="flex items-center justify-between gap-3"><div><p className="text-[10px] font-bold tracking-[.18em] text-[#87978e]">GET YOUR FOUNDATION RIGHT</p><h2 className="mt-1 text-lg font-semibold text-[#1c3028]">Profile completeness</h2></div><span className="rounded-full bg-[#eaf4ed] px-3 py-1.5 text-xs font-bold text-[#32694d]">{percent}%</span></div>
          <div className="mt-5 h-2 overflow-hidden rounded-full bg-[#edf1ee]"><div className="h-full rounded-full bg-[#438564] transition-all" style={{ width: `${percent}%` }} /></div>
          <div className="mt-4 grid gap-x-5 gap-y-2 sm:grid-cols-2">{checks.map((check) => <div key={check.label} className="flex items-center gap-2 text-xs"><span className={check.done ? "text-[#3d8a60]" : "text-[#b2bcb5]"}>{check.done ? "✓" : "○"}</span><span className={check.done ? "text-[#42574b]" : "text-[#89958e]"}>{check.label}</span></div>)}</div>
          <Link href="/profile" className="mt-5 inline-flex text-xs font-semibold text-[#2c704d] hover:text-[#173b2e]">Review your profile <span className="ml-2">→</span></Link>
        </div>
        <div className="rounded-[22px] border border-[#e5ebe7] bg-white p-5 sm:p-6">
          <p className="text-[10px] font-bold tracking-[.18em] text-[#87978e]">RECENT ACTIVITY</p><h2 className="mt-1 text-lg font-semibold text-[#1c3028]">Your momentum</h2>
          <div className="mt-5 space-y-4">
            <div className="flex items-center gap-3"><span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#e8f3ed] text-[#286348]">✳</span><div className="min-w-0 flex-1"><p className="text-xs font-semibold text-[#34483d]">LinkedIn content</p><p className="mt-0.5 text-[10px] text-[#89958e]">{todayCount} post options generated today</p></div><Link href="/today" className="text-[10px] font-semibold text-[#367451]">View</Link></div>
            <div className="flex items-center gap-3"><span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#fbf0e5] text-[#9a6332]">◎</span><div className="min-w-0 flex-1"><p className="text-xs font-semibold text-[#34483d]">Professional network</p><p className="mt-0.5 text-[10px] text-[#89958e]">{convoCount} conversations tracked</p></div><Link href="/outreach" className="text-[10px] font-semibold text-[#367451]">View</Link></div>
            {audit ? <div className="flex items-center gap-3"><span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#eef0fa] text-[#515c9a]">↗</span><div className="min-w-0 flex-1"><p className="text-xs font-semibold text-[#34483d]">LinkedIn profile review</p><p className="mt-0.5 text-[10px] text-[#89958e]">{audit.posts_count} posts reviewed · {new Date(audit.uploaded_at).toLocaleDateString("en-IN")}</p></div><Link href="/linkedin" className="text-[10px] font-semibold text-[#367451]">View</Link></div> : <div className="flex items-center gap-3"><span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#eef0fa] text-[#515c9a]">↗</span><div className="min-w-0 flex-1"><p className="text-xs font-semibold text-[#34483d]">LinkedIn profile review</p><p className="mt-0.5 text-[10px] text-[#89958e]">Import your LinkedIn data to get started</p></div><Link href="/linkedin" className="text-[10px] font-semibold text-[#367451]">Start</Link></div>}
          </div>
        </div>
      </section>
      <p className="pb-3 text-center text-[10px] text-[#a1aaa4]">Built to help Customer Success professionals take their next career step.</p>
    </div>
  );
}
