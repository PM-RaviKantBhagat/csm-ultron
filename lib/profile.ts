import { sql } from "./db";
import type { Extracted } from "@/prompts/interview";

export interface Profile {
  user_id: string;
  name: string | null;
  title: string | null;
  years_exp: number | null;
  location: string | null;
  target_roles: string[];
  target_countries: string[];
  career_history: { company: string; role: string; years: string; notes: string }[];
  achievements: { text: string; metric?: string | null }[];
  opinions: string[];
  avoid_topics: string[];
  banned_names: string[];
  style_prefs: { emoji: boolean; max_hashtags: number; min_words: number; max_words: number; content_style?: "balanced" | "leadership" | "checklist" | "starter" | "open_to_work" };
  primary_audience: "IN" | "UK" | "US";
  open_to_work: boolean;
  availability: import("./open-to-work").Availability;
  style_notes: string[];
  linkedin_sub: string | null;
  cv_text: string | null;
  cv_imported_at: string | null;
}

export interface Story {
  id: string;
  title: string;
  body: string;
  tags: string[];
  source: string;
  times_used: number;
  created_at: string;
}

export async function getProfile(userId: string): Promise<Profile | null> {
  const rows = await sql`select * from profiles where user_id = ${userId}`;
  return (rows[0] as Profile) ?? null;
}

export async function ensureProfile(userId: string, name: string): Promise<Profile> {
  await sql`insert into profiles (user_id, name) values (${userId}, ${name || null}) on conflict (user_id) do nothing`;
  return (await getProfile(userId))!;
}

export async function listStories(userId: string): Promise<Story[]> {
  return (await sql`select id, title, body, tags, source, times_used, created_at from stories where user_id = ${userId} order by created_at desc`) as Story[];
}

/** How complete the profile is, for the dashboard. */
export function completeness(p: Profile | null, storyCount: number) {
  const checks = [
    { label: "Name and title", done: !!(p?.name && p?.title) },
    { label: "Target roles", done: (p?.target_roles?.length ?? 0) > 0 },
    { label: "Career history", done: (p?.career_history?.length ?? 0) > 0 },
    { label: "Achievements with numbers", done: (p?.achievements?.length ?? 0) >= 3 },
    { label: "At least 10 work stories", done: storyCount >= 10 },
    { label: "Opinions", done: (p?.opinions?.length ?? 0) >= 2 },
  ];
  return { checks, percent: Math.round((checks.filter((c) => c.done).length / checks.length) * 100) };
}

/** Merge approved interview results into the profile and story bank, without losing what is already there. */
export async function applyExtracted(userId: string, x: Extracted, source: "interview" | "cv" = "interview") {
  const p = (await getProfile(userId))!;
  const uniq = <T,>(arr: T[], key: (t: T) => string) => {
    const seen = new Set<string>();
    return arr.filter((a) => {
      const k = key(a).trim().toLowerCase();
      if (!k || seen.has(k)) return false;
      seen.add(k);
      return true;
    });
  };
  // A newly approved Master CV is the source of truth for CV-derived career facts.
  // Interview-derived information continues to merge so it is not discarded.
  const replacingCv = source === "cv";
  const career = replacingCv ? uniq(x.profile.career_history, (c) => `${c.company}|${c.role}`) : uniq([...(p.career_history ?? []), ...x.profile.career_history], (c) => `${c.company}|${c.role}`);
  const achievements = replacingCv ? uniq(x.profile.achievements, (a) => a.text) : uniq([...(p.achievements ?? []), ...x.profile.achievements], (a) => a.text);
  const opinions = replacingCv ? uniq(x.profile.opinions, (s) => s) : uniq([...(p.opinions ?? []), ...x.profile.opinions], (s) => s);
  const roles = replacingCv ? uniq(x.profile.target_roles, (s) => s) : uniq([...(p.target_roles ?? []), ...x.profile.target_roles], (s) => s);
  const avoid = replacingCv ? uniq(x.profile.avoid_topics, (s) => s) : uniq([...(p.avoid_topics ?? []), ...x.profile.avoid_topics], (s) => s);
  const banned = replacingCv ? uniq(x.profile.banned_names, (s) => s) : uniq([...(p.banned_names ?? []), ...x.profile.banned_names], (s) => s);

  await sql`
    update profiles set
      name = coalesce(${x.profile.name ?? null}, name),
      title = case when ${replacingCv} then ${x.profile.title ?? null} else coalesce(${x.profile.title ?? null}, title) end,
      years_exp = case when ${replacingCv} then ${x.profile.years_exp ?? null} else coalesce(${x.profile.years_exp ?? null}, years_exp) end,
      location = coalesce(${x.profile.location ?? null}, location),
      target_roles = ${roles},
      career_history = ${JSON.stringify(career)}::jsonb,
      achievements = ${JSON.stringify(achievements)}::jsonb,
      opinions = ${JSON.stringify(opinions)}::jsonb,
      avoid_topics = ${avoid},
      banned_names = ${banned},
      updated_at = now()
    where user_id = ${userId}`;

  if (source === "cv") await sql`delete from stories where user_id = ${userId} and source = 'cv'`;
  for (const s of x.stories) {
    if (!s.body.trim()) continue;
    await sql`insert into stories (user_id, title, body, tags, source) values (${userId}, ${s.title}, ${s.body}, ${s.tags}, ${source})`;
  }
}
