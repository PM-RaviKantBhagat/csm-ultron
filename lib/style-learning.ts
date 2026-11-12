import { z } from "zod";
import { sql } from "./db";
import { chatJson } from "./ai";

const StyleSchema = z.object({ rules: z.array(z.string()).max(3) });

const STYLE_SYSTEM = `You compare a LinkedIn post draft with the version the author actually published, and write the style preferences his edits reveal.
Rules:
- Return 0 to 3 short, general rules future drafts should follow (under 15 words each), e.g. "Open with a question, not a statement" or "Cut the hashtags to one".
- Only rules clearly shown by the edits. Ignore typo fixes and topic-specific facts.
- Never include personal facts, names or numbers.
Return JSON: {"rules": string[]}`;

/** After he publishes an edited post, turn his edits into style notes for future drafts. Keeps the last 12. */
export async function learnStyleFromEdit(userId: string, draft: string, published: string) {
  if (Math.abs(draft.length - published.length) < 10 && draft.replace(/\s+/g, " ") === published.replace(/\s+/g, " ")) return;
  const { rules } = await chatJson(StyleSchema, {
    system: STYLE_SYSTEM,
    messages: [{ role: "user", content: `DRAFT\n${draft.slice(0, 3000)}\n\nPUBLISHED\n${published.slice(0, 3000)}` }],
    maxTokens: 300,
  });
  if (!rules.length) return;
  const [row] = await sql`select style_notes from profiles where user_id = ${userId}`;
  const existing: string[] = Array.isArray(row?.style_notes) ? row.style_notes : [];
  const merged = mergeNotes(existing, rules);
  await sql`update profiles set style_notes = ${JSON.stringify(merged)}::jsonb where user_id = ${userId}`;
}

/** Newest wins; near-duplicates (one starts with the other, case-insensitive) are replaced. */
export function mergeNotes(existing: string[], incoming: string[], max = 12): string[] {
  const key = (s: string) => s.toLowerCase().replace(/[^a-z ]/g, "").replace(/\s+/g, " ").trim();
  const same = (a: string, b: string) => {
    const [x, y] = [key(a), key(b)];
    return x === y || (Math.min(x.length, y.length) >= 15 && (x.startsWith(y) || y.startsWith(x)));
  };
  const out = existing.filter((e) => !incoming.some((n) => same(n, e)));
  return [...out, ...incoming.map((s) => s.trim()).filter(Boolean)].slice(-max);
}
