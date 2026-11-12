"use server";

import { revalidatePath } from "next/cache";
import { requireUser } from "@/lib/auth/server";
import { sql } from "@/lib/db";
import { AINotConfiguredError } from "@/lib/ai";
import { adjustPost, NotEnoughProfileError, runGeneration, startRun } from "@/lib/generate";
import { after } from "next/server";
import { refreshWeights } from "@/lib/learning-db";
import { learnStyleFromEdit } from "@/lib/style-learning";
import type { Audience } from "@/lib/posting-time";

type Result<T = null> = { ok: true; data: T } | { ok: false; error: string };
const fail = (e: unknown): { ok: false; error: string } => ({
  ok: false,
  error: e instanceof AINotConfiguredError ? `AI is not set up: ${e.message}` : e instanceof NotEnoughProfileError ? e.message : e instanceof Error ? e.message : String(e),
});

/** Starts writing in the background and returns at once; the Today page refreshes until it's done. */
export async function generateNow(style: "balanced" | "leadership" | "checklist" | "starter" | "open_to_work" = "balanced"): Promise<Result> {
  try {
    const user = await requireUser();
    if (!["balanced", "leadership", "checklist", "starter", "open_to_work"].includes(style)) throw new Error("Choose a valid post style.");
    await sql`update profiles set style_prefs = jsonb_set(coalesce(style_prefs, '{}'::jsonb), '{content_style}', to_jsonb(${style}::text), true), updated_at = now() where user_id = ${user.id}`;
    const [busy] = await sql`select id from generation_runs where user_id = ${user.id} and status = 'running' and run_at > now() - interval '6 minutes'`;
    if (busy) return { ok: true, data: null };
    const runId = await startRun(user.id);
    after(() => runGeneration(user.id, runId, style));
    revalidatePath("/today");
    return { ok: true, data: null };
  } catch (e) {
    console.error("generateNow", e);
    return fail(e);
  }
}

async function own(userId: string, postId: string) {
  const [p] = await sql`select id from posts where id = ${postId} and user_id = ${userId}`;
  if (!p) throw new Error("Post not found.");
}

export async function recordCopy(postId: string): Promise<Result> {
  try {
    const user = await requireUser();
    await own(user.id, postId);
    await sql`insert into post_events (post_id, event) values (${postId}, 'copied')`;
    return { ok: true, data: null };
  } catch (e) {
    return fail(e);
  }
}

export async function saveEdit(postId: string, text: string): Promise<Result> {
  try {
    const user = await requireUser();
    const body = text.trim();
    if (body.length < 20) throw new Error("The post is too short.");
    await sql`update posts set final_body = ${body} where id = ${postId} and user_id = ${user.id}`;
    await sql`insert into post_events (post_id, event, diff) values (${postId}, 'edited', ${JSON.stringify({ kind: "manual" })}::jsonb)`;
    revalidatePath("/today");
    return { ok: true, data: null };
  } catch (e) {
    return fail(e);
  }
}

export async function adjust(postId: string, kind: "shorter" | "personal" | "rewrite"): Promise<Result<{ body: string }>> {
  try {
    const user = await requireUser();
    const r = await adjustPost(user.id, postId, kind);
    revalidatePath("/today");
    return { ok: true, data: { body: r.body } };
  } catch (e) {
    return fail(e);
  }
}

/** He posted it on LinkedIn. His final text becomes a voice sample so future posts sound more like him. */
export async function markPublished(postId: string, linkedinUrl: string, includedPs = false): Promise<Result> {
  try {
    const user = await requireUser();
    const [p] = await sql`select body, final_body, quality from posts where id = ${postId} and user_id = ${user.id}`;
    if (!p) throw new Error("Post not found.");
    const url = linkedinUrl.trim();
    if (url && !/^https:\/\/(www\.)?linkedin\.com\//.test(url)) throw new Error("That doesn't look like a LinkedIn link. Leave it empty if you don't have it.");
    const text = p.final_body ?? p.body;
    const quality = { ...(p.quality ?? {}), ps_used: includedPs && !!p.quality?.ps_line };
    await sql`update posts set status = 'published', published_at = now(), linkedin_url = ${url || null}, final_body = ${text}, quality = ${JSON.stringify(quality)}::jsonb where id = ${postId} and user_id = ${user.id}`;
    await sql`insert into post_events (post_id, event) values (${postId}, 'published')`;
    await sql`insert into voice_samples (user_id, text, source) values (${user.id}, ${text}, 'edited_post')`;
    await sql`delete from voice_samples where user_id = ${user.id} and source = 'edited_post' and id not in (select id from voice_samples where user_id = ${user.id} and source = 'edited_post' order by created_at desc limit 10)`;
    const [prof] = await sql`select primary_audience from profiles where user_id = ${user.id}`;
    await refreshWeights(user.id, (prof?.primary_audience ?? "IN") as Audience);
    // Learn his style from how he changed the draft (best effort; never blocks publishing).
    if (p.final_body && p.final_body.trim() !== p.body.trim()) {
      await learnStyleFromEdit(user.id, p.body, p.final_body).catch(() => {});
    }
    revalidatePath("/today");
    revalidatePath("/history");
    return { ok: true, data: null };
  } catch (e) {
    return fail(e);
  }
}

export async function skipPost(postId: string): Promise<Result> {
  try {
    const user = await requireUser();
    await sql`update posts set status = 'skipped' where id = ${postId} and user_id = ${user.id} and status = 'draft'`;
    await sql`insert into post_events (post_id, event) values (${postId}, 'skipped')`;
    revalidatePath("/today");
    return { ok: true, data: null };
  } catch (e) {
    return fail(e);
  }
}
