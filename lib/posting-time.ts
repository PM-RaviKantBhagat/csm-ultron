/**
 * Best time to post (PRD 4.11).
 * Starts from default windows for the audience he wants to reach most, then moves toward the
 * hours that worked for his own posts (learning_weights, dimension 'post_hour').
 * Defaults are starting guesses, not proven rules.
 */

export type Audience = "IN" | "UK" | "US";

export const AUDIENCE_TZ: Record<Audience, string> = {
  IN: "Asia/Kolkata",
  UK: "Europe/London",
  US: "America/New_York",
};

/** Default local times (audience's own timezone): weekday morning and lunch. */
export const DEFAULT_SLOTS: Record<Audience, { hour: number; minute: number }[]> = {
  IN: [{ hour: 9, minute: 0 }, { hour: 13, minute: 0 }],
  UK: [{ hour: 8, minute: 30 }, { hour: 12, minute: 30 }],
  US: [{ hour: 8, minute: 30 }, { hour: 12, minute: 0 }],
};

export type DayQuality = "strong" | "good" | "weak";

export interface HourWeight {
  weight: number;
  samples: number;
}

export interface PostTimeSuggestion {
  primary: string; // ISO UTC
  backup: string; // ISO UTC
  primaryIST: string; // e.g. "Thu 12 Nov, 9:00 am IST"
  backupIST: string;
  dayQuality: DayQuality;
  reason: string;
}

/** Offset (minutes) of a timezone at a given instant, e.g. +330 for IST. */
export function tzOffsetMinutes(tz: string, at: Date): number {
  const parts = new Intl.DateTimeFormat("en-US", { timeZone: tz, hourCycle: "h23", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", second: "2-digit" }).formatToParts(at);
  const get = (t: string) => Number(parts.find((p) => p.type === t)!.value);
  const asUTC = Date.UTC(get("year"), get("month") - 1, get("day"), get("hour"), get("minute"), get("second"));
  return Math.round((asUTC - at.getTime()) / 60000);
}

/** The UTC instant for a wall-clock time on a date in a timezone (handles daylight saving). */
export function zonedTime(dateYMD: string, hour: number, minute: number, tz: string): Date {
  const [y, m, d] = dateYMD.split("-").map(Number);
  let guess = Date.UTC(y, m - 1, d, hour, minute);
  for (let i = 0; i < 2; i++) guess = Date.UTC(y, m - 1, d, hour, minute) - tzOffsetMinutes(tz, new Date(guess)) * 60000;
  return new Date(guess);
}

/** Today's date in IST as YYYY-MM-DD. */
export function todayIST(now = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata", year: "numeric", month: "2-digit", day: "2-digit" }).format(now);
}

export function formatIST(d: Date): string {
  return (
    new Intl.DateTimeFormat("en-IN", { timeZone: "Asia/Kolkata", weekday: "short", day: "numeric", month: "short", hour: "numeric", minute: "2-digit", hour12: true }).format(d).replace(/\s?(am|pm)/i, (m) => m.toLowerCase()) + " IST"
  );
}

/** Weekday in the audience's timezone: Tue–Thu strong, Mon/Fri good, weekend weak. */
export function dayQuality(dateYMD: string, audience: Audience): DayQuality {
  const noon = zonedTime(dateYMD, 12, 0, AUDIENCE_TZ[audience]);
  const wd = new Intl.DateTimeFormat("en-US", { timeZone: AUDIENCE_TZ[audience], weekday: "short" }).format(noon);
  if (["Tue", "Wed", "Thu"].includes(wd)) return "strong";
  if (["Mon", "Fri"].includes(wd)) return "good";
  return "weak";
}

/** Key used in learning_weights for an hour in the audience's local time, e.g. "UK:8". */
export const hourKey = (audience: Audience, localHour: number) => `${audience}:${localHour}`;

export function localHourOf(iso: string, audience: Audience): number {
  return Number(new Intl.DateTimeFormat("en-US", { timeZone: AUDIENCE_TZ[audience], hour: "numeric", hourCycle: "h23" }).format(new Date(iso)));
}

/**
 * Pick the primary and backup time for a date.
 * Learned hours count only after 3+ posts at that hour, so one lucky post doesn't move the suggestion.
 */
export function suggestPostTimes(dateYMD: string, audience: Audience, hourWeights: Record<string, HourWeight> = {}): PostTimeSuggestion {
  const tz = AUDIENCE_TZ[audience];
  const candidates = new Map<number, { hour: number; minute: number; weight: number; learned: boolean }>();
  DEFAULT_SLOTS[audience].forEach((s, i) => candidates.set(s.hour, { ...s, weight: 1 - i * 0.01, learned: false }));
  for (const [key, w] of Object.entries(hourWeights)) {
    const [aud, h] = key.split(":");
    if (aud !== audience || w.samples < 3) continue;
    const hour = Number(h);
    if (hour < 7 || hour > 20) continue; // never suggest posting in the middle of the night
    const existing = candidates.get(hour);
    candidates.set(hour, { hour, minute: existing?.minute ?? 0, weight: w.weight, learned: true });
  }
  const ranked = [...candidates.values()].sort((a, b) => b.weight - a.weight);
  const [first, second] = ranked;
  const primary = zonedTime(dateYMD, first.hour, first.minute, tz);
  const backup = zonedTime(dateYMD, second.hour, second.minute, tz);
  const quality = dayQuality(dateYMD, audience);
  const who = { IN: "India", UK: "UK", US: "US" }[audience];
  const reason = first.learned
    ? `Your posts around this time have done best with recruiters so far.`
    : `A weekday ${first.hour < 11 ? "morning" : "lunchtime"} slot for ${who} recruiters. It will adjust as your own results come in.`;
  return {
    primary: primary.toISOString(),
    backup: backup.toISOString(),
    primaryIST: formatIST(primary),
    backupIST: formatIST(backup),
    dayQuality: quality,
    reason: quality === "weak" ? `${reason} Weekends get less reach; consider posting on a weekday instead.` : reason,
  };
}
