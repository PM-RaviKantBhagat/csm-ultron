/** Pick today's pillars so the weekly mix stays close to the target shares (PRD 4.4 step 3, 4.6). */

export interface Pillar {
  key: string;
  name: string;
  target_share: number;
}

/**
 * Returns `n` distinct pillars, most under-represented first.
 * recentCounts: how many best-pick or published posts per pillar in the last 14 days.
 * weights: learned multipliers (1 = neutral); a pillar that works for him gets picked a bit more often.
 */
export function choosePillars(pillars: Pillar[], recentCounts: Record<string, number>, weights: Record<string, number> = {}, n = 3): Pillar[] {
  const total = Object.values(recentCounts).reduce((a, b) => a + b, 0);
  const scored = pillars.map((p) => {
    const want = p.target_share * (weights[p.key] ?? 1);
    const have = total ? (recentCounts[p.key] ?? 0) / total : 0;
    return { p, deficit: want - have };
  });
  scored.sort((a, b) => b.deficit - a.deficit || b.p.target_share - a.p.target_share);
  return scored.slice(0, n).map((s) => s.p);
}
