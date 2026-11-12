import { test } from "node:test";
import assert from "node:assert/strict";
import { topicsSystem, writeSystem, reviewSystem, PostsSchema } from "../prompts/posts";
import { ExtractSchema } from "../prompts/interview";
import { LANGUAGE_RULES } from "../prompts/language-rules";

const o = { banned: ["leverage"], minWords: 120, maxWords: 220, maxHashtags: 3, allowEmoji: false };

test("starter prompts forbid invented experience and ask for a personalise tip", () => {
  const t = topicsSystem(true);
  assert.match(t, /STARTER MODE/);
  assert.match(t, /Do NOT invent personal events/);
  assert.match(t, /story_id to null/);
  const w = writeSystem({ ...o, starter: true });
  assert.match(w, /personalize_tip/);
  assert.match(reviewSystem(true), /NO specific personal claims/);
});

test("personal prompts tie posts to his stories and include the PRD language rules word for word", () => {
  assert.doesNotMatch(topicsSystem(false), /STARTER MODE/);
  assert.match(topicsSystem(false), /tie it to one of his stories/);
  const w = writeSystem(o);
  assert.ok(w.includes(LANGUAGE_RULES));
  assert.match(w, /first two lines decide everything/);
  assert.match(w, /recruiters and hiring managers notice/);
  assert.doesNotMatch(w, /personalize_tip/);
});

test("posts schema accepts an optional tip", () => {
  const r = PostsSchema.parse({ posts: [{ index: 0, body: "A post body that is long enough.", personalize_tip: "Add a real renewal." }] });
  assert.equal(r.posts[0].personalize_tip, "Add a real renewal.");
});

test("extraction accepts a model response with an omitted story body without losing the profile", () => {
  const parsed = ExtractSchema.parse({
    profile: { name: "Alex", target_roles: ["Senior CSM"] },
    stories: [{ title: "Renewal lesson", tags: ["renewal"] }, { title: "Real story", body: "I worked through a renewal risk.", tags: ["renewal"] }]
  });
  assert.equal(parsed.profile.name, "Alex");
  assert.equal(parsed.stories[0].body, "");
  assert.equal(parsed.stories[1].body, "I worked through a renewal risk.");
});
