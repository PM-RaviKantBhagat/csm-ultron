import { test } from "node:test";
import assert from "node:assert/strict";
import { availabilityLine, careerFacts, needsCareerUpdate, CAREER_UPDATE_RULES } from "../lib/open-to-work";
import { mergeNotes } from "../lib/style-learning";
import { withConversations } from "../lib/learning-db";
import { scorePost } from "../lib/learning";
import { OUTREACH_SYSTEM, OutreachSchema } from "../prompts/outreach";
import { findBanned } from "../lib/quality";

test("availability line is specific and confident", () => {
  const line = availabilityLine({ work_mode: "remote" }, ["Head of Customer Success", "Senior CSM"], ["IN", "UK", "US"]);
  assert.equal(line, "P.S. I'm open to Head of Customer Success and Senior CSM roles at AI, SaaS and software companies in India, the UK and the US (remote). If you're hiring or know a team that is, I'd love to talk.");
  assert.doesNotMatch(line, /please|desperate|any job/i);
  assert.deepEqual(findBanned(line, ["—", "leverage"]), []);
  const fallback = availabilityLine({}, [], []);
  assert.match(fallback, /Senior Customer Success and Head of Customer Success/);
});

test("career update once a week", () => {
  const now = Date.parse("2026-11-12T00:00:00Z");
  assert.equal(needsCareerUpdate(null, now), true);
  assert.equal(needsCareerUpdate("2026-11-09T00:00:00Z", now), false);
  assert.equal(needsCareerUpdate("2026-11-05T00:00:00Z", now), true);
  assert.match(careerFacts({ notice: "Immediately" }, ["Head of CS"], ["IN"]), /OPEN TO WORK[\s\S]*Immediately/);
  assert.match(CAREER_UPDATE_RULES, /overrides the rule/);
});

test("style notes: newest wins, near-duplicates replaced, capped", () => {
  const merged = mergeNotes(["Open with a question", "Use one hashtag"], ["open with a question, not a stat", "Shorter last line"]);
  assert.deepEqual(merged, ["Use one hashtag", "open with a question, not a stat", "Shorter last line"]);
  assert.equal(mergeNotes(Array.from({ length: 20 }, (_, i) => `rule ${i}`), ["new"]).length, 12);
});

test("a logged conversation counts as a recruiter message on its post", () => {
  assert.equal(withConversations(null, 0), null);
  assert.equal(withConversations(null, 2)!.recruiter_messages, 2);
  assert.equal(withConversations({ recruiter_messages: 5, impressions: 100 }, 1)!.recruiter_messages, 5);
  assert.ok(scorePost(withConversations({ impressions: 200 }, 1)!) > scorePost({ impressions: 5000 }));
});

test("outreach prompt guards", () => {
  assert.match(OUTREACH_SYSTEM, /Never invent numbers/);
  assert.match(OUTREACH_SYSTEM, /280 characters/);
  assert.throws(() => OutreachSchema.parse({ connection_note: "x".repeat(500), short_dm: "a", email_subject: "b", email_body: "c" }));
});
