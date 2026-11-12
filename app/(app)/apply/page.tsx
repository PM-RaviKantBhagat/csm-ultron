import Link from "next/link";
import { requireUser } from "@/lib/auth/server";
import { sql } from "@/lib/db";
import ApplyForm from "./ApplyForm";

// Three AI steps (fit, CV, cover letter) on the free tier can take up to a couple of minutes.
export const maxDuration = 300;

const VERDICT: Record<string, string> = { strong: "Strong fit", good: "Good fit", stretch: "Stretch", poor: "Poor fit" };

export default async function ApplyPage() {
  const user = await requireUser();
  const [[p], apps] = await Promise.all([
    sql`select cv_imported_at, cv_text is not null as has_cv from profiles where user_id = ${user.id}`,
    sql`select id, company, job_title, status, created_at, fit->>'verdict' as verdict, (fit->>'score')::int as score from applications where user_id = ${user.id} order by created_at desc limit 50`,
  ]);
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold">Apply for a job</h1>
        <p className="mt-1 text-muted">Add a job and get an honest fit check, a CV tailored to it, and a cover letter. Nothing is invented: the CV only rewords and reorders your real experience.</p>
      </div>
      <ApplyForm hasSavedCv={!!p?.has_cv} savedAt={p?.cv_imported_at ? new Date(p.cv_imported_at).toISOString() : null} />
      <section className="space-y-2">
        <h2 className="font-semibold">Your applications</h2>
        {apps.length === 0 && <p className="text-sm text-muted">None yet.</p>}
        <ul className="space-y-2">
          {apps.map((a) => (
            <li key={a.id}>
              <Link href={`/apply/${a.id}`} className="card flex flex-wrap items-center gap-x-4 gap-y-1 p-4 transition hover:border-accent">
                <span className="font-medium">{a.job_title ?? "Role"}</span>
                <span className="text-sm text-muted">{a.company ?? ""}</span>
                <span className="text-xs text-muted">{new Date(a.created_at).toLocaleDateString("en-IN", { day: "numeric", month: "short" })}</span>
                <span className={`ml-auto rounded-full px-2.5 py-0.5 text-xs ${a.verdict === "strong" || a.verdict === "good" ? "bg-accent-soft text-accent" : "bg-warn-soft text-warn"}`}>{VERDICT[a.verdict] ?? "—"} · {a.score ?? "–"}</span>
                <span className="text-xs text-muted">{String(a.status).replace("_", " ")}</span>
              </Link>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
