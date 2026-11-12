"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { requireUser } from "@/lib/auth/server";
import { sql } from "@/lib/db";
import { AINotConfiguredError, chatJson } from "@/lib/ai";
import { getProfile } from "@/lib/profile";
import { fetchJobText } from "@/lib/jobpage";
import { readCvInput } from "../cv/actions";
import { COVER_SYSTEM, CoverSchema, FIT_SYSTEM, FitSchema, TAILOR_SYSTEM, TailoredCvSchema } from "@/prompts/apply";

type Result<T = null> = { ok: true; data: T } | { ok: false; error: string };
const fail = (e: unknown): { ok: false; error: string } => ({ ok: false, error: e instanceof AINotConfiguredError ? `AI is not set up: ${e.message}` : e instanceof Error ? e.message : String(e) });

/** Fit verdict, tailored CV and cover letter for one job. Saves the application and opens it. */
export async function analyzeApplication(form: FormData): Promise<Result> {
  let id: string;
  try {
    const user = await requireUser();
    const profile = await getProfile(user.id);

    // CV: a new upload/paste, or the one saved from Import CV.
    const hasNewCv = (() => {
      const f = form.get("file");
      return (f && typeof f !== "string" && f.size > 0) || String(form.get("text") ?? "").trim().length >= 200;
    })();
    let cv = profile?.cv_text ?? "";
    if (hasNewCv) {
      cv = await readCvInput(form);
      if (form.get("save_cv") === "on") await sql`update profiles set cv_text = ${cv}, cv_imported_at = now() where user_id = ${user.id}`;
    }
    if (!cv) throw new Error("Add your CV: upload it here, or import it once on the CV page.");

    // Job description: pasted text first, otherwise read the link.
    const url = String(form.get("job_url") ?? "").trim();
    let jd = String(form.get("jd") ?? "").trim();
    if (jd.length < 200 && url) jd = await fetchJobText(url);
    if (jd.length < 200) throw new Error("Paste the job description (or a link to a public job page).");
    jd = jd.slice(0, 15000);

    const name = profile?.name ?? null;
    const prefs = profile
      ? `\nWHAT HE IS LOOKING FOR\nRoles: ${(profile.target_roles ?? []).join(", ") || "senior Customer Success"}\nCountries: ${(profile.target_countries ?? []).join(", ") || "IN, UK, US"}${profile.availability?.work_mode ? `\nWork mode: ${profile.availability.work_mode}` : ""}`
      : "";
    const input = `HIS CV\n${cv}${prefs}\n\nJOB DESCRIPTION\n${jd}`;

    const fit = await chatJson(FitSchema, { system: FIT_SYSTEM, messages: [{ role: "user", content: input }], maxTokens: 1500 });
    const tailored = await chatJson(TailoredCvSchema, {
      system: TAILOR_SYSTEM,
      messages: [{ role: "user", content: `${input}\n\nIMPORTANT JOB KEYWORDS: ${fit.keywords.join(", ")}` }],
      maxTokens: 3500,
      temperature: 0.3,
    });
    const { cover_letter } = await chatJson(CoverSchema, {
      system: COVER_SYSTEM,
      messages: [{ role: "user", content: `${input}\n\nHIS NAME: ${name ?? "[Your name]"}\nGAPS TO ADDRESS HONESTLY: ${fit.gaps.slice(0, 2).join("; ") || "none"}` }],
      maxTokens: 1200,
      temperature: 0.5,
    });

    const [row] = await sql`
      insert into applications (user_id, company, job_title, job_url, jd_text, fit, tailored_cv, cover_letter)
      values (${user.id}, ${fit.company ?? (String(form.get("company") ?? "").trim() || null)}, ${fit.job_title ?? (String(form.get("job_title") ?? "").trim() || null)},
        ${url || null}, ${jd}, ${JSON.stringify(fit)}::jsonb, ${JSON.stringify(tailored)}::jsonb, ${cover_letter})
      returning id`;
    id = row.id;
    revalidatePath("/apply");
  } catch (e) {
    return fail(e);
  }
  redirect(`/apply/${id}`);
}

export async function setApplicationStatus(id: string, status: string): Promise<Result> {
  try {
    const user = await requireUser();
    if (!["draft", "applied", "interviewing", "rejected", "offer", "not_applying"].includes(status)) throw new Error("Unknown status.");
    await sql`update applications set status = ${status}, updated_at = now() where id = ${id} and user_id = ${user.id}`;
    revalidatePath("/apply");
    return { ok: true, data: null };
  } catch (e) {
    return fail(e);
  }
}

export async function saveCoverLetter(id: string, text: string): Promise<Result> {
  try {
    const user = await requireUser();
    await sql`update applications set cover_letter = ${text.slice(0, 8000)}, updated_at = now() where id = ${id} and user_id = ${user.id}`;
    return { ok: true, data: null };
  } catch (e) {
    return fail(e);
  }
}
