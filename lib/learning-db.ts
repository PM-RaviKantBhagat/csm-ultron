import { sql } from "./db";
import { computeWeights, type Metrics } from "./learning";
import type { Audience } from "./posting-time";

/** Recompute and store this user's weights from his picks and results (PRD 4.10). */
export async function refreshWeights(userId: string, audience: Audience) {
  const published = await sql`
    select p.pillar, p.format, p.hook_type, p.published_at,
      (select row_to_json(m) from (select impressions, reactions, comments, relevant_comments, profile_visits, recruiter_messages
         from post_metrics where post_id = p.id order by recorded_at desc limit 1) m) as metrics
    from posts p
    where p.user_id = ${userId} and p.status = 'published' and p.published_at > now() - interval '90 days'`;
  const picks = await sql`
    select p.pillar, p.format,
      exists (select 1 from post_events e where e.post_id = p.id and e.event in ('published','copied')) as picked
    from posts p
    where p.user_id = ${userId} and p.created_at > now() - interval '30 days' and p.created_at < now() - interval '20 hours'`;
  const rows = computeWeights(
    published.map((p) => ({ ...p, published_at: new Date(p.published_at).toISOString(), metrics: p.metrics as Metrics | null })) as any,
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
