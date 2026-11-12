import { test, beforeEach } from "node:test";
import assert from "node:assert/strict";
import { z } from "zod";
import { aiStatus, chat, chatJson, extractJson, AINotConfiguredError } from "../lib/ai";

const env = { ...process.env };
beforeEach(() => {
  process.env = { ...env };
  delete process.env.AI_PROVIDER;
  delete process.env.AI_MODEL;
  delete process.env.GROQ_API_KEY;
});

test("defaults to Groq and reports a missing key", () => {
  const s = aiStatus();
  assert.equal(s.configured, false);
  assert.equal(s.provider, "Groq");
  assert.match(s.problem!, /GROQ_API_KEY/);
});

test("xai needs a model; unknown provider is reported", () => {
  process.env.AI_PROVIDER = "xai";
  process.env.XAI_API_KEY = "x";
  assert.match(aiStatus().problem!, /AI_MODEL/);
  process.env.AI_PROVIDER = "nope";
  assert.match(aiStatus().problem!, /Unknown AI_PROVIDER/);
});

test("chat throws a clear error when not configured", async () => {
  await assert.rejects(chat({ system: "s", messages: [{ role: "user", content: "hi" }] }), AINotConfiguredError);
});

test("extractJson handles fences and surrounding prose", () => {
  assert.deepEqual(extractJson('Sure!\n```json\n{"a":1}\n```'), { a: 1 });
  assert.deepEqual(extractJson('Here: {"b":[1,2]} done'), { b: [1, 2] });
  assert.throws(() => extractJson("no json"));
});

test("Groq call shape and JSON retry", async () => {
  process.env.GROQ_API_KEY = "gsk_test";
  const bodies: any[] = [];
  const replies = ['{"n": "not a number"}', '{"n": 3}'];
  globalThis.fetch = (async (url: any, init: any) => {
    assert.equal(String(url), "https://api.groq.com/openai/v1/chat/completions");
    assert.equal(init.headers.Authorization, "Bearer gsk_test");
    bodies.push(JSON.parse(init.body));
    return new Response(JSON.stringify({ choices: [{ message: { content: replies.shift() } }] }), { status: 200 });
  }) as typeof fetch;
  const r = await chatJson(z.object({ n: z.number() }), { system: "sys", messages: [{ role: "user", content: "go" }] });
  assert.equal(r.n, 3);
  assert.equal(bodies.length, 2);
  assert.equal(bodies[0].model, "openai/gpt-oss-120b");
  assert.equal(bodies[0].reasoning_effort, "low");
  assert.equal(bodies[0].messages[0].role, "system");
  assert.deepEqual(bodies[0].response_format, { type: "json_object" });
  assert.equal(bodies[1].messages.at(-1).role, "user");
});

test("429 retries after Retry-After, then succeeds", async () => {
  process.env.GROQ_API_KEY = "gsk_test";
  let calls = 0;
  globalThis.fetch = (async () => {
    calls++;
    if (calls === 1) return new Response("rate", { status: 429, headers: { "retry-after": "0" } });
    return new Response(JSON.stringify({ choices: [{ message: { content: "ok" } }] }), { status: 200 });
  }) as typeof fetch;
  assert.equal(await chat({ system: "s", messages: [{ role: "user", content: "hi" }] }), "ok");
  assert.equal(calls, 2);
});

test("429 becomes a friendly message after retries", async () => {
  process.env.GROQ_API_KEY = "gsk_test";
  globalThis.fetch = (async () => new Response("rate", { status: 429, headers: { "retry-after": "0" } })) as typeof fetch;
  await assert.rejects(chat({ system: "s", messages: [{ role: "user", content: "hi" }] }), /free limit/);
});

test("Groq json_validate_failed falls back to plain text", async () => {
  process.env.GROQ_API_KEY = "gsk_test";
  const bodies: any[] = [];
  globalThis.fetch = (async (_u: any, init: any) => {
    const b = JSON.parse(init.body);
    bodies.push(b);
    if (b.response_format) return new Response(JSON.stringify({ error: { code: "json_validate_failed" } }), { status: 400 });
    return new Response(JSON.stringify({ choices: [{ message: { content: 'Here you go: {"n": 7}' } }] }), { status: 200 });
  }) as typeof fetch;
  const r = await chatJson(z.object({ n: z.number() }), { system: "Return JSON", messages: [{ role: "user", content: "go" }] });
  assert.equal(r.n, 7);
  assert.equal(bodies.length, 2);
  assert.equal(bodies[1].response_format, undefined);
});

test("retired model: picks an available one from the provider's list and retries", async () => {
  process.env.GROQ_API_KEY = "gsk_test";
  const seen: string[] = [];
  globalThis.fetch = (async (url: any, init: any) => {
    const u = String(url);
    if (u.endsWith("/models")) return new Response(JSON.stringify({ data: [{ id: "qwen/qwen3.8-27b", active: true }, { id: "whisper-large-v3", active: true }] }), { status: 200 });
    const b = JSON.parse(init.body);
    seen.push(b.model);
    if (b.model === "openai/gpt-oss-120b") return new Response(JSON.stringify({ error: { code: "model_not_found", message: "The model does not exist" } }), { status: 404 });
    return new Response(JSON.stringify({ choices: [{ message: { content: "hello" } }] }), { status: 200 });
  }) as typeof fetch;
  // A fresh module instance so the model cache starts empty.
  const fresh = await import("../lib/ai.ts?retired=" + Date.now());
  assert.equal(await fresh.chat({ system: "s", messages: [{ role: "user", content: "hi" }] }), "hello");
  assert.deepEqual(seen, ["openai/gpt-oss-120b", "qwen/qwen3.8-27b"]);
  assert.equal(await fresh.chat({ system: "s", messages: [{ role: "user", content: "again" }] }), "hello");
  assert.equal(seen.at(-1), "qwen/qwen3.8-27b", "remembers the working model");
});
