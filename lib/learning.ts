/**
 * Daily learning loop (PRD 4.10). Learning means updating stored weights, not training a model.
 * Career signals (recruiter messages, profile visits) count far more than likes.
 */
import { localHourOf, hourKey, type Audience } from "./posting-time";

export interface Metrics {
  impressions?: number | null;
  reactions?: number | null;
  comments?: number | null;
  relevant_comments?: number | null;
  profile_visits?: number | null;
  recruiter_messages?: number | null;
}

export function scorePost(m: Metrics): number {
  const n = (v?: number | null) => (typeof v === "number" && v > 0 ? v : 0);
  return n(m.recruiter_messages) * 10 + n(m.relevant_comments) * 2 + n(m.profile_visits) * 0.5 + n(m.comments) * 0.5 + n(m.reactions) * 0.1 + n(m.impressions) / 500;
}

export interface PublishedPost {
  pillar: string | null;
  format: string | null;
  hook_type: string | null;
  published_at: string;
  metrics: Metrics | null;
}

export interface PickedPost {
  pillar: string | null;
  format: string | null;
  picked: boolean; // he published or copied it
}

export type WeightRow = { dimension: string; key: string; weight: number; samples: number };

/**
 * Weight per value = 1 + half its relative lift over his average, clamped to 0.5–2.
 * Picks (what he chose to publish) add a small nudge even before any metrics exist.
 */
export function computeWeights(published: PublishedPost[], picks: PickedPost[], audience: Audience): WeightRow[] {
  const groups = new Map<string, { dimension: string; key: string; scores: number[] }>();
  const add = (dimension: string, key: string | null, score: number) => {
    if (!key) return;
    const id = `${dimension}|${key}`;
    const g = groups.get(id) ?? { dimension, key, scores: [] };
    g.scores.push(score);
    groups.set(id, g);
  };
  const withMetrics = published.filter((p) => p.metrics);
  const scores = withMetrics.map((p) => scorePost(p.metrics!));
  const mean = scores.length ? scores.reduce((a, b) => a + b, 0) / scores.length : 0;

  withMetrics.forEach((p, i) => {
    add("pillar", p.pillar, scores[i]);
    add("format", p.format, scores[i]);
    add("hook", p.hook_type, scores[i]);
    add("post_hour", hourKey(audience, localHourOf(p.published_at, audience)), scores[i]);
  });

  const rows: WeightRow[] = [];
  for (const g of groups.values()) {
    const avg = g.scores.reduce((a, b) => a + b, 0) / g.scores.length;
    const lift = mean > 0 ? avg / mean - 1 : 0;
    rows.push({ dimension: g.dimension, key: g.key, weight: clamp(1 + lift * 0.5, 0.5, 2), samples: g.scores.length });
  }

  // Preference nudge from picks: +0.03 per pick, -0.01 per skip, capped at ±0.3.
  const nudge = new Map<string, number>();
  for (const p of picks) {
    for (const [dim, key] of [["pillar", p.pillar], ["format", p.format]] as const) {
      if (!key) continue;
      const id = `${dim}|${key}`;
      nudge.set(id, (nudge.get(id) ?? 0) + (p.picked ? 0.03 : -0.01));
    }
  }
  for (const [id, n] of nudge) {
    const [dimension, key] = id.split("|");
    const row = rows.find((r) => r.dimension === dimension && r.key === key);
    const delta = clamp(n, -0.3, 0.3);
    if (row) row.weight = clamp(row.weight + delta, 0.5, 2);
    else rows.push({ dimension, key, weight: clamp(1 + delta, 0.5, 2), samples: 0 });
  }
  return rows.map((r) => ({ ...r, weight: Math.round(r.weight * 1000) / 1000 }));
}

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
