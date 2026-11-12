"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import ExtractReview from "@/components/ExtractReview";
import type { CvExtracted } from "@/prompts/cv";
import { approveCv, importCv } from "./actions";

export default function CvClient({ importedAt, openToWork }: { importedAt: string | null; openToWork: boolean }) {
  const router = useRouter();
  const [data, setData] = useState<CvExtracted | null>(null);
  const [sourceText, setSourceText] = useState<string>("");
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const [hideClients, setHideClients] = useState(true);
  const [otw, setOtw] = useState(true);
  const [pending, start] = useTransition();

  if (saved) {
    return (
      <div className="card space-y-3">
        <h2 className="font-semibold">Your Master CV is saved</h2>
        <p className="text-sm text-muted">Your saved CV is now the foundation for Content Studio, job matching and job-specific CVs. You can return here whenever you need to update it.</p>
        <div className="flex flex-wrap gap-3">
          <button className="btn" onClick={() => setSaved(false)}>Update Master CV</button>
          <button className="btn-ghost" onClick={() => router.push("/today")}>Open Today</button>
          <button className="btn-ghost" onClick={() => router.push("/apply")}>Create a job-specific CV</button>
          <button className="btn-ghost" onClick={() => router.push("/profile")}>Review career profile</button>
        </div>
      </div>
    );
  }

  if (data) {
    return (
      <ExtractReview
        data={data}
        pending={pending}
        error={error}
        intro="Ultron has read your CV. Review the extracted career details and stories, then save this as your Master CV. This becomes the verified foundation for your LinkedIn content, job matching and tailored CVs."
        saveLabel="Save Master CV"
        extra={
          <div className="space-y-3">
            <details className="card">
              <summary className="cursor-pointer font-medium">View the CV text Ultron read</summary>
              <pre className="mt-3 max-h-80 overflow-auto whitespace-pre-wrap text-xs leading-relaxed text-ink">{sourceText}</pre>
            </details>
            <div className="card space-y-3">
            {data.client_names.length > 0 && (
              <label className="flex items-start gap-2 text-sm">
                <input type="checkbox" className="mt-1" checked={hideClients} onChange={(e) => setHideClients(e.target.checked)} />
                <span>Don’t name these clients in posts: <b>{data.client_names.join(", ")}</b>. Recommended unless you have permission. They stay on your CV.</span>
              </label>
            )}
            <label className="flex items-start gap-2 text-sm">
              <input type="checkbox" className="mt-1" checked={otw} onChange={(e) => setOtw(e.target.checked)} disabled={openToWork} />
              <span>I’m open to work {openToWork ? "(already on)" : "(adds a weekly career-update post and an optional open-to-work line)"}</span>
            </label>
            </div>
          </div>
        }
        actions={<button className="btn-ghost" onClick={() => setData(null)} disabled={pending}>Start over</button>}
        onSave={(kept) =>
          start(async () => {
            setError(null);
            const r = await approveCv(kept, sourceText, { clientNames: data.client_names, hideClients, openToWork: otw });
            if (r.ok) { setSaved(true); router.refresh(); }
            else setError(r.error);
          })
        }
      />
    );
  }

  return (
    <form
      className="card space-y-4"
      action={(fd) => start(async () => { setError(null); const r = await importCv(fd); if (r.ok) { setData(r.data.extracted); setSourceText(r.data.sourceText); } else setError(r.error); })}
    >
      {importedAt && <p className="hint">Master CV last saved {new Date(importedAt).toLocaleDateString("en-IN")}. Reading a new CV will not replace it until you review and save the new version.</p>}
      <div>
        <label className="label" htmlFor="file">Upload your CV</label>
        <input id="file" name="file" type="file" accept=".pdf,.docx,.txt,.md" className="block text-sm" />
        <p className="hint mt-1">PDF, Word or text. Contact details are removed before analysis. Your saved Master CV is only replaced after you review and confirm.</p>
      </div>
      <div>
        <label className="label" htmlFor="text">…or paste the text</label>
        <textarea id="text" name="text" rows={6} className="input" placeholder="Paste your CV here" />
      </div>
      {error && <p className="text-sm text-danger" role="alert">{error}</p>}
      <button className="btn" disabled={pending}>{pending ? "Reading your CV… (about 30 seconds)" : "Read my CV"}</button>
    </form>
  );
}
