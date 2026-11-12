import { z } from "zod";
import { LANGUAGE_RULES, bannedList } from "./language-rules";
import { CREATOR_PLAYBOOK, STARTER_RULES } from "./creator-playbook";

export const FORMATS = ["sire", "personal_story", "contrarian", "practical_checklist", "career_lesson", "industry_commentary"] as const;
export const HOOKS = ["story", "surprising_fact", "strong_opinion", "question", "mistake", "number"] as const;

export const FORMAT_GUIDE = `Formats:
- sire: S-I-R-E. Story or strong opening (1-2 lines), Insight (what happened and why it matters), Recommendation (2-3 practical things another CSM can do), Engagement (one natural question).
- personal_story: a real moment from his work, what he learned, one takeaway.
- contrarian: a clear opinion most people get wrong, why, what to do instead.
- practical_checklist: a short list of steps he actually uses, each one line.
- career_lesson: something 10 years in Customer Success taught him.
- industry_commentary: his take on a current trend in SaaS, AI or Customer Success.`;

/* ---------------- 1. Topics ---------------- */

export const topicsSystem = (starter: boolean) => `You plan LinkedIn posts for a senior Customer Success professional who wants recruiters and hiring managers to notice his expertise.
The posts must show he can: manage enterprise customers, improve retention and reduce churn, lead and develop CSM teams, build CS processes, work with product, sales and operations, understand SaaS business models, and use AI to improve CS operations.
They must never sound like he is desperate for a job.

${CREATOR_PLAYBOOK}

${FORMAT_GUIDE}
${starter ? `\n${STARTER_RULES}\n` : ""}
Rules:
- Give exactly one topic for each pillar you are given, in the same order.
- ${starter ? "He has no stories yet: set story_id to null and pick topics a senior CSM can speak to from general experience and opinion." : "Each topic must come from HIS real experience: tie it to one of his stories (by id) or achievements. Never invent experience."}
- Each of the three must use a different format and a different angle.
- Do not repeat or closely resemble any recent topic you are given.
Return JSON: {"topics":[{"pillar":string,"topic":string,"angle":string,"format":one of ${FORMATS.join("|")},"hook_type":one of ${HOOKS.join("|")},"story_id":string|null,"skills_shown":string[]}]}`;

export const TopicsSchema = z.object({
  topics: z
    .array(
      z.object({
        pillar: z.string(),
        topic: z.string(),
        angle: z.string().default(""),
        format: z.enum(FORMATS).catch("sire"),
        hook_type: z.enum(HOOKS).catch("story"),
        story_id: z.string().nullable().optional(),
        skills_shown: z.array(z.string()).default([]),
      }),
    )
    .min(1),
});
export type Topic = z.infer<typeof TopicsSchema>["topics"][number];

/* ---------------- 2. Writing ---------------- */

export function writeSystem(opts: { banned: string[]; minWords: number; maxWords: number; maxHashtags: number; allowEmoji: boolean; starter?: boolean }) {
  return `You write LinkedIn posts in the voice of a senior Customer Success professional.

${LANGUAGE_RULES}

${CREATOR_PLAYBOOK}

${FORMAT_GUIDE}
${opts.starter ? `\n${STARTER_RULES}\n` : ""}
Hard rules:
- ${bannedList(opts.banned)}
- Each post is ${opts.minWords} to ${opts.maxWords} words.
- Sentences under 15 words. Most under 10. Everyday words.
- One idea per line. Leave a blank line between short paragraphs.
- Start with a first line that makes a recruiter or CS leader stop scrolling. No "I'm excited to share".
- Only use facts, numbers, companies and stories he gave. Never invent numbers. If he named no number, describe the result in words.
- Never name a client or employer that is on his "never mention" list.
- End with one genuine question or a clear takeaway. Never "Agree?", "Thoughts?", "Comment YES" or similar bait.
- ${opts.maxHashtags > 0 ? `At most ${opts.maxHashtags} relevant hashtags, on the last line.` : "No hashtags."}
- ${opts.allowEmoji ? "Emoji allowed but use at most one." : "No emoji."}
- No markdown: no bold, no headings, no bullet symbols other than a simple "- " or numbers if a list is needed.
- Never mention that he is looking for a job.
Return JSON: {"posts":[{"index":number,"body":string${opts.starter ? ',"personalize_tip":string' : ""}}]} with one post per topic, index matching the topic number.`;
}

export const PostsSchema = z.object({ posts: z.array(z.object({ index: z.number(), body: z.string().min(20), personalize_tip: z.string().optional() })).min(1) });

/* ---------------- 3. Review and rank ---------------- */

export const reviewSystem = (starter: boolean) => `You are a strict editor and a senior Customer Success hiring manager. You review LinkedIn posts written for a CS professional.

The standard:
${LANGUAGE_RULES}

For each post check:
- facts_ok: ${starter ? "it makes NO specific personal claims (no invented events, employers, clients, team sizes, dates or numbers). General beliefs and habits are fine." : "every claim about his career matches the facts given. No invented numbers, employers or events."}
- original_ok: it does not copy or closely paraphrase known creators or clichés.
- positioning_ok: he sounds senior, confident and useful, not job-seeking.
- no_bait_ok: it ends with a genuine question or clear takeaway, no engagement bait.
Exception: a post marked "pillar: open_to_work" is a career update that is meant to say he is open to new roles. Judge its positioning on confidence and value, not on whether it mentions looking for work.
List concrete issues for any check that fails.
Then pick the single best post for getting the right recruiters and CS leaders to notice him, with a one-line reason in plain English.
Return JSON: {"reviews":[{"index":number,"facts_ok":boolean,"original_ok":boolean,"positioning_ok":boolean,"no_bait_ok":boolean,"issues":string[]}],"best_index":number,"best_reason":string}`;

export const ReviewSchema = z.object({
  reviews: z.array(
    z.object({
      index: z.number(),
      facts_ok: z.boolean(),
      original_ok: z.boolean(),
      positioning_ok: z.boolean(),
      no_bait_ok: z.boolean(),
      issues: z.array(z.string()).default([]),
    }),
  ),
  best_index: z.number(),
  best_reason: z.string(),
});
export type Review = z.infer<typeof ReviewSchema>;

/* ---------------- 4. Rewrite and adjust ---------------- */

export const REWRITE_INSTRUCTIONS = `Rewrite each post below to fix the listed issues. Keep the same topic, story and facts. Follow every rule above.
Return JSON: {"posts":[{"index":number,"body":string}]} for only the posts you rewrote.`;

export const ADJUST: Record<"shorter" | "personal" | "rewrite", string> = {
  shorter: "Make this post about 30% shorter. Keep the opening line strength, the key lesson and the final question. Remove anything that is not essential.",
  personal: "Make this post more personal: open with a specific moment from his own story, use 'I' more, and show what he felt or decided. Keep all facts true to what he gave.",
  rewrite: "Write a completely fresh alternative to this post. Keep the same topic, purpose and verified facts. Follow the selected style supplied in the system instructions exactly.",
};

/** In starter mode there is no real story to draw on, so "more personal" must not invent one. */
export const ADJUST_STARTER_PERSONAL = "Make this post feel more personal without inventing any events, employers, clients or numbers: use 'I' for his beliefs and habits, add one line about how he personally approaches this, and keep it warm and direct.";

export const AdjustSchema = z.object({ body: z.string().min(20) });
