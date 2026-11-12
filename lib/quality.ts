/** Code checks for a post (PRD 4.8). Pure functions, no AI. */

export interface CodeChecks {
  readability: { pass: boolean; flesch: number; avgSentenceWords: number };
  banned: { pass: boolean; found: string[] };
  length: { pass: boolean; words: number; min: number; max: number };
  hashtags: { pass: boolean; count: number; max: number };
  emoji: { pass: boolean };
}

export function words(text: string): string[] {
  return text
    .replace(/#[\w-]+/g, " ")
    .replace(/https?:\/\/\S+/g, " ")
    .match(/[A-Za-z0-9'’]+/g) ?? [];
}

export function sentences(text: string): string[] {
  return text
    .replace(/#[\w-]+/g, " ")
    .split(/(?<=[.!?])\s+|\n+/)
    .map((s) => s.trim())
    .filter((s) => /[A-Za-z]/.test(s));
}

/** Rough English syllable count, good enough for a readability score. */
export function syllables(word: string): number {
  const w = word.toLowerCase().replace(/[^a-z]/g, "");
  if (!w) return 0;
  if (w.length <= 3) return 1;
  const trimmed = w.replace(/(?:[^laeiouy]es|ed|[^laeiouy]e)$/, "").replace(/^y/, "");
  const groups = trimmed.match(/[aeiouy]{1,2}/g);
  return Math.max(1, groups?.length ?? 1);
}

/** Flesch reading ease: higher is easier. 60+ is plain English. */
export function flesch(text: string): { score: number; avgSentenceWords: number } {
  const ws = words(text);
  const ss = sentences(text);
  if (!ws.length || !ss.length) return { score: 0, avgSentenceWords: 0 };
  const syl = ws.reduce((n, w) => n + syllables(w), 0);
  const asl = ws.length / ss.length;
  const score = 206.835 - 1.015 * asl - 84.6 * (syl / ws.length);
  return { score: Math.round(score * 10) / 10, avgSentenceWords: Math.round(asl * 10) / 10 };
}

export function findBanned(text: string, banned: string[]): string[] {
  const lower = text.toLowerCase();
  return banned.filter((p) => {
    const q = p.toLowerCase();
    if (/^[a-z][a-z' -]*$/.test(q)) return new RegExp(`\\b${q.replace(/[-]/g, "[- ]?")}\\b`).test(lower);
    return lower.includes(q); // symbols such as the em dash
  });
}

const EMOJI = /[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}\u{1F000}-\u{1F2FF}]/u;

export function runCodeChecks(
  text: string,
  opts: { banned: string[]; minWords: number; maxWords: number; maxHashtags: number; allowEmoji: boolean },
): CodeChecks {
  const f = flesch(text);
  const wc = words(text).length;
  const found = findBanned(text, opts.banned);
  const tags = (text.match(/(^|\s)#[\w-]+/g) ?? []).length;
  return {
    readability: { pass: f.score >= 60 && f.avgSentenceWords < 15, flesch: f.score, avgSentenceWords: f.avgSentenceWords },
    banned: { pass: found.length === 0, found },
    // Allow 10% leeway so a 225-word post isn't thrown away.
    length: { pass: wc >= Math.floor(opts.minWords * 0.9) && wc <= Math.ceil(opts.maxWords * 1.1), words: wc, min: opts.minWords, max: opts.maxWords },
    hashtags: { pass: tags <= opts.maxHashtags, count: tags, max: opts.maxHashtags },
    emoji: { pass: opts.allowEmoji || !EMOJI.test(text) },
  };
}

export const codeChecksPass = (c: CodeChecks) => c.readability.pass && c.banned.pass && c.length.pass && c.hashtags.pass && c.emoji.pass;

/** Plain-English list of what to fix, for a rewrite prompt. */
export function codeIssues(c: CodeChecks): string[] {
  const out: string[] = [];
  if (!c.readability.pass) out.push(`Make it easier to read: shorter sentences (now ${c.readability.avgSentenceWords} words on average, aim under 12) and simpler words (reading ease ${c.readability.flesch}, need 60+).`);
  if (!c.banned.pass) out.push(`Remove these banned words or symbols: ${c.banned.found.join(", ")}.`);
  if (!c.length.pass) out.push(`Length is ${c.length.words} words; it must be between ${c.length.min} and ${c.length.max}.`);
  if (!c.hashtags.pass) out.push(`Use at most ${c.hashtags.max} hashtags (now ${c.hashtags.count}).`);
  if (!c.emoji.pass) out.push("Remove all emoji.");
  return out;
}

/** Word-overlap similarity (Jaccard on content words), used to avoid repeating topics. */
export function similarity(a: string, b: string): number {
  const stop = new Set(["the", "a", "an", "and", "or", "of", "to", "in", "on", "for", "with", "is", "are", "why", "how", "what", "your", "you", "i", "my", "it", "that", "this"]);
  const stem = (w: string) => w.replace(/(ing|ed|es|s)$/, "");
  const set = (s: string) => new Set(words(s.toLowerCase()).filter((w) => !stop.has(w) && w.length > 2).map(stem));
  const A = set(a);
  const B = set(b);
  if (!A.size || !B.size) return 0;
  let inter = 0;
  for (const w of A) if (B.has(w)) inter++;
  return inter / (A.size + B.size - inter);
}

/** Text ready to paste into LinkedIn: trims, normalises line breaks, max one blank line between paragraphs. */
export function toLinkedInText(body: string): string {
  return body
    .replace(/\r\n/g, "\n")
    .replace(/[ \t]+\n/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .replace(/\*\*(.+?)\*\*/g, "$1")
    .trim();
}
