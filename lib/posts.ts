import { sql } from "./db";
import type { CodeChecks } from "./quality";
import type { PostTimeSuggestion } from "./posting-time";
import type { Review } from "@/prompts/posts";

export interface PostView {
  id: string;
  topic: string | null;
  pillar: string | null;
  pillar_name: string | null;
  format: string | null;
  skills_shown: string[];
  body: string;
  final_body: string | null;
  is_best_pick: boolean;
  best_pick_reason: string | null;
  quality: { code?: CodeChecks; review?: Review["reviews"][number] | null; time?: PostTimeSuggestion; mode?: "starter" | "personal"; personalize_tip?: string | null; ps_line?: string | null; ps_default?: boolean; ps_used?: boolean } | null;
  suggested_time: string | null;
  backup_time: string | null;
  status: "draft" | "published" | "skipped";
  linkedin_url: string | null;
  published_at: string | null;
  created_at: string;
}

/** The newest run started today (IST), whatever its status, so the page can show progress or errors. */
export async function latestRunToday(userId: string): Promise<{ id: string; status: string; error: string | null; run_at: string } | null> {
  const [r] = await sql`
    select id, status, error, run_at from generation_runs
    where user_id = ${userId} and (run_at at time zone 'Asia/Kolkata')::date = (now() at time zone 'Asia/Kolkata')::date
    order by run_at desc limit 1`;
  if (!r) return null;
  // A run stuck "running" for over 6 minutes was cut off by the platform time limit.
  const stale = r.status === "running" && Date.now() - new Date(r.run_at).getTime() > 6 * 60_000;
  return { id: r.id, status: stale ? "failed" : r.status, error: stale ? "The run took too long and was stopped. Try again." : r.error, run_at: new Date(r.run_at).toISOString() };
}

/** The latest run created today (IST), best pick first. */
export async function todaysPosts(userId: string): Promise<{ runAt: string | null; posts: PostView[] }> {
  const [run] = await sql`
    select id, run_at from generation_runs
    where user_id = ${userId} and status = 'done' and (run_at at time zone 'Asia/Kolkata')::date = (now() at time zone 'Asia/Kolkata')::date
    order by run_at desc limit 1`;
  if (!run) return { runAt: null, posts: [] };
  const posts = (await sql`
    select p.*, pl.name as pillar_name from posts p left join pillars pl on pl.key = p.pillar
    where p.run_id = ${run.id} and p.user_id = ${userId}
    order by p.is_best_pick desc, p.created_at asc`) as PostView[];
  return { runAt: String(run.run_at), posts: posts.map(norm) };
}

export async function recentPosts(userId: string, days = 60) {
  const rows = await sql`
    select p.*, pl.name as pillar_name,
      (select row_to_json(m) from (select impressions, reactions, comments, relevant_comments, profile_visits, recruiter_messages, recorded_at
         from post_metrics where post_id = p.id order by recorded_at desc limit 1) m) as metrics
    from posts p left join pillars pl on pl.key = p.pillar
    where p.user_id = ${userId} and p.created_at > now() - make_interval(days => ${days}::int)
    order by p.created_at desc`;
  return rows.map((r) => ({ ...norm(r as PostView), metrics: r.metrics as Record<string, number | null> | null }));
}

const norm = (p: PostView): PostView => ({
  ...p,
  suggested_time: p.suggested_time ? new Date(p.suggested_time).toISOString() : null,
  backup_time: p.backup_time ? new Date(p.backup_time).toISOString() : null,
  published_at: p.published_at ? new Date(p.published_at).toISOString() : null,
  created_at: new Date(p.created_at).toISOString(),
});
