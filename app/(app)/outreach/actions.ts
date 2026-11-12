"use server";

import { revalidatePath } from "next/cache";
import { requireUser } from "@/lib/auth/server";
import { sql } from "@/lib/db";
import { AINotConfiguredError, chatJson } from "@/lib/ai";
import { getProfile, type Profile } from "@/lib/profile";
import { careerFacts } from "@/lib/open-to-work";
import { refreshWeights } from "@/lib/learning-db";
import type { Audience } from "@/lib/posting-time";
import { OUTREACH_SYSTEM, OutreachSchema, REPLY_SYSTEM, ReplySchema, type Outreach } from "@/prompts/outreach";

type Result<T = null> = { ok: true; data: T } | { ok: false; error: string };
const fail = (e: unknown): { ok: false; error: string } => ({ ok: false, error: e instanceof AINotConfiguredError ? `AI is not set up: ${e.message}` : e instanceof Error ? e.message : String(e) });
const clip = (v: FormDataEntryValue | null, n: number) => String(v ?? "").trim().slice(0, n);

function aboutHim(p: Profile): string {
  return [
    `Name: ${p.name ?? "-"}`,
    `Title: ${p.title ?? "-"}`,
    `Experience: ${p.years_exp ? `${p.years_exp} years` : "senior"} in Customer Success`,
    `Location: ${p.location ?? "-"}`,
    `Top achievements: ${(p.achievements ?? []).slice(0, 3).map((a) => a.text).join("; ") || "not shared yet (keep it general)"}`,
    careerFacts(p.availability ?? {}, p.target_roles ?? [], p.target_countries ?? []),
  ].join("\n");
}

export async function draftOutreach(form: FormData): Promise<Result<Outreach>> {
  try {
    const user = await requireUser();
    const p = await getProfile(user.id);
    if (!p) throw new Error("Set up your profile first.");
    const postId = clip(form.get("post_id"), 64);
    const [post] = postId ? await sql`select coalesce(final_body, body) as text from posts where id = ${postId} and user_id = ${user.id}` : [];
    const who = { recruiter: "a recruiter or talent partner", hiring_manager: "a hiring manager (Head/VP/Director of Customer Success)", cs_leader: "a Customer Success leader to network with", other: "a professional contact" }[clip(form.get("person_type"), 20)] ?? "a recruiter";
    const target = [
      `Writing to: ${who}`,
      clip(form.get("name"), 80) && `Their name: ${clip(form.get("name"), 80)}`,
      clip(form.get("company"), 80) && `Company: ${clip(form.get("company"), 80)}`,
      clip(form.get("role"), 160) && `Role or context: ${clip(form.get("role"), 160)}`,
      clip(form.get("context"), 600) && `Anything else he knows about them: ${clip(form.get("context"), 600)}`,
      post && `A recent post of his they may find relevant (you may mention it in one line):\n${String(post.text).slice(0, 800)}`,
    ]
      .filter(Boolean)
      .join("\n");
    const data = await chatJson(OutreachSchema, { system: OUTREACH_SYSTEM, messages: [{ role: "user", content: `ABOUT HIM\n${aboutHim(p)}\n\nTHE PERSON\n${target}` }], maxTokens: 900 });
    return { ok: true, data: { ...data, connection_note: data.connection_note.slice(0, 300) } };
  } catch (e) {
    return fail(e);
  }
}

export async function draftReply(form: FormData): Promise<Result<{ reply: string; fit_note: string }>> {
  try {
    const user = await requireUser();
    const p = await getProfile(user.id);
    if (!p) throw new Error("Set up your profile first.");
    const msg = clip(form.get("message"), 3000);
    if (msg.length < 10) throw new Error("Paste the message you received.");
    const data = await chatJson(ReplySchema, { system: REPLY_SYSTEM, messages: [{ role: "user", content: `ABOUT HIM\n${aboutHim(p)}\n\nTHE MESSAGE HE RECEIVED\n${msg}` }], maxTokens: 700 });
    return { ok: true, data };
  } catch (e) {
    return fail(e);
  }
}

/** Log a conversation. If it came from a post, that post gets credit and the learning loop updates. */
export async function logConversation(form: FormData): Promise<Result> {
  try {
    const user = await requireUser();
    const name = clip(form.get("name"), 120);
    if (!name) throw new Error("Add the person's name.");
    const postId = clip(form.get("source_post_id"), 64) || null;
    if (postId) {
      const [own] = await sql`select id from posts where id = ${postId} and user_id = ${user.id}`;
      if (!own) throw new Error("That post was not found.");
    }
    const pick = <T extends string>(v: string, allowed: T[], d: T): T => (allowed.includes(v as T) ? (v as T) : d);
    await sql`
      insert into recruiter_conversations (user_id, name, company, person_type, channel, started_by, source_post_id, role_title, notes)
      values (${user.id}, ${name}, ${clip(form.get("company"), 120) || null},
        ${pick(clip(form.get("person_type"), 20), ["recruiter", "hiring_manager", "cs_leader", "other"], "recruiter")},
        ${pick(clip(form.get("channel"), 20), ["linkedin_dm", "linkedin_comment", "email", "referral", "other"], "linkedin_dm")},
        ${pick(clip(form.get("started_by"), 10), ["them", "me"], "them")},
        ${postId}, ${clip(form.get("role_title"), 160) || null}, ${clip(form.get("notes"), 1000) || null})`;
    if (postId) {
      const [prof] = await sql`select primary_audience from profiles where user_id = ${user.id}`;
      await refreshWeights(user.id, (prof?.primary_audience ?? "IN") as Audience);
    }
    revalidatePath("/outreach");
    revalidatePath("/");
    return { ok: true, data: null };
  } catch (e) {
    return fail(e);
  }
}


export async function addNetworkPerson(form: FormData): Promise<Result> {
  try {
    const user = await requireUser();
    const name = clip(form.get("name"), 120);
    const title = clip(form.get("title"), 160);
    const company = clip(form.get("company"), 120);
    const country = clip(form.get("country"), 40);
    const linkedinUrl = clip(form.get("linkedin_url"), 500);
    const note = clip(form.get("relevance_note"), 500);
    if (!name) throw new Error("Add the person's name.");
    let parsed: URL;
    try { parsed = new URL(linkedinUrl); } catch { throw new Error("Enter a valid LinkedIn profile URL."); }
    if (parsed.protocol !== "https:" || !["linkedin.com", "www.linkedin.com"].includes(parsed.hostname) || !parsed.pathname.startsWith("/in/")) throw new Error("Use a public LinkedIn profile URL such as linkedin.com/in/...");
    const [count] = await sql`select count(*)::int as n from people where user_id = ${user.id} and created_at >= date_trunc('day', now())`;
    if (Number(count?.n ?? 0) >= 25) throw new Error("You've reached today's 25-profile target. Continue tomorrow.");
    const [existing] = await sql`select id from people where user_id = ${user.id} and linkedin_url = ${parsed.toString()} limit 1`;
    if (existing) throw new Error("You've already saved this profile.");
    await sql`insert into people (user_id,name,title,company,country,linkedin_url,relevance_note) values (${user.id},${name},${title||null},${company||null},${country||null},${parsed.toString()},${note||null})`;
    revalidatePath("/outreach");
    return {ok:true,data:null};
  } catch(e) { return fail(e); }
}

export async function updateNetworkPersonStatus(id: string, status: string): Promise<Result> {
  try {
    const user = await requireUser();
    if (!["to_connect","request_sent","connected","talking"].includes(status)) throw new Error("Unknown networking status.");
    await sql`update people set status = ${status} where id = ${id} and user_id = ${user.id}`;
    revalidatePath("/outreach");
    return {ok:true,data:null};
  } catch(e) { return fail(e); }
}

export async function deleteNetworkPerson(id: string): Promise<Result> {
  try {
    const user = await requireUser();
    await sql`delete from people where id = ${id} and user_id = ${user.id}`;
    revalidatePath("/outreach");
    return {ok:true,data:null};
  } catch(e) { return fail(e); }
}

export async function updateConversationStatus(id: string, status: string): Promise<Result> {
  try {
    const user = await requireUser();
    if (!["new", "talking", "interview", "offer", "closed"].includes(status)) throw new Error("Unknown status.");
    await sql`update recruiter_conversations set status = ${status}, updated_at = now() where id = ${id} and user_id = ${user.id}`;
    revalidatePath("/outreach");
    return { ok: true, data: null };
  } catch (e) {
    return fail(e);
  }
}
