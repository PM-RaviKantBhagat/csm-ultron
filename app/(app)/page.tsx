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
  return (
    <div className="space-y-7">
      <div>
        <p className="text-sm font-medium text-accent">Your career growth workspace</p>
        <h1 className="mt-1 text-2xl font-semibold">Good morning, {firstName}</h1>
        <p className="mt-1 text-muted">Build your visibility, strengthen your CV and grow meaningful Customer Success connections.</p>
      </div>

      <section className="card">
        <div className="flex items-baseline justify-between gap-4">
          <h2 className="font-semibold">Profile setup</h2>
          <span className="text-sm text-muted">{percent}% done · {stories.length} stories</span>
        </div>
        <div className="mt-3 h-2 overflow-hidden rounded-full bg-line">
          <div className="h-full bg-accent" style={{ width: `${percent}%` }} />
        </div>
        <ul className="mt-4 grid gap-2 sm:grid-cols-2">
          {checks.map((c) => (
            <li key={c.label} className="flex items-center gap-2 text-sm">
              <span className={c.done ? "text-accent" : "text-muted"} aria-hidden>{c.done ? "●" : "○"}</span>
              <span className={c.done ? "" : "text-muted"}>{c.label}</span>
            </li>
          ))}
        </ul>
        <Link href="/profile" className="mt-4 inline-block text-sm font-medium text-accent">Complete your profile →</Link>
      </section>

      <section className="grid gap-4 lg:grid-cols-3">
        <div className="card flex flex-col">
          <div className="mb-3 flex items-center gap-2">
            <span className="rounded-lg bg-accent-soft px-2 py-1 text-accent" aria-hidden>✍</span>
            <h2 className="font-semibold">Content Studio</h2>
          </div>
          <p className="text-sm text-muted">Create useful, original LinkedIn content in your voice and learn what resonates with the Customer Success community.</p>
          <div className="mt-4 rounded-lg bg-bg p-3">
            <p className="text-2xl font-semibold">{todayCount}</p>
            <p className="text-xs text-muted">Post options ready today</p>
          </div>
          <div className="mt-auto flex flex-wrap gap-x-4 gap-y-2 pt-4 text-sm">
            <Link href="/today" className="font-medium text-accent">Today's posts →</Link>
            <Link href="/history" className="text-muted hover:text-ink">History</Link>
            <Link href="/linkedin" className="text-muted hover:text-ink">LinkedIn audit</Link>
            <Link href="/interview" className="text-muted hover:text-ink">Talk to Ultron</Link>
          </div>
          {audit && <p className="mt-3 text-xs text-muted">Last LinkedIn audit: {audit.posts_count} posts · {new Date(audit.uploaded_at).toLocaleDateString("en-IN")}</p>}
        </div>

        <div className="card flex flex-col">
          <div className="mb-3 flex items-center gap-2">
            <span className="rounded-lg bg-accent-soft px-2 py-1 text-accent" aria-hidden>▤</span>
            <h2 className="font-semibold">CV Builder</h2>
          </div>
          <p className="text-sm text-muted">Maintain your career history and tailor your CV to each Customer Success opportunity without starting from scratch.</p>
          <div className="mt-4 rounded-lg bg-bg p-3">
            <p className="text-sm font-medium">{profile.cv_imported_at ? "Master CV imported" : "Master CV not added yet"}</p>
            <p className="mt-1 text-xs text-muted">{profile.cv_imported_at ? `Last imported ${new Date(profile.cv_imported_at).toLocaleDateString("en-IN")}` : "Import a PDF or Word document to get started."}</p>
          </div>
          <div className="mt-auto flex flex-wrap gap-x-4 gap-y-2 pt-4 text-sm">
            <Link href="/cv" className="font-medium text-accent">Master CV →</Link>
            <Link href="/apply" className="text-muted hover:text-ink">Tailor for a job</Link>
          </div>
        </div>

        <div className="card flex flex-col">
          <div className="mb-3 flex items-center gap-2">
            <span className="rounded-lg bg-accent-soft px-2 py-1 text-accent" aria-hidden>◎</span>
            <h2 className="font-semibold">Network Assistant</h2>
          </div>
          <p className="text-sm text-muted">Prepare thoughtful outreach and keep track of conversations with recruiters, hiring managers and Customer Success leaders.</p>
          <div className="mt-4 rounded-lg bg-bg p-3">
            <p className="text-2xl font-semibold">{convoCount}</p>
            <p className="text-xs text-muted">Recruiter and professional conversations tracked</p>
          </div>
          <div className="mt-auto flex flex-wrap gap-x-4 gap-y-2 pt-4 text-sm">
            <Link href="/outreach" className="font-medium text-accent">Open Network Assistant →</Link>
          </div>
          <p className="mt-3 text-xs text-muted">CSM professional discovery and hiring-contact recommendations are planned enhancements.</p>
        </div>
      </section>
    </div>
  );
}
