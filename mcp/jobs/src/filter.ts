import type { Region, Seniority } from "./types.js";

/** Titles that are clearly Customer Success / post-sale account ownership. */
const CS_STRONG = [
  /customer success/i,
  /client success/i,
  /\bcsm\b/i,
  /customer experience (lead|manager|director|head)/i,
  /(head|director|vp|vice president) of customer/i,
  /customer (outcomes|value|adoption|retention|engagement) (manager|lead|director)/i,
  /renewals? (manager|lead|director)/i,
  /(technical|strategic|enterprise) account manager/i,
  /customer onboarding (manager|lead)/i,
  /implementation (manager|lead)/i,
];

/** Related roles a senior CSM could target; scored lower. */
const CS_RELATED = [/account manager/i, /customer experience/i, /onboarding/i, /customer support (manager|lead|director|head)/i, /client partner/i, /customer partner/i];

/** Titles that look related but are not CS roles. */
const EXCLUDE = [/engineer/i, /developer/i, /recruit/i, /\bintern\b/i, /sales development/i, /\bsdr\b|\bbdr\b/i, /account executive/i, /designer/i, /data scientist/i];

const SENIORITY: [Seniority, RegExp][] = [
  ["vp", /\b(vp|vice president|chief customer)\b/i],
  ["director", /\bdirector\b/i],
  ["head", /\bhead of\b/i],
  // People-manager titles ("Manager, Customer Success"), not the IC title "Customer Success Manager"
  ["manager", /^(senior |sr\.? )?manager\b|\bmanager of\b|\bteam lead\b|\bgroup manager\b|\bsenior manager\b/i],
  ["lead", /\b(lead|principal|staff)\b/i],
  ["senior", /\b(senior|sr\.?|ii|iii)\b/i],
];

const SENIORITY_POINTS: Record<Seniority, number> = { ic: 0, senior: 15, lead: 20, manager: 25, head: 30, director: 30, vp: 25 };

export function seniorityOf(title: string): Seniority {
  for (const [level, re] of SENIORITY) if (re.test(title)) return level;
  return "ic";
}

/**
 * Score 0–100 for how well a role matches a senior CS job search.
 * 0 means "not a CS role". Department is used as a weak extra signal.
 */
export function classify(title: string, department?: string): { isCustomerSuccess: boolean; seniority?: Seniority; csScore: number } {
  const t = title ?? "";
  if (EXCLUDE.some((re) => re.test(t))) return { isCustomerSuccess: false, csScore: 0 };
  let base = 0;
  if (CS_STRONG.some((re) => re.test(t))) base = 60;
  else if (CS_RELATED.some((re) => re.test(t))) base = 35;
  else if (department && /customer success|customer experience|post.?sales/i.test(department) && /manager|lead|director|head/i.test(t)) base = 30;
  if (base === 0) return { isCustomerSuccess: false, csScore: 0 };
  const seniority = seniorityOf(t);
  const score = Math.min(100, base + SENIORITY_POINTS[seniority] + (department && /customer success/i.test(department) ? 5 : 0));
  return { isCustomerSuccess: true, seniority, csScore: score };
}

const REGION_PATTERNS: [Region, RegExp][] = [
  ["IN", /\b(india|bengaluru|bangalore|mumbai|pune|hyderabad|chennai|gurgaon|gurugram|noida|delhi|kolkata|ahmedabad|jaipur|kochi|indore)\b/i],
  ["UK", /\b(united kingdom|uk|london|manchester|edinburgh|glasgow|birmingham|bristol|leeds|cambridge|oxford|england|scotland|wales|belfast)\b/i],
  ["US", /\b(united states|usa|us|u\.s\.|new york|nyc|san francisco|sf|seattle|austin|boston|chicago|denver|los angeles|atlanta|miami|dallas|washington|bay area|remote - us|remote \(us)\b/i],
  ["EU", /\b(europe|emea|ireland|dublin|germany|berlin|munich|france|paris|netherlands|amsterdam|spain|madrid|barcelona|portugal|lisbon|poland|warsaw|sweden|stockholm|denmark|copenhagen)\b/i],
];

export function detectRegions(location: string, remote: boolean): Region[] {
  const found = REGION_PATTERNS.filter(([, re]) => re.test(location ?? "")).map(([r]) => r);
  if (remote || /remote|anywhere|worldwide|global/i.test(location ?? "")) found.push("REMOTE");
  return found.length ? [...new Set(found)] : ["OTHER"];
}

/** True when a job is open to someone in India, the UK or the US (or is remote without a clearly other region). */
export function matchesTargetRegions(regions: Region[], targets: Region[]): boolean {
  const specific = regions.filter((r) => r !== "REMOTE" && r !== "OTHER");
  if (specific.some((r) => targets.includes(r))) return true;
  // "Remote" with no country named counts as remote-anywhere; "Remote, Germany" does not.
  return targets.includes("REMOTE") && regions.includes("REMOTE") && specific.length === 0;
}
