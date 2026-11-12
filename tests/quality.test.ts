import { test } from "node:test";
import assert from "node:assert/strict";
import { codeChecksPass, codeIssues, findBanned, flesch, runCodeChecks, similarity, syllables, toLinkedInText } from "../lib/quality";

const PLAIN = `I lost a big customer once. The product worked fine.

Nobody had called them in three months. They felt alone.

Here is what I do now:
- Call every new customer in week two.
- Ask what success looks like for them.
- Write it down and check it every month.

Customers stay when they see value. Not when the product is perfect.

What is the first sign of churn you watch for?

#CustomerSuccess #SaaS`;

const opts = { banned: ["leverage", "game-changer", "let that sink in", "—"], minWords: 40, maxWords: 220, maxHashtags: 3, allowEmoji: false };

test("plain post passes all code checks", () => {
  const c = runCodeChecks(PLAIN, opts);
  assert.ok(c.readability.flesch >= 60, `flesch ${c.readability.flesch}`);
  assert.ok(c.readability.avgSentenceWords < 15);
  assert.equal(c.hashtags.count, 2);
  assert.ok(codeChecksPass(c), JSON.stringify(c));
});

test("jargon-heavy text fails readability and banned words", () => {
  const bad = "Customer Success transformation requires a proactive, data-driven, cross-functional approach to maximising net revenue retention through scalable lifecycle orchestration that leverage organisational capabilities — let that sink in.";
  const c = runCodeChecks(bad, { ...opts, minWords: 10 });
  assert.equal(c.readability.pass, false);
  assert.deepEqual(c.banned.found.sort(), ["let that sink in", "leverage", "—"].sort());
  assert.ok(codeIssues(c).length >= 2);
});

test("banned words match whole words and hyphen variants only", () => {
  assert.deepEqual(findBanned("This is a game changer for us", ["game-changer"]), ["game-changer"]);
  assert.deepEqual(findBanned("We unlocked nothing", ["unlock"]), []);
});

test("length, hashtags and emoji", () => {
  const c = runCodeChecks("Short post here. #a #b #c #d 🚀", { ...opts, minWords: 50 });
  assert.equal(c.length.pass, false);
  assert.equal(c.hashtags.pass, false);
  assert.equal(c.emoji.pass, false);
});

test("syllables and flesch are sane", () => {
  assert.equal(syllables("cat"), 1);
  assert.equal(syllables("customer"), 3);
  assert.ok(flesch("The cat sat on the mat.").score > 90);
});

test("topic similarity catches repeats", () => {
  assert.ok(similarity("Why customer onboarding fails", "Why onboarding fails for new customers") > 0.5);
  assert.ok(similarity("Why customer onboarding fails", "Lessons from hiring my first CSM") < 0.2);
});

test("LinkedIn text cleanup", () => {
  assert.equal(toLinkedInText("**Bold** line  \n\n\n\nNext"), "Bold line\n\nNext");
});
