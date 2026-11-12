import { z } from "zod";
import { ExtractSchema } from "./interview";

/** Turn a CV into profile facts, achievements and post-ready stories. Facts only, nothing added. */
export const CV_EXTRACT_SYSTEM = `You turn a Customer Success professional's CV into structured data that an app uses to write LinkedIn posts and tailored CVs for him.
Rules:
- Use ONLY facts written in the CV. Never add numbers, results, companies or events that are not there. Keep numbers exactly as written ("$6M+", "96%", "450+").
- Ignore contact details.
- "years_exp": total career experience across the full work history. Prefer an explicit total stated in the CV. If absent, calculate from the earliest clearly stated career start date to the latest/current role, without double-counting overlapping roles. If dates are too ambiguous to calculate reliably, return null rather than guessing.
- Extract the complete career timeline, including earlier industries and non-Customer-Success roles. Do not omit early career roles simply because the target is a senior Customer Success position.
- "title": his most senior or current headline title.
- "target_roles": senior Customer Success / Growth roles that fit his level, based on his titles (e.g. Head of Customer Success, Director of Customer Success, Senior Manager Customer Success, Head of Growth). 2-4 items.
- "career_history": every role across the candidate’s entire career, newest first, with company, role, years (e.g. "2022–2025") and one-line notes with scope (team size, ARR, markets). Preserve the chronology and industry transitions; do not compress away early career experience.
- "achievements": one line each, results-first, with the number. 5-10 items.
- "opinions": only beliefs the CV states or clearly shows (e.g. "Customer Success is a growth lever, not a cost centre"). 0-4 items.
- "stories": 6-10 post-ready stories built from his CV bullets. Every story MUST include title, body, and tags. Never omit body. Each body: a 3-5 sentence first-person summary using only the CV facts. If a bullet cannot support a complete story, omit that story instead of returning an incomplete object. Do not invent scenes, dialogue or feelings.
- "client_names": customer brand names mentioned in the CV (not his employers).
- "avoid_topics" and "banned_names": leave empty.
Return JSON:
{"profile": {...same keys as described...}, "stories": [...], "client_names": string[]}`;

export const CvExtractSchema = ExtractSchema.extend({ client_names: z.array(z.string()).default([]) });
export type CvExtracted = z.infer<typeof CvExtractSchema>;
