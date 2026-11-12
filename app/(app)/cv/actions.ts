"use server";

import { revalidatePath } from "next/cache";
import { requireUser } from "@/lib/auth/server";
import { sql } from "@/lib/db";
import { AINotConfiguredError, chatJson } from "@/lib/ai";
import { cvToText, stripContactDetails } from "@/lib/cv";
import { applyExtracted, ensureProfile } from "@/lib/profile";
import { CV_EXTRACT_SYSTEM, CvExtractSchema, type CvExtracted } from "@/prompts/cv";
import { ExtractSchema, type Extracted } from "@/prompts/interview";

type Result<T = null> = { ok: true; data: T } | { ok: false; error: string };
const fail = (e: unknown): { ok: false; error: string } => ({ ok: false, error: e instanceof AINotConfiguredError ? `AI is not set up: ${e.message}` : e instanceof Error ? e.message : String(e) });

/** Read the CV text from an upload or a paste, contact details removed. */
export async function readCvInput(form: FormData): Promise<string> {
  const file = form.get("file");
  if (file && typeof file !== "string" && file.size > 0) {
    if (file.size > 3.5 * 1024 * 1024) throw new Error("That file is over 3.5 MB. Upload a smaller PDF or paste the text.");
    return cvToText(new Uint8Array(await file.arrayBuffer()), file.name);
  }
  const pasted = String(form.get("text") ?? "").trim();
  if (pasted.length >= 200) return stripContactDetails(pasted).slice(0, 20000);
  throw new Error("Upload your CV or paste its text.");
}

export async function importCv(form: FormData): Promise<Result<{ extracted: CvExtracted; sourceText: string }>> {
  try {
    const user = await requireUser();
    await ensureProfile(user.id, user.name);
    const text = await readCvInput(form);
    await sql`update profiles set cv_text = ${text}, cv_imported_at = now() where user_id = ${user.id}`;
    const data = await chatJson(CvExtractSchema, { system: CV_EXTRACT_SYSTEM, messages: [{ role: "user", content: `CV\n\n${text}` }], maxTokens: 3500 });
    return { ok: true, data };
  } catch (e) {
    return fail(e);
  }
}

export async function approveCv(kept: Extracted, sourceText: string, opts: { clientNames: string[]; hideClients: boolean; openToWork: boolean }): Promise<Result> {
  try {
    const user = await requireUser();
    if (typeof sourceText !== "string" || sourceText.trim().length < 200 || sourceText.length > 20000) throw new Error("Please read your CV again before saving it.");
    await applyExtracted(user.id, ExtractSchema.parse(kept), "cv");
    const clients = opts.hideClients ? opts.clientNames.map((c) => c.trim()).filter(Boolean).slice(0, 30) : [];
    await sql`
      update profiles set
        cv_text = ${sourceText},
        cv_imported_at = now(),
        banned_names = (select array(select distinct unnest(banned_names || ${clients}::text[]))),
        open_to_work = case when ${opts.openToWork} then true else open_to_work end,
        updated_at = now()
      where user_id = ${user.id}`;
    revalidatePath("/");
    revalidatePath("/profile");
    return { ok: true, data: null };
  } catch (e) {
    return fail(e);
  }
}
