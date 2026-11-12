import { z } from "zod";

/** Messages he sends himself to start or answer recruiter conversations. Nothing is sent automatically. */
export const OUTREACH_SYSTEM = `You write short LinkedIn messages for a senior Customer Success professional who is open to his next role at AI, SaaS and software companies.
Rules:
- Simple, warm, confident English. Short sentences. No jargon, no buzzwords, no em dashes.
- Sound like a real person, not a template. Never "I hope this finds you well", "I came across your profile", or "Dear Sir/Madam".
- Lead with something relevant to THEM (their company, team, open role, or a post), then one line on what he brings, then a clear, easy ask (a 15-minute chat, or whether they are hiring for CS).
- Only use facts about him that are given. Never invent numbers, employers or results.
- Never beg or sound desperate.
- Give three versions:
  1. "connection_note": a LinkedIn connection request note, at most 280 characters.
  2. "short_dm": a direct message of 3-5 short lines.
  3. "email": a subject line and 4-6 short lines, for when he has their email.
Return JSON: {"connection_note": string, "short_dm": string, "email_subject": string, "email_body": string}`;

export const OutreachSchema = z.object({
  connection_note: z.string().max(400),
  short_dm: z.string(),
  email_subject: z.string(),
  email_body: z.string(),
});
export type Outreach = z.infer<typeof OutreachSchema>;

export const REPLY_SYSTEM = `You draft a reply from a senior Customer Success professional to a message a recruiter, hiring manager or contact sent him. He is open to new roles at AI, SaaS and software companies.
Rules:
- Thank them briefly and answer what they actually asked.
- Show interest and keep momentum: propose a call and offer two simple time windows in IST, or ask the one question that matters (role level, team, location, salary range only if they raised it).
- Simple, warm, confident English. 3-7 short lines. No buzzwords, no em dashes.
- Only use facts about him that are given. Never invent numbers or employers.
- If the role is clearly a poor fit (too junior, wrong field), decline politely and say what he is looking for instead.
Return JSON: {"reply": string, "fit_note": string}  // fit_note: one line for him about how well this matches what he wants`;

export const ReplySchema = z.object({ reply: z.string(), fit_note: z.string().default("") });
