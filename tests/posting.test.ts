import { test } from "node:test";
import assert from "node:assert/strict";
import { dayQuality, suggestPostTimes, tzOffsetMinutes, zonedTime, todayIST, localHourOf } from "../lib/posting-time";
import { choosePillars } from "../lib/pillars";
import { computeWeights, scorePost } from "../lib/learning";

test("timezone helpers", () => {
  assert.equal(tzOffsetMinutes("Asia/Kolkata", new Date("2026-11-12T00:00:00Z")), 330);
  // London is on GMT in November, BST in July
  assert.equal(zonedTime("2026-11-12", 8, 30, "Europe/London").toISOString(), "2026-11-12T08:30:00.000Z");
  assert.equal(zonedTime("2026-07-14", 8, 30, "Europe/London").toISOString(), "2026-07-14T07:30:00.000Z");
  // New York 8:30 am in November = 13:30 UTC = 7:00 pm IST
  assert.equal(zonedTime("2026-11-12", 8, 30, "America/New_York").toISOString(), "2026-11-12T13:30:00.000Z");
  assert.equal(todayIST(new Date("2026-11-11T20:00:00Z")), "2026-11-12");
});

test("default suggestions per audience, shown in IST", () => {
  const india = suggestPostTimes("2026-11-12", "IN");
  assert.match(india.primaryIST, /9:00\s?am IST/);
  assert.match(india.backupIST, /1:00\s?pm IST/);
  const uk = suggestPostTimes("2026-11-12", "UK");
  assert.match(uk.primaryIST, /2:00\s?pm IST/);
  const us = suggestPostTimes("2026-11-12", "US");
  assert.match(us.primaryIST, /7:00\s?pm IST/);
  assert.equal(india.dayQuality, "strong"); // Thursday
});

test("weekends are flagged", () => {
  assert.equal(dayQuality("2026-11-14", "IN"), "weak"); // Saturday
  assert.match(suggestPostTimes("2026-11-14", "IN").reason, /Weekends/);
  assert.equal(dayQuality("2026-11-13", "IN"), "good"); // Friday
});

test("learned hour wins only with 3+ samples", () => {
  const few = suggestPostTimes("2026-11-12", "IN", { "IN:18": { weight: 1.8, samples: 2 } });
  assert.match(few.primaryIST, /9:00/);
  const many = suggestPostTimes("2026-11-12", "IN", { "IN:18": { weight: 1.8, samples: 4 } });
  assert.match(many.primaryIST, /6:00\s?pm/);
  assert.match(many.reason, /done best/);
  const night = suggestPostTimes("2026-11-12", "IN", { "IN:2": { weight: 2, samples: 9 } });
  assert.match(night.primaryIST, /9:00/, "never suggests 2 am");
});

test("pillar rotation fills the biggest gap", () => {
  const pillars = [
    { key: "cs_strategy", name: "CS", target_share: 0.3 },
    { key: "leadership", name: "Lead", target_share: 0.2 },
    { key: "ai_in_cs", name: "AI", target_share: 0.2 },
    { key: "career", name: "Career", target_share: 0.2 },
    { key: "opinions", name: "Op", target_share: 0.1 },
  ];
  assert.deepEqual(choosePillars(pillars, {}).map((p) => p.key), ["cs_strategy", "leadership", "ai_in_cs"]);
  const after = choosePillars(pillars, { cs_strategy: 5, leadership: 3, ai_in_cs: 2 });
  assert.equal(after[0].key, "career");
  assert.equal(new Set(after.map((p) => p.key)).size, 3);
});

test("learning: career signals dominate, weights clamp, picks nudge", () => {
  assert.ok(scorePost({ recruiter_messages: 1 }) > scorePost({ impressions: 4000 }));
  const pub = (pillar: string, msgs: number, hourUTC: number) => ({ pillar, format: "sire", hook_type: "story", published_at: `2026-11-1${hourUTC % 9}T0${hourUTC}:00:00Z`, metrics: { recruiter_messages: msgs, impressions: 1000 } });
  const rows = computeWeights([pub("leadership", 3, 3), pub("leadership", 2, 3), pub("career", 0, 4)], [{ pillar: "career", format: "sire", picked: false }], "IN");
  const w = (d: string, k: string) => rows.find((r) => r.dimension === d && r.key === k)!;
  assert.ok(w("pillar", "leadership").weight > 1);
  assert.ok(w("pillar", "career").weight < 1);
  assert.ok(w("pillar", "career").weight >= 0.5);
  assert.equal(localHourOf("2026-11-12T03:30:00Z", "IN"), 9);
  assert.ok(rows.some((r) => r.dimension === "post_hour" && r.key === "IN:8"));
});
