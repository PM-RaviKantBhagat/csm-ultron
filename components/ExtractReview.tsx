"use client";

import { useState } from "react";
import type { Extracted } from "@/prompts/interview";

/** Review-before-save screen shared by the interview and the CV import. Only ticked items are saved. */
export default function ExtractReview({
  data,
  pending,
  error,
  onSave,
  extra,
  actions,
  intro = "Untick anything that is wrong. Only what you keep is saved. You can edit everything later on the Profile page.",
  saveLabel = "Save to profile",
}: {
  data: Extracted;
  pending: boolean;
  error: string | null;
  onSave: (kept: Extracted) => void;
  extra?: React.ReactNode;
  actions?: React.ReactNode;
  intro?: string;
  saveLabel?: string;
}) {
  const [storyKeep, setStoryKeep] = useState(data.stories.map(() => true));
  const [achKeep, setAchKeep] = useState(data.profile.achievements.map(() => true));
  const p = data.profile;
  const save = () => onSave({ profile: { ...p, achievements: p.achievements.filter((_, i) => achKeep[i]) }, stories: data.stories.filter((_, i) => storyKeep[i]) });

  return (
    <div className="space-y-4">
      <div className="card space-y-2">
        <h2 className="font-semibold">Check before saving</h2>
        <p className="text-sm text-muted">{intro}</p>
        <dl className="grid gap-x-6 gap-y-1 text-sm sm:grid-cols-2">
          {p.name && <Row k="Name" v={p.name} />}
          {p.title && <Row k="Title" v={p.title} />}
          {p.years_exp != null && <Row k="Experience" v={`${p.years_exp} years`} />}
          {p.location && <Row k="Location" v={p.location} />}
          {p.target_roles.length > 0 && <Row k="Target roles" v={p.target_roles.join(", ")} />}
          {p.opinions.length > 0 && <Row k="Opinions" v={`${p.opinions.length} noted`} />}
        </dl>
        {p.career_history.length > 0 && (
          <ul className="mt-2 space-y-1 text-sm">
            {p.career_history.map((c, i) => (
              <li key={i}><span className="font-medium">{c.role}</span> · {c.company} <span className="text-muted">{c.years}{c.notes ? ` · ${c.notes}` : ""}</span></li>
            ))}
          </ul>
        )}
      </div>

      {extra}

      {p.achievements.length > 0 && (
        <div className="card space-y-2">
          <h3 className="font-medium">Achievements ({p.achievements.length})</h3>
          {p.achievements.map((a, i) => (
            <label key={i} className="flex items-start gap-2 text-sm">
              <input type="checkbox" className="mt-1" checked={achKeep[i]} onChange={(e) => setAchKeep((k) => k.map((v, j) => (j === i ? e.target.checked : v)))} />
              <span>{a.text}</span>
            </label>
          ))}
        </div>
      )}

      <div className="card space-y-3">
        <h3 className="font-medium">Stories ({data.stories.length})</h3>
        {data.stories.length === 0 && <p className="text-sm text-muted">No full stories found.</p>}
        {data.stories.map((s, i) => (
          <label key={i} className="flex items-start gap-3 rounded-lg border border-line p-3">
            <input type="checkbox" className="mt-1" checked={storyKeep[i]} onChange={(e) => setStoryKeep((k) => k.map((v, j) => (j === i ? e.target.checked : v)))} />
            <span>
              <span className="block font-medium">{s.title}</span>
              <span className="mt-1 block whitespace-pre-line text-sm text-muted">{s.body}</span>
            </span>
          </label>
        ))}
      </div>

      {error && <p className="text-sm text-danger" role="alert">{error}</p>}
      <div className="flex flex-wrap gap-3">
        <button className="btn" onClick={save} disabled={pending}>{pending ? "Saving…" : saveLabel}</button>
        {actions}
      </div>
    </div>
  );
}

const Row = ({ k, v }: { k: string; v: string }) => (
  <div className="flex gap-2">
    <dt className="text-muted">{k}:</dt>
    <dd>{v}</dd>
  </div>
);
