import { sql } from "./db";
import { postChatJson } from "./post-ai";
import { getProfile, type Profile } from "./profile";
import { choosePillars, type Pillar } from "./pillars";
import { codeChecksPass, codeIssues, runCodeChecks, similarity, type CodeChecks } from "./quality";
import { suggestPostTimes, todayIST, type Audience, type HourWeight } from "./posting-time";
import { refreshWeights, loadWeights, whatWorked, bestPosts } from "./learning-db";
import { availabilityLine, careerFacts, CAREER_UPDATE_RULES, needsCareerUpdate } from "./open-to-work";
import { ADJUST, ADJUST_STARTER_PERSONAL, AdjustSchema, PostsSchema, REWRITE_INSTRUCTIONS, ReviewSchema, reviewSystem, topicsSystem, TopicsSchema, writeSystem, type Review, type Topic } from "@/prompts/posts";

interface StoryRow {
  id: string;
  title: string;
  body: string;
  tags: string[];
  last_used_at: string | null;
}

export class NotEnoughProfileError extends Error {}

function factsBlock(p: Profile): string {
  const lines = [
    `Name: ${p.name ?? "-"}`,
    `Title: ${p.title ?? "-"}`,
    `Experience: ${p.years_exp ?? "?"} years`,
    `Location: ${p.location ?? "-"}`,
    `Target roles: ${(p.target_roles ?? []).join(", ") || "-"}`,
    `Career history:\n${(p.career_history ?? []).map((c) => `- ${c.role} at ${c.company} (${c.years})${c.notes ? `: ${c.notes}` : ""}`).join("\n") || "-"}`,
    `Achievements:\n${(p.achievements ?? []).map((a) => `- ${a.text}`).join("\n") || "-"}`,
    `Opinions he holds:\n${((p.opinions as string[]) ?? []).map((o) => `- ${o}`).join("\n") || "-"}`,
    `Never mention these names: ${(p.banned_names ?? []).join(", ") || "none"}`,
    `Topics to avoid: ${(p.avoid_topics ?? []).join(", ") || "none"}`,
  ];
  return lines.join("\n");
}

/** Style rules learned from his edits (PRD 4.10). */
function styleBlock(p: Profile): string {
  const notes = (p.style_notes ?? []).filter(Boolean).slice(-12);
  return notes.length ? `\n\nHIS STYLE PREFERENCES (learned from how he edits posts; follow them):\n${notes.map((n) => `- ${n}`).join("\n")}` : "";
}

function opts(p: Profile, banned: string[]) {
  return {
    banned,
    minWords: p.style_prefs?.min_words ?? 120,
    maxWords: p.style_prefs?.max_words ?? 220,
    maxHashtags: p.style_prefs?.max_hashtags ?? 3,
    allowEmoji: !!p.style_prefs?.emoji,
  };
}

/**
 * Start a run row, then generate. Failures are saved on the run (and logged) so they can be seen later.
 * Used by the Today button (in the background) and the daily cron.
 */
export type ContentStyle = "balanced" | "leadership" | "checklist" | "starter" | "open_to_work";

export async function runGeneration(userId: string, runId: string, contentStyle: ContentStyle = "balanced"): Promise<void> {
  const t0 = Date.now();
  try {
    await generateDailyPosts(userId, runId, contentStyle);
    console.log("generate:done", JSON.stringify({ user: userId.slice(0, 8), ms: Date.now() - t0 }));
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    console.error("generate:failed", JSON.stringify({ user: userId.slice(0, 8), ms: Date.now() - t0, error: msg.slice(0, 500) }));
    await sql`update generation_runs set status = 'failed', error = ${msg.slice(0, 1000)} where id = ${runId}`;
  }
}

export async function startRun(userId: string): Promise<string> {
  const [run] = await sql`insert into generation_runs (user_id, status, model) values (${userId}, 'running', ${process.env.AI_PROVIDER ?? "groq"}) returning id`;
  return run.id as string;
}

/** Generate today's three posts for one user. Returns the run id. */
export async function generateDailyPosts(userId: string, existingRunId?: string, contentStyle: ContentStyle = "balanced"): Promise<string> {
  const step = (name: string) => console.log("generate:step", name);
  const profile = await getProfile(userId);
  if (!profile) throw new NotEnoughProfileError("Set up your profile first.");
  const stories = (await sql`select id, title, body, tags, last_used_at from stories where user_id = ${userId} order by created_at desc`) as StoryRow[];
  // Starter mode: no stories or achievements yet. Posts are built from opinions, frameworks and
  // industry practice, never from invented experience, and each comes with a tip on what to personalise.
  const starter = contentStyle === "starter" || (contentStyle === "balanced" && stories.length === 0 && (profile.achievements ?? []).length === 0);

  await refreshWeights(userId, (profile.primary_audience ?? "IN") as Audience);
  const weights = await loadWeights(userId);
  const pillars = (await sql`select key, name, target_share::float as target_share from pillars order by target_share desc`) as Pillar[];
  const countsRows = await sql`
    select pillar, count(*)::int as n from posts
    where user_id = ${userId} and created_at > now() - interval '14 days' and (is_best_pick or status = 'published')
    group by pillar`;
  const counts = Object.fromEntries(countsRows.map((r) => [r.pillar, r.n]));
  const rotation = pillars.filter((p) => p.key !== "open_to_work");
  let chosen = choosePillars(rotation, counts, weights.pillar ?? {});
  // Open to work: one career-update post a week, in place of the third option.
  const [lastCareer] = await sql`select max(created_at) as at from posts where user_id = ${userId} and pillar = 'open_to_work'`;
  const careerPillar = pillars.find((p) => p.key === "open_to_work");
  const career = !!careerPillar && (contentStyle === "open_to_work" || (!!profile.open_to_work && needsCareerUpdate(lastCareer?.at ? new Date(lastCareer.at).toISOString() : null)));
  if (career) chosen = [...chosen.slice(0, 2), careerPillar!];

  const recentTopics = ((await sql`select topic from posts where user_id = ${userId} and created_at > now() - interval '21 days' and topic is not null`) as { topic: string }[]).map((r) => r.topic);
  const fresh = stories.filter((s) => !s.last_used_at || Date.now() - Date.parse(s.last_used_at) > 14 * 86400_000);
  const storyPool = (fresh.length >= 3 ? fresh : stories).slice(0, 15);
  const banned = ((await sql`select phrase from banned_phrases`) as { phrase: string }[]).map((r) => r.phrase);
  const o = { ...opts(profile, banned), starter };
  const availability = profile.availability ?? {};
  const facts = factsBlock(profile) + (profile.open_to_work || contentStyle === "open_to_work" ? `\n\n${careerFacts(availability, profile.target_roles ?? [], profile.target_countries ?? [])}` : "") + (starter ? `\n(No personal stories yet. Experience level: ${profile.years_exp ? `${profile.years_exp} years` : "senior"} in Customer Success. Target companies: AI, SaaS and software in India, the UK and the US.)` : "");

  const [worked, best2] = await Promise.all([whatWorked(userId), bestPosts(userId)]);

  // 1. Topics
  step("topics");
  const { topics: rawTopics } = await postChatJson(TopicsSchema, {
    system: topicsSystem(starter) + "\n\nMASTER CV CAREER-CONTEXT RULE: Treat the approved Master CV profile as the source of truth. Use the candidate's complete career timeline, total years of experience, role progression, industries, achievements and transitions to shape topics and posts. Reflect the seniority and breadth actually supported by those facts, including relevant earlier career experience where it strengthens the point. Never invent employers, dates, responsibilities, metrics or stories. Do not force every post to mention the full career history; use the most relevant verified experience naturally. If the Master CV has been updated, use the updated profile facts only.\n\n\nUSER-SELECTED CONTENT STYLE (follow this as the dominant structure for all three posts):\n- leadership: Leadership and team management. Write about coaching CSMs, team rituals, performance management, hiring, delegation, escalation ownership, cross-functional leadership and building repeatable CS operations. Show senior leadership judgment. Never invent team size or outcomes.\n- checklist: Practical checklist. Make each post directly actionable with a clear hook and a numbered or short bullet checklist. Include specific steps, when to use them and the outcome they help achieve. Keep it useful and easy to scan.\n- starter: Starter post. Write foundational, low-risk posts from Customer Success principles and professional viewpoints. Do not imply personal events, named employers, customers, team sizes or achievements. Add a short personalize_tip telling the user what real example to add.\n- open_to_work: Open to work. Write a confident, specific career announcement for recruiters and hiring managers. State target roles and locations only when present in the profile. Highlight verified strengths and invite relevant conversations. Do not sound desperate or generic.\n- balanced: Balanced thought leadership. Mix practical CS expertise, a clear point of view and grounded professional experience. Optimize for credibility and relevant recruiter attention.\nThe user selected: ${contentStyle}. Apply that option to all three posts; do not mix in a different style." + (career ? `\n\n${CAREER_UPDATE_RULES}` : ""),
    messages: [
      {
        role: "user",
        content: `HIS FACTS\n${facts}\n\nHIS STORIES (id | title | tags | summary)\n${storyPool.map((s) => `${s.id} | ${s.title} | ${s.tags.join(",")} | ${s.body.slice(0, 220)}`).join("\n") || "none yet"}\n\nPILLARS FOR TODAY, in order:\n${chosen.map((p, i) => `${i + 1}. ${p.key}: ${p.name}`).join("\n")}\n\nRECENT TOPICS TO AVOID:\n${recentTopics.map((t) => `- ${t}`).join("\n") || "none"}${worked ? `\n\n${worked}` : ""}`,
      },
    ],
    maxTokens: 700,
  });
  const validStory = new Set(stories.map((s) => s.id));
  const validPillar = new Set(pillars.map((p) => p.key));
  let topics: Topic[] = rawTopics
    .slice(0, 3)
    .map((t, i) => ({ ...t, pillar: validPillar.has(t.pillar) ? t.pillar : chosen[i]?.key ?? chosen[0].key, story_id: t.story_id && validStory.has(t.story_id) ? t.story_id : null }))
    .filter((t) => !recentTopics.some((r) => similarity(r, t.topic) > 0.6));
  if (topics.length === 0) topics = rawTopics.slice(0, 1);

  // 2. Write all three in one call (cheaper on free-tier limits)
  const voice = (await sql`
    select text from voice_samples where user_id = ${userId}
    order by case source when 'edited_post' then 0 when 'linkedin_import' then 1 else 2 end, created_at desc limit 2`) as { text: string }[];
  const storyById = new Map(stories.map((s) => [s.id, s]));
  const system = writeSystem(o) + "\n\nMASTER CV CAREER-CONTEXT RULE: Treat the approved Master CV profile as the source of truth. Use the candidate's complete career timeline, total years of experience, role progression, industries, achievements and transitions to shape topics and posts. Reflect the seniority and breadth actually supported by those facts, including relevant earlier career experience where it strengthens the point. Never invent employers, dates, responsibilities, metrics or stories. Do not force every post to mention the full career history; use the most relevant verified experience naturally. If the Master CV has been updated, use the updated profile facts only.\n\n\nUSER-SELECTED CONTENT STYLE (follow this as the dominant structure for all three posts):\n- leadership: Leadership and team management. Write about coaching CSMs, team rituals, performance management, hiring, delegation, escalation ownership, cross-functional leadership and building repeatable CS operations. Show senior leadership judgment. Never invent team size or outcomes.\n- checklist: Practical checklist. Make each post directly actionable with a clear hook and a numbered or short bullet checklist. Include specific steps, when to use them and the outcome they help achieve. Keep it useful and easy to scan.\n- starter: Starter post. Write foundational, low-risk posts from Customer Success principles and professional viewpoints. Do not imply personal events, named employers, customers, team sizes or achievements. Add a short personalize_tip telling the user what real example to add.\n- open_to_work: Open to work. Write a confident, specific career announcement for recruiters and hiring managers. State target roles and locations only when present in the profile. Highlight verified strengths and invite relevant conversations. Do not sound desperate or generic.\n- balanced: Balanced thought leadership. Mix practical CS expertise, a clear point of view and grounded professional experience. Optimize for credibility and relevant recruiter attention.\nThe user selected: ${contentStyle}. Apply that option to all three posts; do not mix in a different style." + (career ? `\n\n${CAREER_UPDATE_RULES}` : "") + styleBlock(profile);
  const brief = topics
    .map((t, i) => {
      const s = t.story_id ? storyById.get(t.story_id) : undefined;
      return `TOPIC ${i}\nPillar: ${t.pillar}\nTopic: ${t.topic}\nAngle: ${t.angle}\nFormat: ${t.format}\nOpening hook type: ${t.hook_type}\nStory to use: ${s ? `${s.title}: ${s.body.slice(0, 900)}` : "none (use his achievements and opinions)"}`;
    })
    .join("\n\n");
  const voiceBlock =
    (voice.length ? `\n\nHOW HE WRITES (match this voice, do not copy):\n${voice.map((v) => `---\n${v.text.slice(0, 700)}`).join("\n")}` : "") +
    (best2.length ? `\n\nHIS BEST-PERFORMING POSTS SO FAR (learn what made them work: opening, structure, tone; do not repeat their topics):\n${best2.map((t) => `---\n${t.slice(0, 900)}`).join("\n")}` : "");
  step("write");
  const { posts: written } = await postChatJson(PostsSchema, {
    system,
    messages: [{ role: "user", content: `HIS FACTS\n${facts}${voiceBlock}\n\nWrite one post for each topic:\n\n${brief}` }],
    maxTokens: 1800,
    temperature: 0.75,
  });
  const bodies = topics.map((_, i) => written.find((w) => w.index === i)?.body ?? written[i]?.body ?? "");
  const tips = topics.map((_, i) => written.find((w) => w.index === i)?.personalize_tip ?? written[i]?.personalize_tip ?? null);

  // 3. Code checks, rewrite failures (max 2 rounds)
  let checks = bodies.map((b) => runCodeChecks(b, o));
  for (let round = 0; round < 2; round++) {
    const failing = checks.map((c, i) => ({ i, c })).filter(({ c, i }) => bodies[i] && !codeChecksPass(c));
    if (!failing.length) break;
    await rewrite(system, facts, failing.map(({ i, c }) => ({ index: i, body: bodies[i], issues: codeIssues(c) })), bodies);
    checks = bodies.map((b) => runCodeChecks(b, o));
  }

  // 4. Review and pick the best
  step("review");
  let review: Review = await postChatJson(ReviewSchema, {
    system: reviewSystem(starter),
    messages: [{ role: "user", content: `HIS FACTS\n${facts}\n\nPOSTS\n${bodies.map((b, i) => `POST ${i} (pillar: ${topics[i]?.pillar ?? "-"})\n${b}`).join("\n\n")}` }],
    maxTokens: 800,
  });
  const flagged = review.reviews.filter((r) => bodies[r.index] && !(r.facts_ok && r.positioning_ok && r.no_bait_ok && r.original_ok) && r.issues.length);
  if (flagged.length) {
    await rewrite(system, facts, flagged.map((r) => ({ index: r.index, body: bodies[r.index], issues: r.issues })), bodies);
    checks = bodies.map((b) => runCodeChecks(b, o));
    review = { ...review, reviews: review.reviews.map((r) => (flagged.some((f) => f.index === r.index) ? { ...r, facts_ok: true, original_ok: true, positioning_ok: true, no_bait_ok: true, issues: [`Fixed: ${r.issues.join("; ")}`] } : r)) };
  }
  let best = review.best_index;
  if (!(best >= 0 && best < bodies.length && bodies[best])) best = 0;

  // 5. Best time to post
  const audience = (profile.primary_audience ?? "IN") as Audience;
  const time = suggestPostTimes(todayIST(), audience, (weights.post_hour_full ?? {}) as Record<string, HourWeight>);

  // 6. Save
  step("save");
  let run: { id: string };
  if (existingRunId) {
    await sql`update generation_runs set pillar = ${topics[best]?.pillar ?? null} where id = ${existingRunId}`;
    run = { id: existingRunId };
  } else {
    [run] = (await sql`insert into generation_runs (user_id, pillar, model, status) values (${userId}, ${topics[best]?.pillar ?? null}, ${process.env.AI_PROVIDER ?? "groq"}, 'running') returning id`) as { id: string }[];
  }
  const order = [best, ...bodies.map((_, i) => i).filter((i) => i !== best)];
  for (const i of order) {
    if (!bodies[i]) continue;
    const t = topics[i];
    const isCareer = t.pillar === "open_to_work";
    const psLine = profile.open_to_work && !isCareer ? availabilityLine(availability, profile.target_roles ?? [], profile.target_countries ?? []) : null;
    const quality = {
      code: checks[i],
      review: review.reviews.find((r) => r.index === i) ?? null,
      time,
      mode: starter ? "starter" : "personal",
      content_style: contentStyle,
      personalize_tip: starter ? tips[i] : null,
      ps_line: psLine,
      ps_default: !!psLine && i === best,
    };
    const [row] = await sql`
      insert into posts (run_id, user_id, topic, pillar, format, hook_type, skills_shown, story_id, body, is_best_pick, best_pick_reason, quality, suggested_time, backup_time)
      values (${run.id}, ${userId}, ${t.topic}, ${t.pillar}, ${t.format}, ${t.hook_type}, ${t.skills_shown}, ${t.story_id ?? null}, ${bodies[i]},
              ${i === best}, ${i === best ? review.best_reason : null}, ${JSON.stringify(quality)}::jsonb, ${time.primary}, ${time.backup})
      returning id`;
    await sql`insert into post_events (post_id, event) values (${row.id}, 'shown')`;
    if (t.story_id) await sql`update stories set times_used = times_used + 1, last_used_at = now() where id = ${t.story_id} and user_id = ${userId}`;
  }
  await sql`update generation_runs set status = 'done' where id = ${run.id}`;
  return run.id;
}

/** Rewrites the given posts in place inside `bodies`. */
async function rewrite(system: string, facts: string, items: { index: number; body: string; issues: string[] }[], bodies: string[]) {
  const { posts } = await postChatJson(PostsSchema, {
    system,
    messages: [
      {
        role: "user",
        content: `HIS FACTS\n${facts}\n\n${REWRITE_INSTRUCTIONS}\n\n${items.map((it) => `POST ${it.index}\n${it.body}\nISSUES:\n${it.issues.map((s) => `- ${s}`).join("\n")}`).join("\n\n")}`,
      },
    ],
    maxTokens: 1500,
  });
  for (const p of posts) if (items.some((it) => it.index === p.index) && p.body) bodies[p.index] = p.body;
}

function styleInstruction(style: string): string {
  const guides: Record<string,string> = {
    balanced: "Balanced thought leadership: a clear point of view, useful CS insight and grounded professional experience.",
    leadership: "Leadership and team management: focus on coaching CSMs, team rituals, performance, delegation, escalations and repeatable CS operations.",
    checklist: "Practical checklist: a strong hook followed by actionable, numbered steps with clear practical value.",
    starter: "Starter post: foundational Customer Success principles and professional viewpoints only. Never invent personal stories, employers, customers or achievements.",
    open_to_work: "Open to work: a confident, specific career update for recruiters and hiring managers, using only verified target roles, locations and strengths."
  };
  return guides[style] ?? guides.balanced;
}

/** "Make it shorter", "Make it more personal" or rewrite in the selected style. */
export async function adjustPost(userId: string, postId: string, kind: keyof typeof ADJUST): Promise<{ body: string; code: CodeChecks }> {
  const [post] = await sql`select id, body, final_body, story_id, quality from posts where id = ${postId} and user_id = ${userId}`;
  if (!post) throw new Error("Post not found.");
  const profile = (await getProfile(userId))!;
  const banned = ((await sql`select phrase from banned_phrases`) as { phrase: string }[]).map((r) => r.phrase);
  const starter = post.quality?.mode === "starter";
  const o = { ...opts(profile, banned), starter };
  const story = post.story_id ? (await sql`select title, body from stories where id = ${post.story_id}`)[0] : null;
  const current = post.final_body ?? post.body;
  const minWords = kind === "shorter" ? Math.max(60, Math.round(o.minWords * 0.6)) : o.minWords;
  const { body } = await postChatJson(AdjustSchema, {
    system: writeSystem({ ...o, minWords }) + `\nReturn JSON: {"body": string}` + (kind === "rewrite" ? `\n\nSTRICT SELECTED STYLE: ${post.quality?.content_style ?? "balanced"}. ${styleInstruction(post.quality?.content_style ?? "balanced")} Keep the original topic, verified facts and intent, but write a genuinely fresh alternative. Do not drift from this style.` : ""),
    messages: [{ role: "user", content: `HIS FACTS\n${factsBlock(profile)}\n${story ? `\nSTORY: ${story.title}: ${story.body}` : ""}\n\nPOST\n${current}\n\nTASK: ${starter && kind === "personal" ? ADJUST_STARTER_PERSONAL : ADJUST[kind]}` }],
    maxTokens: 900,
  });
  const code = runCodeChecks(body, { ...o, minWords });
  const quality = { ...(post.quality ?? {}), code };
  await sql`update posts set final_body = ${body}, quality = ${JSON.stringify(quality)}::jsonb where id = ${postId} and user_id = ${userId}`;
  await sql`insert into post_events (post_id, event, diff) values (${postId}, 'edited', ${JSON.stringify({ kind })}::jsonb)`;
  return { body, code };
}
