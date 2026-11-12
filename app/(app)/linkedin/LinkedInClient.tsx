"use client";

import { useState, useTransition } from "react";
import { parseLinkedInExport } from "@/lib/linkedin";
import type { Audit } from "@/prompts/linkedin-audit";
import { importAndAudit, rerunAudit } from "./actions";

interface Last {
  uploadedAt: string;
  postsCount: number;
  audit: Audit | null;
}

export default function LinkedInClient({ last }: { last: Last | null }) {
  const [audit, setAudit] = useState<Audit | null>(last?.audit ?? null);
  const [status, setStatus] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();

  const onFile = async (file: File | undefined) => {
    if (!file) return;
    setError(null);
    setStatus("Reading your export…");
    try {
      // Parsed in the browser: only post text and work history are sent to the server.
      const parsed = await parseLinkedInExport(await file.arrayBuffer());
      if (!parsed.filesFound.length) throw new Error("That ZIP doesn't look like a LinkedIn data export (no Shares.csv or Profile.csv inside).");
      setStatus(`Found ${parsed.posts.length} posts. Auditing… this takes about 20 seconds.`);
      start(async () => {
        const r = await importAndAudit({ posts: parsed.posts, profile: parsed.profile });
        setStatus(null);
        if (r.ok) setAudit(r.data);
        else setError(r.error);
      });
    } catch (e: any) {
      setStatus(null);
      setError(e?.message ?? "Could not read that file.");
    }
  };

  return (
    <div className="space-y-6">
      <section className="card space-y-4">
        <h2 className="font-semibold">{last ? "Upload a newer export" : "Upload your LinkedIn data export"}</h2>
        <ol className="list-decimal space-y-1 pl-5 text-sm text-muted">
          <li>On LinkedIn, open <b>Settings → Data privacy → Get a copy of your data</b>.</li>
          <li>Choose the larger archive (or tick <b>Posts</b>, <b>Profile</b> and <b>Positions</b>) and request it.</li>
          <li>LinkedIn emails a download link, usually within a day. Download the ZIP.</li>
          <li>Upload the ZIP here.</li>
        </ol>
        <label className="btn-ghost w-fit cursor-pointer">
          <input type="file" accept=".zip,application/zip" className="sr-only" disabled={pending} onChange={(e) => onFile(e.target.files?.[0])} />
          Choose ZIP file
        </label>
        {last && <p className="hint">Last import: {last.postsCount} posts on {new Date(last.uploadedAt).toLocaleDateString("en-IN")}.</p>}
        {status && <p className="text-sm text-muted">{status}</p>}
        {error && <p className="text-sm text-danger" role="alert">{error}</p>}
      </section>

      {audit && (
        <section className="space-y-4">
          <div className="card">
            <div className="flex items-start justify-between gap-4">
              <h2 className="font-semibold">Your audit</h2>
              <button className="text-sm text-accent disabled:opacity-50" disabled={pending} onClick={() => start(async () => { setError(null); const r = await rerunAudit(); if (r.ok) setAudit(r.data); else setError(r.error); })}>
                {pending ? "Working…" : "Run again"}
              </button>
            </div>
            <p className="mt-2">{audit.summary}</p>
            {audit.posting_pattern && <p className="mt-2 text-sm text-muted">{audit.posting_pattern}</p>}
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <List title="Keep doing" items={audit.dos} tone="good" />
            <List title="Stop doing" items={audit.donts} tone="bad" />
            <List title="Strengths" items={audit.strengths} />
            <List title="Weak patterns" items={audit.weak_patterns} />
            <List title="Topics that fit a senior CS role" items={audit.best_topics} />
            <List title="What recruiters won't see yet" items={audit.gaps_vs_target_roles} />
          </div>
          <List title="Profile tips (headline and About)" items={audit.profile_tips} />
          {audit.example_posts.length > 0 && <List title="Posts to learn from" items={audit.example_posts.map((p) => `${p.date ? `${p.date}: ` : ""}${p.note}`)} />}
          <p className="hint">LinkedIn's export has no likes or comment counts, so this audit judges content, not reach. Reach is tracked from your new posts.</p>
        </section>
      )}
    </div>
  );
}

function List({ title, items, tone }: { title: string; items: string[]; tone?: "good" | "bad" }) {
  if (!items?.length) return null;
  const mark = tone === "good" ? "✓" : tone === "bad" ? "✕" : "•";
  const color = tone === "good" ? "text-accent" : tone === "bad" ? "text-danger" : "text-muted";
  return (
    <div className="card">
      <h3 className="font-medium">{title}</h3>
      <ul className="mt-2 space-y-1.5 text-sm">
        {items.map((it, i) => (
          <li key={i} className="flex gap-2">
            <span className={color} aria-hidden>{mark}</span>
            <span>{it}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
