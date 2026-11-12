import { z } from "zod";
import { ExtractSchema } from "./interview";

/** Turn a CV into profile facts, achievements and post-ready stories. Facts only, nothing added. */
export const CV_EXTRACT_SYSTEM = `You turn a Customer Success professional's CV into structured data that an app uses to write LinkedIn posts and tailored CVs for him.
Rules:
- Use ONLY facts written in the CV. Never add numbers, results, companies or events that are not there. Keep numbers exactly as written ("$6M+", "96%", "450+").
- Ignore contact details.
- "years_exp": the total years of experience the CV states (e.g. "8+ years" -> 8).
- "title": his most senior or current headline title.
- "target_roles": senior Customer Success / Growth roles that fit his level, based on his titles (e.g. Head of Customer Success, Director of Customer Success, Senior Manager Customer Success, Head of Growth). 2-4 items.
- "career_history": every role, newest first, with company, role, years (e.g. "2022–2025") and one-line notes with scope (team size, ARR, markets).
- "achievements": one line each, results-first, with the number. 5-10 items.
- "opinions": only beliefs the CV states or clearly shows (e.g. "Customer Success is a growth lever, not a cost centre"). 0-4 items.
- "stories": 6-10 post-ready stories built from his CV bullets. Each: a short title and a 3-5 sentence body in first person, simple English, describing the situation, what he did, and the result using only the CV's facts. Do not invent scenes, dialogue or feelings. Tags from: churn, retention, onboarding, renewal, escalation, expansion, leadership, hiring, process, ai, cross_functional, enterprise, lesson.
- "client_names": customer brand names mentioned in the CV (not his employers).
- "avoid_topics" and "banned_names": leave empty.
Return JSON:
{"profile": {...same keys as described...}, "stories": [...], "client_names": string[]}`;

export const CvExtractSchema = ExtractSchema.extend({ client_names: z.array(z.string()).default([]) });
export type CvExtracted = z.infer<typeof CvExtractSchema>;
