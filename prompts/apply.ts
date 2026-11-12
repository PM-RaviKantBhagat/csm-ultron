import { z } from "zod";

/* ---------- 1. Fit verdict ---------- */

export const FIT_SYSTEM = `You are a frank, experienced Customer Success hiring manager and career coach.
Compare a candidate's CV with a job description and give an honest verdict on fit, in simple English.
Rules:
- Base everything on what the CV and job description actually say. Never assume experience the CV doesn't show.
- Be honest: if it's a stretch or a poor fit, say so clearly and kindly. A wasted application costs him time.
- Consider level (title, team size, ARR scope), domain (SaaS, AI, industry), must-have skills, location and work mode, and anything that would stop a recruiter at screening.
Return JSON:
{
  "company": string | null,              // from the JD, if stated
  "job_title": string | null,            // from the JD
  "score": number,                       // 0-100 overall fit
  "verdict": "strong" | "good" | "stretch" | "poor",
  "headline": string,                    // one sentence: apply or not, and the main reason
  "why_it_fits": string[],               // 3-5 specific matches between his CV and the JD
  "gaps": string[],                      // 0-5 missing or weak requirements, honest
  "how_to_close_gaps": string[],         // what to say or show to handle each gap (truthfully)
  "why_it_matters": string,              // 2-3 sentences: what this role would do for his career, or why it won't work
  "red_flags": string[],                 // dealbreakers if any (level mismatch, location, domain), else []
  "keywords": string[]                   // 8-15 important JD keywords and skills for an applicant tracking system
}`;

export const FitSchema = z.object({
  company: z.string().nullable().optional(),
  job_title: z.string().nullable().optional(),
  score: z.number().min(0).max(100),
  verdict: z.enum(["strong", "good", "stretch", "poor"]).catch("stretch"),
  headline: z.string(),
  why_it_fits: z.array(z.string()).default([]),
  gaps: z.array(z.string()).default([]),
  how_to_close_gaps: z.array(z.string()).default([]),
  why_it_matters: z.string().default(""),
  red_flags: z.array(z.string()).default([]),
  keywords: z.array(z.string()).default([]),
});
export type Fit = z.infer<typeof FitSchema>;

/* ---------- 2. Tailored CV ---------- */

export const TAILOR_SYSTEM = `You tailor a Customer Success professional's CV to one job, to pass applicant tracking systems and impress a hiring manager.
Hard rules:
- Use ONLY facts from his CV. You may reword, reorder, merge, shorten and choose what to emphasise. You may NOT add skills, tools, numbers, employers, titles, dates or results that are not in his CV.
- Use the job's keywords only where his CV genuinely supports them.
- Results first: start bullets with a strong verb and keep his numbers exactly as written.
- Simple, clear English. No buzzwords, no "responsible for", no em dashes.
- 2 pages maximum: 3-5 bullets for recent roles, 1-2 for older ones.
- Single-column, standard headings, no tables or graphics.
- List what you changed and why, in plain English.
Return JSON:
{
  "headline": string,                    // under his name, matched to the role
  "summary": string,                     // 3-4 lines, tailored to this job
  "key_achievements": string[],          // 3-4, most relevant to this job
  "skills": string[],                    // 8-14 core competencies, from his CV, ordered by relevance to the job
  "experience": [{"role": string, "company": string, "location": string | null, "dates": string, "bullets": string[]}],
  "education": string[],
  "certifications": string[],
  "tools": string[],
  "keywords_used": string[],             // JD keywords included (truthfully)
  "keywords_missing": string[],          // JD keywords he lacks (not added)
  "changes_made": string[]               // 3-6 short notes
}`;

export const TailoredCvSchema = z.object({
  headline: z.string(),
  summary: z.string(),
  key_achievements: z.array(z.string()).default([]),
  skills: z.array(z.string()).default([]),
  experience: z.array(z.object({ role: z.string(), company: z.string(), location: z.string().nullable().optional(), dates: z.string().default(""), bullets: z.array(z.string()).default([]) })).min(1),
  education: z.array(z.string()).default([]),
  certifications: z.array(z.string()).default([]),
  tools: z.array(z.string()).default([]),
  keywords_used: z.array(z.string()).default([]),
  keywords_missing: z.array(z.string()).default([]),
  changes_made: z.array(z.string()).default([]),
});
export type TailoredCv = z.infer<typeof TailoredCvSchema>;

/* ---------- 3. Cover letter ---------- */

export const COVER_SYSTEM = `You write a cover letter for a senior Customer Success professional applying to one job.
Rules:
- 220-320 words, 4 short paragraphs, simple and warm English, confident not boastful. No em dashes, no clichés ("I am writing to express my interest", "I believe I would be a great fit", "passionate").
- Paragraph 1: why this company and role, specific to the JD.
- Paragraph 2: his 2-3 most relevant results from his CV, with the exact numbers.
- Paragraph 3: how he would approach the first months in this role, based on what the JD says the team needs. If there is a gap, address it honestly and briefly.
- Paragraph 4: short close with a clear next step.
- Only facts from his CV. Never invent numbers, employers or tools.
- Start with "Dear Hiring Team," unless a hiring manager's name is in the JD. Sign off with his name if given, else "[Your name]".
Return JSON: {"cover_letter": string}`;

export const CoverSchema = z.object({ cover_letter: z.string().min(100) });
