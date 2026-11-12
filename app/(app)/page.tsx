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
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold">Hi {firstName}</h1>
        <p className="mt-1 text-muted">{stories.length ? "Your profile feeds every post. More stories means better posts." : "Daily posts start right away as starter posts. Add your stories with Talk to Ultron, whenever you have 10 minutes, to make them personal."}</p>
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
      </section>

      <div className="grid gap-4 sm:grid-cols-2">
        <Link href="/interview" className="card block transition hover:border-accent">
          <h2 className="font-semibold">Talk to Ultron</h2>
          <p className="mt-1 text-sm text-muted">A short interview about your career. Speak or type; it asks follow-ups to get your numbers and stories.</p>
          <span className="mt-3 inline-block text-sm font-medium text-accent">Start a session →</span>
        </Link>
        <Link href="/linkedin" className="card block transition hover:border-accent">
          <h2 className="font-semibold">LinkedIn audit</h2>
          <p className="mt-1 text-sm text-muted">
            {audit ? `Last import: ${audit.posts_count} posts on ${new Date(audit.uploaded_at).toLocaleDateString("en-IN")}.` : "Upload your LinkedIn data export to see what worked and what to change."}
          </p>
          <span className="mt-3 inline-block text-sm font-medium text-accent">{audit ? "View audit →" : "Upload export →"}</span>
        </Link>
      </div>

      <Link href="/today" className="card block border-accent transition hover:bg-accent-soft">
        <h2 className="font-semibold">Today’s posts</h2>
        <p className="mt-1 text-sm text-muted">
          {todayCount > 0 ? `${todayCount} options ready. The best pick is at the top, with the best time to post.` : "Three options are written every morning around 6:30–7:30 am IST, or write them now."}
        </p>
        <span className="mt-3 inline-block text-sm font-medium text-accent">Open Today →</span>
      </Link>

      <Link href="/outreach" className="card block transition hover:border-accent">
        <div className="flex items-baseline justify-between gap-4">
          <h2 className="font-semibold">Recruiter conversations</h2>
          <span className={`rounded-full px-2.5 py-0.5 text-xs ${profile.open_to_work ? "bg-accent-soft text-accent" : "bg-warn-soft text-warn"}`}>{profile.open_to_work ? "Open to work: on" : "Open to work: off"}</span>
        </div>
        <p className="mt-1 text-sm text-muted">{convoCount ? `${convoCount} logged so far.` : "Draft messages to recruiters and hiring managers, reply to the ones who reach out, and log every conversation."}</p>
        <span className="mt-3 inline-block text-sm font-medium text-accent">Open Recruiters →</span>
      </Link>

      <div className="grid gap-4 sm:grid-cols-2">
        <Link href="/cv" className="card block transition hover:border-accent">
          <h2 className="font-semibold">Import your CV</h2>
          <p className="mt-1 text-sm text-muted">{profile.cv_imported_at ? `Imported ${new Date(profile.cv_imported_at).toLocaleDateString("en-IN")}. Posts use your real roles and numbers.` : "The fastest way to make posts personal: Ultron reads your roles, numbers and wins."}</p>
          <span className="mt-3 inline-block text-sm font-medium text-accent">{profile.cv_imported_at ? "Import again →" : "Import CV →"}</span>
        </Link>
        <Link href="/apply" className="card block transition hover:border-accent">
          <h2 className="font-semibold">Apply for a job</h2>
          <p className="mt-1 text-sm text-muted">Paste a job description: get an honest fit check, a tailored CV and a cover letter.</p>
          <span className="mt-3 inline-block text-sm font-medium text-accent">Tailor for a job →</span>
        </Link>
      </div>
    </div>
  );
}
