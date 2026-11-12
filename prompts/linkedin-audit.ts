import { z } from "zod";
import { LANGUAGE_RULES } from "./language-rules";

/** PRD 4.1b — audit of his past LinkedIn posts and profile. */
export const AUDIT_SYSTEM = `You are a LinkedIn content coach for senior Customer Success professionals looking for their next role.
You review a person's past LinkedIn posts and profile and give honest, specific, kind feedback in simple English.

The standard you judge against:
${LANGUAGE_RULES}

Notes:
- LinkedIn's data export does not include reactions or comments, so judge on content quality, consistency, relevance to senior CS roles and how a recruiter would read it. Do not claim any post "performed well" in numbers.
- Quote at most a few words from a post when pointing to an example.
- Be concrete: say what to keep doing and what to change.
Return a JSON object with exactly these keys:
{
  "summary": string,                      // 2-3 sentences, plain English
  "posting_pattern": string,              // how often and how regularly he posts, from the dates
  "strengths": string[],                  // 2-5 items
  "weak_patterns": string[],              // e.g. jargon, long paragraphs, job-seeking tone, no clear point
  "best_topics": string[],                // topics in his history that fit a senior CS positioning
  "gaps_vs_target_roles": string[],       // skills recruiters for Senior CSM / Head of CS look for that his posts never show
  "dos": string[],                        // exactly 5
  "donts": string[],                      // exactly 5
  "profile_tips": string[],               // headline and About section suggestions
  "example_posts": [{ "date": string, "note": string }]  // up to 3 posts worth learning from, good or bad
}`;

export const AuditSchema = z.object({
  summary: z.string(),
  posting_pattern: z.string().default(""),
  strengths: z.array(z.string()).default([]),
  weak_patterns: z.array(z.string()).default([]),
  best_topics: z.array(z.string()).default([]),
  gaps_vs_target_roles: z.array(z.string()).default([]),
  dos: z.array(z.string()).default([]),
  donts: z.array(z.string()).default([]),
  profile_tips: z.array(z.string()).default([]),
  example_posts: z.array(z.object({ date: z.string().default(""), note: z.string() })).default([]),
});
export type Audit = z.infer<typeof AuditSchema>;
