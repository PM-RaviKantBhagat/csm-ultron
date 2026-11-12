"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireUser } from "@/lib/auth/server";
import { sql } from "@/lib/db";
import { AINotConfiguredError, chatJson } from "@/lib/ai";
import { auditInput } from "@/lib/linkedin";
import { AUDIT_SYSTEM, AuditSchema, type Audit } from "@/prompts/linkedin-audit";

const ImportSchema = z.object({
  posts: z.array(z.object({ date: z.string(), text: z.string().max(5000), url: z.string().optional() })).max(2000),
  profile: z.object({
    headline: z.string().optional(),
    summary: z.string().optional(),
    industry: z.string().optional(),
    positions: z.array(z.object({ company: z.string(), title: z.string(), description: z.string().optional(), location: z.string().optional(), started: z.string().optional(), finished: z.string().optional() })).max(100),
  }),
});

type Result<T> = { ok: true; data: T } | { ok: false; error: string };

/** Save the parsed export, refresh voice samples from his own posts, then run the audit. */
export async function importAndAudit(input: z.infer<typeof ImportSchema>): Promise<Result<Audit>> {
  try {
    const user = await requireUser();
    const data = ImportSchema.parse(input);
    const [row] = await sql`
      insert into linkedin_imports (user_id, posts_count, posts, profile)
      values (${user.id}, ${data.posts.length}, ${JSON.stringify(data.posts)}::jsonb, ${JSON.stringify(data.profile)}::jsonb)
      returning id`;

    // His own recent, substantial posts become voice samples for the post writer.
    const samples = data.posts.filter((p) => p.text.split(/\s+/).length >= 40).slice(0, 5);
    await sql`delete from voice_samples where user_id = ${user.id} and source = 'linkedin_import'`;
    for (const s of samples) await sql`insert into voice_samples (user_id, text, source) values (${user.id}, ${s.text}, 'linkedin_import')`;

    if (data.posts.length === 0 && !data.profile.headline) {
      await sql`update linkedin_imports set status = 'failed' where id = ${row.id}`;
      return { ok: false, error: "No posts or profile found in that file. Make sure you uploaded the full LinkedIn data export ZIP." };
    }

    const audit = await chatJson(AuditSchema, {
      system: AUDIT_SYSTEM,
      messages: [{ role: "user", content: auditInput(data) }],
      maxTokens: 2500,
    });
    await sql`update linkedin_imports set audit_report = ${JSON.stringify(audit)}::jsonb, status = 'audited' where id = ${row.id}`;
    revalidatePath("/linkedin");
    revalidatePath("/");
    return { ok: true, data: audit };
  } catch (e) {
    return { ok: false, error: e instanceof AINotConfiguredError ? `AI is not set up: ${e.message}` : e instanceof Error ? e.message : String(e) };
  }
}

/** Re-run the audit on the latest import (for example after switching AI provider). */
export async function rerunAudit(): Promise<Result<Audit>> {
  try {
    const user = await requireUser();
    const [row] = await sql`select id, posts, profile from linkedin_imports where user_id = ${user.id} order by uploaded_at desc limit 1`;
    if (!row) return { ok: false, error: "Upload your LinkedIn export first." };
    const audit = await chatJson(AuditSchema, {
      system: AUDIT_SYSTEM,
      messages: [{ role: "user", content: auditInput({ posts: row.posts, profile: row.profile }) }],
      maxTokens: 2500,
    });
    await sql`update linkedin_imports set audit_report = ${JSON.stringify(audit)}::jsonb, status = 'audited' where id = ${row.id}`;
    revalidatePath("/linkedin");
    return { ok: true, data: audit };
  } catch (e) {
    return { ok: false, error: e instanceof AINotConfiguredError ? `AI is not set up: ${e.message}` : e instanceof Error ? e.message : String(e) };
  }
}
