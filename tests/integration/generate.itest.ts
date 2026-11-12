import { test, mock } from "node:test";
import assert from "node:assert/strict";

// Fake database: answers each query by pattern and records writes.
const writes: string[] = [];
const profile = {
  user_id: "u1", name: "Test", title: "Head of CS", years_exp: 8, location: "Bengaluru", target_roles: ["Head of Customer Success"],
  target_countries: ["IN", "UK"], career_history: [], achievements: [], opinions: [], avoid_topics: [], banned_names: [],
  style_prefs: { emoji: false, max_hashtags: 3, min_words: 120, max_words: 220 }, primary_audience: "IN", open_to_work: true,
  availability: { work_mode: "any" }, style_notes: [], cv_text: null, cv_imported_at: null,
};
const fakeSql = async (strings: TemplateStringsArray, ..._v: unknown[]) => {
  const q = strings.join("?").replace(/\s+/g, " ").trim();
  if (/^select \* from profiles/.test(q)) return [profile];
  if (/from stories/.test(q) && q.startsWith("select")) return [];
  if (/from pillars/.test(q)) return [
    { key: "cs_strategy", name: "CS", target_share: 0.3 }, { key: "leadership", name: "Lead", target_share: 0.2 },
    { key: "ai_in_cs", name: "AI", target_share: 0.2 }, { key: "career", name: "Career", target_share: 0.2 },
    { key: "opinions", name: "Op", target_share: 0.1 }, { key: "open_to_work", name: "Career update", target_share: 0 },
  ];
  if (/max\(created_at\) as at/.test(q)) return [{ at: null }];
  if (/count\(\*\)::int as n from recruiter_conversations/.test(q)) return [{ n: 0 }];
  if (/from banned_phrases/.test(q)) return [{ phrase: "leverage" }];
  if (/^insert into generation_runs/.test(q)) return [{ id: "run1" }];
  if (/^insert into posts/.test(q)) { writes.push("post"); return [{ id: `p${writes.length}` }]; }
  if (/^(insert|update|delete)/.test(q)) { writes.push(q.slice(0, 40)); return []; }
  return [];
};
mock.module("../../lib/db.ts", { namedExports: { sql: fakeSql } });

const post = (topic: string) =>
  `Most churn doesn't start at renewal.\n\nIt starts in week two, when the customer goes quiet.\n\nNo one has called. No one asked what success looks like.\n\nBy renewal time, the decision is made.\n\nMy rule is simple:\n\n- Call every new customer in the first two weeks.\n- Ask what has to be true in 90 days for a win.\n- Write it down. Check it every month.\n\nRenewals are won in the months before the meeting.\n\nOne small proof of value at a time.\n\nThat is the job.\n\nWhat is the first sign of churn you watch for?\n\n#CustomerSuccess #SaaS (${topic})`;

let call = 0;
globalThis.fetch = (async (_url: any, init: any) => {
  call++;
  const body = JSON.parse(init.body);
  const sys: string = body.messages[0].content;
  let content: string;
  if (sys.includes("You plan LinkedIn posts")) {
    assert.match(sys, /STARTER MODE/);
    assert.match(sys, /CAREER UPDATE POST/, "weekly career update is included when open to work");
    content = JSON.stringify({ topics: [
      { pillar: "cs_strategy", topic: "Churn starts early", angle: "a", format: "contrarian", hook_type: "strong_opinion", story_id: null, skills_shown: ["retention"] },
      { pillar: "leadership", topic: "Habits over heroes", angle: "b", format: "practical_checklist", hook_type: "story", story_id: null, skills_shown: ["leadership"] },
      { pillar: "open_to_work", topic: "What I bring next", angle: "c", format: "career_lesson", hook_type: "strong_opinion", story_id: null, skills_shown: [] },
    ] });
  } else if (sys.includes("You write LinkedIn posts")) {
    content = JSON.stringify({ posts: [0, 1, 2].map((i) => ({ index: i, body: post(String(i)), personalize_tip: "Add one real example." })) });
  } else if (sys.includes("strict editor")) {
    assert.match(body.messages[1].content, /pillar: open_to_work/);
    content = JSON.stringify({ reviews: [0, 1, 2].map((i) => ({ index: i, facts_ok: true, original_ok: true, positioning_ok: true, no_bait_ok: true, issues: [] })), best_index: 0, best_reason: "Clear and senior" });
  } else throw new Error("unexpected prompt: " + sys.slice(0, 60));
  return new Response(JSON.stringify({ choices: [{ message: { content } }] }), { status: 200 });
}) as typeof fetch;

test("full daily run in starter + open-to-work mode saves three posts and finishes the run", async () => {
  process.env.GROQ_API_KEY = "gsk_test";
  process.env.DATABASE_URL = "postgres://fake";
  const { runGeneration } = await import("../../lib/generate.ts");
  await runGeneration("u1", "run1");
  assert.equal(writes.filter((w) => w === "post").length, 3, `writes: ${writes.join(" | ")}`);
  assert.ok(writes.some((w) => w.startsWith("update generation_runs set status = 'don")), `writes: ${writes.join(" | ")}`);
  assert.ok(!writes.some((w) => w.includes("'failed'")), `writes: ${writes.join(" | ")}`);
  assert.ok(call >= 3 && call <= 6, `AI calls: ${call}`);
});
