"use server";

import { revalidatePath } from "next/cache";
import { requireUser } from "@/lib/auth/server";
import { sql } from "@/lib/db";
import { refreshWeights } from "@/lib/learning-db";
import type { Audience } from "@/lib/posting-time";

const FIELDS = ["impressions", "reactions", "comments", "relevant_comments", "profile_visits", "recruiter_messages"] as const;

export async function saveMetrics(postId: string, form: FormData): Promise<{ ok: boolean; error?: string }> {
  try {
    const user = await requireUser();
    const [p] = await sql`select id from posts where id = ${postId} and user_id = ${user.id} and status = 'published'`;
    if (!p) throw new Error("Only published posts can have numbers.");
    const v = Object.fromEntries(
      FIELDS.map((f) => {
        const raw = String(form.get(f) ?? "").replace(/[,\s]/g, "");
        const n = raw === "" ? null : Number(raw);
        if (n !== null && (!Number.isFinite(n) || n < 0)) throw new Error(`"${f.replace("_", " ")}" must be a positive number.`);
        return [f, n === null ? null : Math.round(n)];
      }),
    );
    await sql`
      insert into post_metrics (post_id, impressions, reactions, comments, relevant_comments, profile_visits, recruiter_messages)
      values (${postId}, ${v.impressions}, ${v.reactions}, ${v.comments}, ${v.relevant_comments}, ${v.profile_visits}, ${v.recruiter_messages})`;
    const [prof] = await sql`select primary_audience from profiles where user_id = ${user.id}`;
    await refreshWeights(user.id, (prof?.primary_audience ?? "IN") as Audience);
    revalidatePath("/history");
    return { ok: true };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : String(e) };
  }
}
