import { requireUser } from "@/lib/auth/server";
import { recentPosts } from "@/lib/posts";
import { loadWeights } from "@/lib/learning-db";
import { sql } from "@/lib/db";
import HistoryClient from "./HistoryClient";

export default async function HistoryPage() {
  const user = await requireUser();
  const [posts, weights, pillars] = await Promise.all([recentPosts(user.id), loadWeights(user.id), sql`select key, name from pillars`]);
  const pillarName = Object.fromEntries(pillars.map((p) => [p.key, p.name]));
  const learned = Object.entries(weights.pillar ?? {})
    .filter(([, w]) => Math.abs(Number(w) - 1) >= 0.05)
    .sort((a, b) => Number(b[1]) - Number(a[1]))
    .map(([k, w]) => ({ label: pillarName[k] ?? k, weight: Number(w) }));
  const published = posts.filter((p) => p.status === "published");
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold">History</h1>
        <p className="mt-1 text-muted">Every post from the last 60 days. For posts you published, add the numbers from LinkedIn after a day or two. Recruiter messages and profile visits count the most.</p>
      </div>
      <section className="card">
        <h2 className="font-semibold">What Ultron has learned so far</h2>
        {learned.length === 0 ? (
          <p className="mt-1 text-sm text-muted">Nothing yet. It starts learning once you publish posts and add their numbers. {published.length} published so far.</p>
        ) : (
          <ul className="mt-2 space-y-1 text-sm">
            {learned.map((l) => (
              <li key={l.label}>
                <span className={l.weight > 1 ? "text-accent" : "text-warn"}>{l.weight > 1 ? "▲ More" : "▼ Less"}</span> {l.label} <span className="text-muted">({l.weight.toFixed(2)}×)</span>
              </li>
            ))}
          </ul>
        )}
      </section>
      <HistoryClient posts={posts} />
    </div>
  );
}
