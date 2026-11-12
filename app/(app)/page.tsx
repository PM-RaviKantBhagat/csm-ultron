import Link from "next/link";
import { requireUser } from "@/lib/auth/server";
import { completeness, ensureProfile, listStories } from "@/lib/profile";
import { sql } from "@/lib/db";

export default async function Home() {
  const user = await requireUser();
  const profile = await ensureProfile(user.id, user.name);
  const stories = await listStories(user.id);
  const { checks, percent } = completeness(profile, stories.length);
  const [{ n: todayCount }] = await sql`select count(*)::int as n from posts p join generation_runs r on r.id = p.run_id where p.user_id = ${user.id} and (r.run_at at time zone 'Asia/Kolkata')::date = (now() at time zone 'Asia/Kolkata')::date`;
  const [{ n: convoCount }] = await sql`select count(*)::int as n from recruiter_conversations where user_id = ${user.id}`;
  const [audit] = await sql`select uploaded_at, posts_count, status from linkedin_imports where user_id = ${user.id} order by uploaded_at desc limit 1`;
  const firstName = (profile.name || user.name || "there").split(" ")[0];

  const cards = [
    { no: "01", title: "Content Studio", subtitle: "CREATE & PUBLISH", desc: "Turn your Customer Success experience into clear, credible content that builds your professional voice.", value: String(todayCount), label: "post options today", href: "/today", cta: "Open Content Studio", icon: "✦", color: "purple" },
    { no: "02", title: "CV Builder", subtitle: "POSITION YOURSELF", desc: "Maintain one Master CV and create focused versions for the roles you want to land.", value: profile.cv_imported_at ? "READY" : "START", label: profile.cv_imported_at ? "Master CV imported" : "Add your Master CV", href: "/cv", cta: "Open CV Builder", icon: "▤", color: "blue" },
    { no: "03", title: "Network Assistant", subtitle: "BUILD CONNECTIONS", desc: "Keep recruiter conversations organized and grow meaningful relationships in Customer Success.", value: String(convoCount), label: "conversations tracked", href: "/outreach", cta: "Open Network Assistant", icon: "◎", color: "orange" },
  ];

  return <div className="space-y-6">
    <section className="flex flex-wrap items-end justify-between gap-4">
      <div><div className="mb-2 text-[10px] font-bold tracking-[.19em] text-[#9a78d6]">YOUR CUSTOMER SUCCESS CAREER</div><h1 className="text-[27px] font-bold tracking-tight text-[#252431] sm:text-[32px]">Welcome back, {firstName} <span className="text-[#8a48ed]">✦</span></h1><p className="mt-1.5 text-[13px] text-[#8b8998]">Your career workspace. Everything you need for your next move.</p></div>
      <Link href="/profile" className="rounded-xl border border-[#e8e6ef] bg-white px-4 py-2.5 text-[11px] font-semibold text-[#6c42c4] shadow-sm transition hover:border-[#cdb8f6]">Edit your profile ↗</Link>
    </section>

    <section className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
      <Metric title="Content generated today" value={todayCount} icon="✦" tint="purple" note="Post options ready" />
      <Metric title="Network conversations" value={convoCount} icon="◎" tint="orange" note="Recruiter conversations" />
      <Metric title="Profile readiness" value={percent + "%"} icon="◉" tint="blue" note="Based on your profile details" />
      <Metric title="Master CV" value={profile.cv_imported_at ? "Ready" : "Pending"} icon="▤" tint="green" note={profile.cv_imported_at ? "CV added to workspace" : "Upload your CV to begin"} />
    </section>

    <section className="grid gap-4 xl:grid-cols-[minmax(0,1.65fr)_minmax(260px,.75fr)]">
      <div className="rounded-[20px] border border-[#eceaf2] bg-white p-5 shadow-[0_3px_14px_rgba(42,29,77,.035)] sm:p-6">
        <div className="mb-4 flex items-center justify-between gap-3"><div><div className="text-[10px] font-bold tracking-[.16em] text-[#9a78d6]">YOUR WORKSPACE</div><h2 className="mt-1 text-[17px] font-bold text-[#292735]">Pick up where you left off</h2></div><span className="rounded-full bg-[#f4efff] px-3 py-1.5 text-[10px] font-semibold text-[#8050d2]">3 core tools</span></div>
        <div className="grid gap-3 lg:grid-cols-3">
          {cards.map((card) => <article key={card.no} className="group flex min-h-[250px] flex-col rounded-2xl border border-[#eeedf3] bg-white p-4 transition duration-200 hover:-translate-y-1 hover:border-[#d7c5fa] hover:shadow-[0_12px_30px_rgba(96,55,167,.09)]">
            <div className="flex items-center justify-between"><span className={`flex h-10 w-10 items-center justify-center rounded-xl text-lg ${card.color === "purple" ? "bg-[#f1eaff] text-[#8245ed]" : card.color === "blue" ? "bg-[#eaf4ff] text-[#3c91df]" : "bg-[#fff0e8] text-[#e58b52]"}`}>{card.icon}</span><span className="text-[10px] font-semibold tracking-wider text-[#c1bfca]">{card.no}</span></div>
            <div className="mt-4 text-[9px] font-bold tracking-[.16em] text-[#aaa7b5]">{card.subtitle}</div><h3 className="mt-1 text-[15px] font-bold text-[#2c2a38]">{card.title}</h3><p className="mt-2 flex-1 text-[11px] leading-[1.65] text-[#898796]">{card.desc}</p>
            <div className="mt-4 rounded-xl bg-[#f8f7fb] px-3 py-2.5"><div className="text-lg font-bold text-[#33313f]">{card.value}</div><div className="text-[9px] text-[#9996a4]">{card.label}</div></div>
            <Link href={card.href} className="mt-3 inline-flex items-center justify-between rounded-lg bg-[#f1eaff] px-3 py-2.5 text-[10px] font-bold text-[#7139d4] transition group-hover:bg-[#8245ed] group-hover:text-white">{card.cta}<span>→</span></Link>
          </article>)}
        </div>
      </div>
      <div className="space-y-4">
        <div className="rounded-[20px] border border-[#eceaf2] bg-white p-5 shadow-[0_3px_14px_rgba(42,29,77,.035)]">
          <div className="flex items-center justify-between"><div><div className="text-[10px] font-bold tracking-[.15em] text-[#9a78d6]">PROFILE HEALTH</div><h2 className="mt-1 text-[16px] font-bold text-[#292735]">You&apos;re making progress</h2></div><span className="text-2xl font-extrabold text-[#8144ed]">{percent}</span></div>
          <div className="mt-4 h-2 overflow-hidden rounded-full bg-[#eeeaf5]"><div className="h-full rounded-full bg-gradient-to-r from-[#b28af9] to-[#7438e7]" style={{width:`${percent}%`}} /></div>
          <div className="mt-1 flex justify-between text-[9px] text-[#aaa7b4]"><span>Getting started</span><span>100%</span></div>
          <div className="mt-4 space-y-2">{checks.slice(0,4).map((check) => <div key={check.label} className="flex items-center gap-2 text-[11px]"><span className={check.done ? "text-[#38ad72]" : "text-[#c5c2ce]"}>{check.done ? "✓" : "○"}</span><span className="text-[#747281]">{check.label}</span></div>)}</div>
          <Link href="/profile" className="mt-4 inline-flex text-[10px] font-bold text-[#7840dc]">Improve your profile →</Link>
        </div>
        <div className="rounded-[20px] border border-[#eceaf2] bg-white p-5 shadow-[0_3px_14px_rgba(42,29,77,.035)]">
          <div className="text-[10px] font-bold tracking-[.15em] text-[#9a78d6]">RECENT ACTIVITY</div><h2 className="mt-1 text-[16px] font-bold text-[#292735]">Your momentum</h2>
          <div className="mt-4 space-y-3">
            <Activity icon="✦" title="Content Studio" detail={todayCount + " post options generated today"} href="/today" />
            <Activity icon="◎" title="Network Assistant" detail={convoCount + " conversations tracked"} href="/outreach" />
            <Activity icon="↗" title="LinkedIn audit" detail={audit ? audit.posts_count + " posts reviewed" : "Import your LinkedIn data"} href="/linkedin" />
          </div>
        </div>
      </div>
    </section>
    <p className="pb-2 text-center text-[10px] text-[#b0adba]">A clearer story. Stronger connections. Your next Customer Success role.</p>
  </div>;
}

function Metric({title,value,icon,tint,note}:{title:string;value:string|number;icon:string;tint:string;note:string}) {
  const tones:Record<string,string>={purple:"bg-[#f1eaff] text-[#8145eb]",blue:"bg-[#eaf4ff] text-[#3b91dd]",orange:"bg-[#fff0e8] text-[#e58b52]",green:"bg-[#e9f8f0] text-[#36a66e]"};
  return <div className="rounded-[17px] border border-[#eceaf2] bg-white p-4 shadow-[0_3px_14px_rgba(42,29,77,.03)]"><div className="flex items-center justify-between"><span className="text-[10px] font-medium text-[#93919f]">{title}</span><span className={`flex h-8 w-8 items-center justify-center rounded-xl text-sm ${tones[tint]}`}>{icon}</span></div><div className="mt-3 text-[25px] font-bold tracking-tight text-[#292735]">{value}</div><div className="mt-0.5 text-[9px] text-[#aaa7b4]">{note}</div></div>;
}
function Activity({icon,title,detail,href}:{icon:string;title:string;detail:string;href:string}) {
  return <Link href={href} className="flex items-center gap-3 rounded-xl p-2 transition hover:bg-[#faf8ff]"><span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#f1eaff] text-sm text-[#8245ed]">{icon}</span><span className="min-w-0 flex-1"><span className="block text-[11px] font-semibold text-[#454351]">{title}</span><span className="block truncate text-[9px] text-[#a09daa]">{detail}</span></span><span className="text-xs text-[#aaa7b4]">→</span></Link>;
}
