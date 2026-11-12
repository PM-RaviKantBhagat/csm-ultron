import { sql } from "./db";
import { computeWeights, scorePost, type Metrics } from "./learning";
import type { Audience } from "./posting-time";

/** Recompute and store this user's weights from his picks and results (PRD 4.10). */
export async function refreshWeights(userId: string, audience: Audience) {
  const published = await sql`
    select p.pillar, p.format, p.hook_type, p.published_at,
      (select row_to_json(m) from (select impressions, reactions, comments, relevant_comments, profile_visits, recruiter_messages
         from post_metrics where post_id = p.id order by recorded_at desc limit 1) m) as metrics,
      (select count(*)::int from recruiter_conversations c where c.source_post_id = p.id and c.user_id = p.user_id) as convos
    from posts p
    where p.user_id = ${userId} and p.status = 'published' and p.published_at > now() - interval '90 days'`;
  const picks = await sql`
    select p.pillar, p.format,
      exists (select 1 from post_events e where e.post_id = p.id and e.event in ('published','copied')) as picked
    from posts p
    where p.user_id = ${userId} and p.created_at > now() - interval '30 days' and p.created_at < now() - interval '20 hours'`;
  const rows = computeWeights(
    published.map((p) => ({ ...p, published_at: new Date(p.published_at).toISOString(), metrics: withConversations(p.metrics as Metrics | null, p.convos) })) as any,
    picks as any,
    audience,
  );
  for (const r of rows) {
    await sql`
      insert into learning_weights (user_id, dimension, key, weight, samples, updated_at)
      values (${userId}, ${r.dimension}, ${r.key}, ${r.weight}, ${r.samples}, now())
      on conflict (user_id, dimension, key) do update set weight = excluded.weight, samples = excluded.samples, updated_at = now()`;
  }
  return rows.length;
}

/** Weights grouped by dimension: {pillar: {key: weight}, post_hour_full: {key: {weight, samples}}}. */
export async function loadWeights(userId: string) {
  const rows = await sql`select dimension, key, weight::float as weight, samples from learning_weights where user_id = ${userId}`;
  const out: Record<string, Record<string, any>> = {};
  for (const r of rows) {
    (out[r.dimension] ??= {})[r.key] = r.weight;
    if (r.dimension === "post_hour") (out.post_hour_full ??= {})[r.key] = { weight: r.weight, samples: r.samples };
  }
  return out;
}

/** A logged recruiter conversation that came from a post counts as a recruiter message on that post. */
export function withConversations(m: Metrics | null, convos: number): Metrics | null {
  if (!convos) return m;
  return { ...(m ?? {}), recruiter_messages: Math.max(m?.recruiter_messages ?? 0, convos) };
}

/** Plain-English summary of what has worked, for the topic prompt. Empty until there is data. */
export async function whatWorked(userId: string): Promise<string> {
  const rows = await sql`select dimension, key, weight::float as weight, samples from learning_weights where user_id = ${userId} and dimension in ('pillar','format','hook') order by weight desc`;
  const up = rows.filter((r) => r.weight >= 1.05).slice(0, 4).map((r) => `${r.dimension} "${r.key}" (${r.weight.toFixed(2)}x)`);
  const down = rows.filter((r) => r.weight <= 0.95).slice(-3).map((r) => `${r.dimension} "${r.key}" (${r.weight.toFixed(2)}x)`);
  const [c] = await sql`select count(*)::int as n from recruiter_conversations where user_id = ${userId}`;
  if (!up.length && !down.length && !c?.n) return "";
  return [
    "WHAT HAS WORKED FOR HIM SO FAR (from his own post results and recruiter conversations; lean toward what works, keep variety):",
    up.length ? `- Doing better: ${up.join(", ")}` : "",
    down.length ? `- Doing worse: ${down.join(", ")}` : "",
    c?.n ? `- Recruiter conversations logged: ${c.n}` : "",
  ]
    .filter(Boolean)
    .join("\n");
}

/** His two best-performing published posts (by career-weighted score), as examples for new drafts. */
export async function bestPosts(userId: string): Promise<string[]> {
  const rows = await sql`
    select coalesce(p.final_body, p.body) as text,
      (select row_to_json(m) from (select impressions, reactions, comments, relevant_comments, profile_visits, recruiter_messages
         from post_metrics where post_id = p.id order by recorded_at desc limit 1) m) as metrics,
      (select count(*)::int from recruiter_conversations c where c.source_post_id = p.id) as convos
    from posts p where p.user_id = ${userId} and p.status = 'published' and p.published_at > now() - interval '120 days'`;
  return rows
    .map((r) => ({ text: r.text as string, score: scorePost(withConversations(r.metrics, r.convos) ?? {}) }))
    .filter((r) => r.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, 2)
    .map((r) => r.text);
}
