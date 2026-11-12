/** Open to work (owner's requirement): say it clearly and confidently, and invite recruiter conversations. */

export interface Availability {
  roles?: string[];
  locations?: string[]; // IN / UK / US / Remote
  work_mode?: "remote" | "hybrid" | "onsite" | "any";
  notice?: string; // e.g. "Immediate", "30 days"
  note?: string; // anything he wants recruiters to know
}

const PLACE: Record<string, string> = { IN: "India", UK: "the UK", US: "the US", REMOTE: "remote" };

export function joinList(items: string[]): string {
  if (items.length <= 1) return items[0] ?? "";
  return `${items.slice(0, -1).join(", ")} and ${items.at(-1)}`;
}

export function rolesOf(a: Availability, fallbackRoles: string[]): string[] {
  const r = (a.roles?.length ? a.roles : fallbackRoles).filter(Boolean);
  return r.length ? r.slice(0, 3) : ["Senior Customer Success", "Head of Customer Success"];
}

export function placesOf(a: Availability, fallbackCountries: string[]): string {
  const codes = (a.locations?.length ? a.locations : fallbackCountries).filter(Boolean);
  return joinList(codes.map((c) => PLACE[c] ?? c));
}

/**
 * The line added under a post (he can switch it off per post).
 * Confident and specific; no "please", no "any job".
 */
export function availabilityLine(a: Availability, fallbackRoles: string[], fallbackCountries: string[]): string {
  const roles = joinList(rolesOf(a, fallbackRoles));
  const places = placesOf(a, fallbackCountries);
  const mode = a.work_mode && a.work_mode !== "any" ? ` (${a.work_mode})` : "";
  return `P.S. I'm open to ${roles} roles at AI, SaaS and software companies${places ? ` in ${places}` : ""}${mode}. If you're hiring or know a team that is, I'd love to talk.`;
}

/** One dedicated career-update post a week while he is open to work. */
export function needsCareerUpdate(lastCareerPostAt: string | null, now = Date.now()): boolean {
  return !lastCareerPostAt || now - Date.parse(lastCareerPostAt) > 6 * 86400_000;
}

export function careerFacts(a: Availability, fallbackRoles: string[], fallbackCountries: string[]): string {
  return [
    `He is OPEN TO WORK right now.`,
    `Roles he wants: ${joinList(rolesOf(a, fallbackRoles))}.`,
    `Where: ${placesOf(a, fallbackCountries) || "India, the UK or the US"}${a.work_mode && a.work_mode !== "any" ? `, ${a.work_mode}` : ""}.`,
    `Company types: AI, SaaS and software companies.`,
    a.notice ? `Notice period / availability: ${a.notice}.` : "",
    a.note ? `What he wants recruiters to know: ${a.note}` : "",
  ]
    .filter(Boolean)
    .join("\n");
}

export const CAREER_UPDATE_RULES = `CAREER UPDATE POST (pillar "open_to_work"): this one post openly says he is looking for his next role.
- For this post only, this overrides the rule about never mentioning a job search. The other posts keep that rule.
- Lead with value, not need: open with what he has learned or loves about Customer Success, or a clear belief about the work.
- Then say plainly that he is open to new roles: the role titles, company types (AI, SaaS, software) and locations given.
- Show 2-3 things he brings, as short lines. In starter mode keep them general (no invented numbers or employers); otherwise use his real achievements.
- End with a direct, warm invitation: recruiters, hiring managers and founders can message him, and a referral or intro is welcome.
- Confident and positive. Never "desperate", "any job", "please help", "struggling", or apologies.
- Hashtags may include #OpenToWork plus 1-2 relevant ones.`;
