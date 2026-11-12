import type { z } from "zod";

/**
 * One AI layer for the whole app. Switch provider with env vars only:
 *   AI_PROVIDER=groq        (free tier; default)  needs GROQ_API_KEY
 *   AI_PROVIDER=openrouter  (free models)         needs OPENROUTER_API_KEY
 *   AI_PROVIDER=xai         (Grok)                needs XAI_API_KEY and AI_MODEL
 *   AI_PROVIDER=anthropic   (Claude)              needs ANTHROPIC_API_KEY
 *   AI_MODEL=...            optional override of the default model
 */
export type ChatMessage = { role: "user" | "assistant"; content: string };

interface Provider {
  name: string;
  keyEnv: string;
  defaultModel?: string;
  call: (o: CallOpts & { key: string; model: string }) => Promise<string>;
}

interface CallOpts {
  system: string;
  messages: ChatMessage[];
  json?: boolean;
  maxTokens?: number;
  temperature?: number;
}

/** Models we prefer, best first. Groq retires models often, so the app checks what is actually available. */
const GROQ_PREFERRED = ["openai/gpt-oss-120b", "qwen/qwen3.8-27b", "openai/gpt-oss-20b"];
const modelCache = new Map<string, string>();

/** Ask the provider which models exist and pick the first preferred one that is available. */
export async function pickAvailableModel(baseUrl: string, key: string, preferred: string[], fetchImpl: typeof fetch = fetch): Promise<string | null> {
  const res = await fetchImpl(`${baseUrl}/models`, { headers: { Authorization: `Bearer ${key}` } });
  if (!res.ok) return null;
  const data = await res.json();
  const ids = new Set<string>((data.data ?? []).filter((m: any) => m.active !== false).map((m: any) => m.id));
  return preferred.find((m) => ids.has(m)) ?? null;
}

/** Reasoning models (gpt-oss) spend tokens thinking; keep that short and leave room for the answer. */
const isReasoning = (model: string) => /gpt-oss|qwen3/i.test(model);

function openAICompatible(baseUrl: string, preferred: string[] = []): Provider["call"] {
  const send = (key: string, body: object) =>
    fetch(`${baseUrl}/chat/completions`, {
      method: "POST",
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
  return async ({ key, model, system, messages, json, maxTokens, temperature }) => {
    const pinned = !!process.env.AI_MODEL;
    let useModel = (!pinned && modelCache.get(baseUrl)) || model;
    const build = (m: string, withJson: boolean) => ({
      model: m,
      messages: [{ role: "system", content: system }, ...messages],
      max_tokens: (maxTokens ?? 1500) + (isReasoning(m) ? 1200 : 0),
      temperature: temperature ?? 0.7,
      ...(/gpt-oss/i.test(m) ? { reasoning_effort: "low" } : {}),
      ...(withJson ? { response_format: { type: "json_object" } } : {}),
    });

    let res = await send(key, build(useModel, !!json));
    // The model was retired: find one that exists and try again (unless the owner pinned AI_MODEL).
    if (res.status === 404 && !pinned && preferred.length) {
      const text = await res.text();
      if (!/model_not_found|does not exist/i.test(text)) throw new AIError(404, text);
      const next = await pickAvailableModel(baseUrl, key, preferred.filter((m) => m !== useModel));
      if (!next) throw new AIError(404, text);
      console.warn("ai:model-switch", useModel, "->", next);
      modelCache.set(baseUrl, next);
      useModel = next;
      res = await send(key, build(useModel, !!json));
    }
    if (!res.ok && json && res.status === 400) {
      // Groq rejects replies its JSON validator dislikes ("json_validate_failed"); retry as plain text,
      // the caller extracts the JSON itself.
      const text = await res.text();
      if (!/json_validate_failed|response_format/i.test(text)) throw new AIError(res.status, text);
      res = await send(key, build(useModel, false));
    }
    if (!res.ok) throw new AIError(res.status, await res.text(), retryAfter(res));
    const data = await res.json();
    if (!pinned) modelCache.set(baseUrl, useModel);
    return data.choices?.[0]?.message?.content ?? "";
  };
}

const anthropicCall: Provider["call"] = async ({ key, model, system, messages, json, maxTokens, temperature }) => {
  const res = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: { "x-api-key": key, "anthropic-version": "2023-06-01", "Content-Type": "application/json" },
    body: JSON.stringify({
      model,
      system: json ? `${system}\n\nRespond with a single JSON object and nothing else.` : system,
      messages,
      max_tokens: maxTokens ?? 1500,
      temperature: temperature ?? 0.7,
    }),
  });
  if (!res.ok) throw new AIError(res.status, await res.text(), retryAfter(res));
  const data = await res.json();
  return (data.content ?? []).map((b: any) => b.text ?? "").join("");
};

const PROVIDERS: Record<string, Provider> = {
  groq: { name: "Groq", keyEnv: "GROQ_API_KEY", defaultModel: GROQ_PREFERRED[0], call: openAICompatible("https://api.groq.com/openai/v1", GROQ_PREFERRED) },
  openrouter: { name: "OpenRouter", keyEnv: "OPENROUTER_API_KEY", defaultModel: "meta-llama/llama-3.3-70b-instruct:free", call: openAICompatible("https://openrouter.ai/api/v1") },
  xai: { name: "xAI", keyEnv: "XAI_API_KEY", call: openAICompatible("https://api.x.ai/v1") },
  anthropic: { name: "Anthropic", keyEnv: "ANTHROPIC_API_KEY", defaultModel: "claude-sonnet-5-5", call: anthropicCall },
};

/** Seconds to wait from a 429 response (Retry-After header), if given. */
function retryAfter(res: Response): number | undefined {
  const v = res.headers.get("retry-after");
  const n = v ? Number(v) : NaN;
  return Number.isFinite(n) ? n : undefined;
}

export class AIError extends Error {
  constructor(public status: number, body: string, public retryAfterSec?: number) {
    super(status === 429 ? "The AI service's free limit was reached. Try again in a minute." : `AI request failed (${status}): ${body.slice(0, 300)}`);
  }
}

export class AINotConfiguredError extends Error {}

/** Which provider/model is active, and whether its key is set. Safe to show in the UI. */
export function aiStatus() {
  const id = (process.env.AI_PROVIDER ?? "groq").toLowerCase();
  const p = PROVIDERS[id];
  if (!p) return { configured: false, provider: id, model: null, problem: `Unknown AI_PROVIDER "${id}". Use groq, openrouter, xai or anthropic.` };
  const model = process.env.AI_MODEL || p.defaultModel || null;
  if (!process.env[p.keyEnv]) return { configured: false, provider: p.name, model, problem: `Add ${p.keyEnv} in Vercel → Settings → Environment Variables.` };
  if (!model) return { configured: false, provider: p.name, model, problem: "Set AI_MODEL for this provider." };
  return { configured: true, provider: p.name, model, problem: null };
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** Plain text reply. On a rate limit (free tiers), waits and retries up to twice. */
export async function chat(opts: CallOpts): Promise<string> {
  const s = aiStatus();
  if (!s.configured) throw new AINotConfiguredError(s.problem!);
  const p = PROVIDERS[(process.env.AI_PROVIDER ?? "groq").toLowerCase()];
  for (let attempt = 0; ; attempt++) {
    try {
      return await p.call({ ...opts, key: process.env[p.keyEnv]!, model: s.model! });
    } catch (e) {
      if (!(e instanceof AIError) || e.status !== 429 || attempt >= 2) throw e;
      await sleep(Math.min(e.retryAfterSec ?? 8 * (attempt + 1), 25) * 1000);
    }
  }
}

/** Pull the first JSON object out of a reply (models sometimes wrap it in prose or code fences). */
export function extractJson(text: string): unknown {
  const fenced = text.match(/```(?:json)?\s*([\s\S]*?)```/);
  const body = fenced ? fenced[1] : text;
  const start = body.indexOf("{");
  const end = body.lastIndexOf("}");
  if (start === -1 || end <= start) throw new Error("No JSON object in AI reply");
  return JSON.parse(body.slice(start, end + 1));
}

/** JSON reply validated against a schema; retries once with the validation error. */
export async function chatJson<T>(schema: z.ZodType<T>, opts: CallOpts): Promise<T> {
  let messages = opts.messages;
  for (let attempt = 0; attempt < 2; attempt++) {
    const text = await chat({ ...opts, messages, json: true, temperature: opts.temperature ?? 0.3 });
    try {
      return schema.parse(extractJson(text));
    } catch (e: any) {
      if (attempt === 1) throw new Error(`AI returned invalid JSON: ${e.message?.slice(0, 300)}`);
      messages = [...messages, { role: "assistant", content: text }, { role: "user", content: `That was not valid. Fix it and return only the JSON object. Error: ${e.message?.slice(0, 500)}` }];
    }
  }
  throw new Error("unreachable");
}
