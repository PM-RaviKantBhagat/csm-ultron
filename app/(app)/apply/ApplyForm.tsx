"use client";

import { useState, useTransition } from "react";
import { analyzeApplication } from "./actions";

export default function ApplyForm({ hasSavedCv, savedAt }: { hasSavedCv: boolean; savedAt: string | null }) {
  const [error, setError] = useState<string | null>(null);
  const [newCv, setNewCv] = useState(!hasSavedCv);
  const [pending, start] = useTransition();
  return (
    <form className="card space-y-5" action={(fd) => start(async () => { setError(null); const r = await analyzeApplication(fd); if (r && !r.ok) setError(r.error); })}>
      <fieldset className="space-y-2">
        <legend className="label">1. Your CV</legend>
        {hasSavedCv && (
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" checked={!newCv} onChange={(e) => setNewCv(!e.target.checked)} />
            Use my saved CV{savedAt ? ` (imported ${new Date(savedAt).toLocaleDateString("en-IN")})` : ""}
          </label>
        )}
        {newCv && (
          <div className="space-y-2 rounded-lg border border-line p-3">
            <input name="file" type="file" accept=".pdf,.docx,.txt,.md" className="block text-sm" />
            <textarea name="text" rows={4} className="input" placeholder="…or paste your CV text" />
            <label className="flex items-center gap-2 text-sm text-muted"><input type="checkbox" name="save_cv" defaultChecked /> Save as my main CV</label>
            <p className="hint">Phone number and email are removed before anything is read or saved.</p>
          </div>
        )}
      </fieldset>

      <fieldset className="space-y-2">
        <legend className="label">2. The job</legend>
        <textarea name="jd" rows={8} className="input" placeholder="Paste the full job description here (most reliable)" />
        <input name="job_url" type="url" className="input" placeholder="…or a link to a public job page (company careers sites work best; LinkedIn can't be read)" />
        <div className="grid gap-3 sm:grid-cols-2">
          <input name="job_title" className="input" placeholder="Job title (optional)" />
          <input name="company" className="input" placeholder="Company (optional)" />
        </div>
      </fieldset>

      {error && <p className="text-sm text-danger" role="alert">{error}</p>}
      <button className="btn" disabled={pending}>{pending ? "Checking fit and writing your CV and cover letter… (1–2 minutes)" : "Check fit and tailor my CV"}</button>
    </form>
  );
}
