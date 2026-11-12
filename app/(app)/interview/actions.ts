"use server";

import { revalidatePath } from "next/cache";
import { requireUser } from "@/lib/auth/server";
import { sql } from "@/lib/db";
import { AINotConfiguredError, chat, chatJson, type ChatMessage } from "@/lib/ai";
import { EXTRACT_SYSTEM, ExtractSchema, INTERVIEW_SYSTEM, type Extracted } from "@/prompts/interview";
import { applyExtracted } from "@/lib/profile";

export interface SessionView {
  id: string;
  messages: ChatMessage[];
  status: string;
  extracted: Extracted | null;
}

const OPENING: ChatMessage = {
  role: "assistant",
  content: "Hi! I'll ask you short questions about your Customer Success career, one at a time. Speak or type, whichever is easier. To start: what is your current role, and what kind of customers do you look after?",
};

type Result<T> = { ok: true; data: T } | { ok: false; error: string };
const fail = (e: unknown): { ok: false; error: string } => ({
  ok: false,
  error: e instanceof AINotConfiguredError ? `AI is not set up: ${e.message}` : e instanceof Error ? e.message : String(e),
});

async function load(userId: string, id: string): Promise<SessionView> {
  const [row] = await sql`select id, messages, status, extracted from interview_sessions where id = ${id} and user_id = ${userId}`;
  if (!row) throw new Error("Interview session not found.");
  return row as SessionView;
}

/** The open session (in progress or waiting for review), or a fresh one. */
export async function getOrStartSession(): Promise<SessionView> {
  const user = await requireUser();
  const [open] = await sql`
    select id, messages, status, extracted from interview_sessions
    where user_id = ${user.id} and status in ('in_progress','pending_review')
    order by started_at desc limit 1`;
  if (open) return open as SessionView;
  const [row] = await sql`insert into interview_sessions (user_id, messages) values (${user.id}, ${JSON.stringify([OPENING])}::jsonb) returning id, messages, status, extracted`;
  return row as SessionView;
}

export async function sendMessage(id: string, text: string): Promise<Result<ChatMessage[]>> {
  try {
    const user = await requireUser();
    const s = await load(user.id, id);
    if (s.status !== "in_progress") throw new Error("This session is finished. Start a new one.");
    const clean = text.trim().slice(0, 4000);
    if (!clean) throw new Error("Say or type something first.");
    const messages: ChatMessage[] = [...s.messages, { role: "user", content: clean }];
    // Keep the request small for free-tier limits: opening + last 30 turns.
    const context = messages.length > 31 ? [messages[0], ...messages.slice(-30)] : messages;
    const reply = await chat({ system: INTERVIEW_SYSTEM, messages: withLeadingUser(context), maxTokens: 300, temperature: 0.6 });
    const next: ChatMessage[] = [...messages, { role: "assistant", content: reply.trim() }];
    await sql`update interview_sessions set messages = ${JSON.stringify(next)}::jsonb where id = ${id} and user_id = ${user.id}`;
    return { ok: true, data: next };
  } catch (e) {
    return fail(e);
  }
}

/** Chat APIs want the first message to be from the user; fold our opening line into it. */
function withLeadingUser(msgs: ChatMessage[]): ChatMessage[] {
  if (msgs[0]?.role !== "assistant") return msgs;
  const [first, ...rest] = msgs;
  return [{ role: "user", content: `(You opened the interview by asking: "${first.content}")` }, ...rest];
}

export async function finishSession(id: string): Promise<Result<Extracted>> {
  try {
    const user = await requireUser();
    const s = await load(user.id, id);
    const userTurns = s.messages.filter((m) => m.role === "user").length;
    if (userTurns < 2) throw new Error("Answer at least a couple of questions before finishing.");
    const transcript = s.messages.map((m) => `${m.role === "user" ? "HIM" : "INTERVIEWER"}: ${m.content}`).join("\n\n");
    const extracted = await chatJson(ExtractSchema, {
      system: EXTRACT_SYSTEM,
      messages: [{ role: "user", content: `Interview transcript:\n\n${transcript.slice(-30000)}` }],
      maxTokens: 3000,
    });
    await sql`update interview_sessions set extracted = ${JSON.stringify(extracted)}::jsonb, status = 'pending_review' where id = ${id} and user_id = ${user.id}`;
    return { ok: true, data: extracted };
  } catch (e) {
    return fail(e);
  }
}

/** Save only what he kept on the review screen. */
export async function approveSession(id: string, kept: Extracted): Promise<Result<null>> {
  try {
    const user = await requireUser();
    await load(user.id, id);
    const parsed = ExtractSchema.parse(kept);
    await applyExtracted(user.id, parsed);
    await sql`update interview_sessions set status = 'approved', extracted = ${JSON.stringify(parsed)}::jsonb where id = ${id} and user_id = ${user.id}`;
    revalidatePath("/");
    revalidatePath("/profile");
    return { ok: true, data: null };
  } catch (e) {
    return fail(e);
  }
}

export async function backToInterview(id: string): Promise<Result<null>> {
  const user = await requireUser();
  await sql`update interview_sessions set status = 'in_progress' where id = ${id} and user_id = ${user.id} and status = 'pending_review'`;
  return { ok: true, data: null };
}

export async function discardSession(id: string): Promise<Result<null>> {
  const user = await requireUser();
  await sql`update interview_sessions set status = 'discarded' where id = ${id} and user_id = ${user.id}`;
  return { ok: true, data: null };
}
