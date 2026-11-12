"use server";

import { revalidatePath } from "next/cache";
import { requireUser } from "@/lib/auth/server";
import { sql } from "@/lib/db";

const lines = (v: FormDataEntryValue | null) =>
  String(v ?? "")
    .split("\n")
    .map((s) => s.trim())
    .filter(Boolean);

export async function saveProfile(form: FormData) {
  const user = await requireUser();
  const career = lines(form.get("career_history")).map((l) => {
    const [company = "", role = "", years = "", ...rest] = l.split("|").map((s) => s.trim());
    return { company, role, years, notes: rest.join(" | ") };
  });
  const achievements = lines(form.get("achievements")).map((text) => ({ text, metric: /\d/.test(text) ? text.match(/[\d.,]+\s*%?/)?.[0] ?? null : null }));
  const years = Number(form.get("years_exp"));
  const audience = String(form.get("primary_audience") ?? "IN");
  const minWords = Number(form.get("min_words")) || 120;
  const maxWords = Number(form.get("max_words")) || 220;

  await sql`
    insert into profiles (user_id) values (${user.id}) on conflict (user_id) do nothing`;
  await sql`
    update profiles set
      name = ${String(form.get("name") ?? "").trim() || null},
      title = ${String(form.get("title") ?? "").trim() || null},
      years_exp = ${Number.isFinite(years) && years > 0 ? years : null},
      location = ${String(form.get("location") ?? "").trim() || null},
      target_roles = ${lines(form.get("target_roles"))},
      target_countries = ${form.getAll("target_countries").map(String)},
      primary_audience = ${["IN", "UK", "US"].includes(audience) ? audience : "IN"},
      career_history = ${JSON.stringify(career)}::jsonb,
      achievements = ${JSON.stringify(achievements)}::jsonb,
      opinions = ${JSON.stringify(lines(form.get("opinions")))}::jsonb,
      avoid_topics = ${lines(form.get("avoid_topics"))},
      banned_names = ${lines(form.get("banned_names"))},
      open_to_work = ${form.get("open_to_work") === "on"},
      availability = ${JSON.stringify({
        work_mode: ["remote", "hybrid", "onsite", "any"].includes(String(form.get("work_mode"))) ? String(form.get("work_mode")) : "any",
        notice: String(form.get("notice") ?? "").trim().slice(0, 80) || undefined,
        note: String(form.get("availability_note") ?? "").trim().slice(0, 300) || undefined,
      })}::jsonb,
      style_prefs = ${JSON.stringify({ emoji: form.get("emoji") === "on", max_hashtags: Number(form.get("max_hashtags")) || 0, min_words: Math.min(minWords, maxWords), max_words: Math.max(minWords, maxWords) })}::jsonb,
      updated_at = now()
    where user_id = ${user.id}`;
  revalidatePath("/profile");
  revalidatePath("/");
}

export async function addStory(form: FormData) {
  const user = await requireUser();
  const title = String(form.get("title") ?? "").trim();
  const body = String(form.get("body") ?? "").trim();
  if (!title || !body) return;
  const tags = String(form.get("tags") ?? "")
    .split(",")
    .map((t) => t.trim().toLowerCase())
    .filter(Boolean);
  await sql`insert into stories (user_id, title, body, tags) values (${user.id}, ${title}, ${body}, ${tags})`;
  revalidatePath("/profile");
  revalidatePath("/");
}

export async function deleteStory(form: FormData) {
  const user = await requireUser();
  await sql`delete from stories where id = ${String(form.get("id"))} and user_id = ${user.id}`;
  revalidatePath("/profile");
  revalidatePath("/");
}
