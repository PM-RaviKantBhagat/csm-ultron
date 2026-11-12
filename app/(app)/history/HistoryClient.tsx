"use client";

import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import type { PostView } from "@/lib/posts";
import { saveMetrics } from "./actions";

type Row = PostView & { metrics: Record<string, number | null> | null };

const METRIC_FIELDS: { key: string; label: string }[] = [
  { key: "recruiter_messages", label: "Recruiter messages" },
  { key: "profile_visits", label: "Profile visits" },
  { key: "relevant_comments", label: "Comments from CS people" },
  { key: "comments", label: "All comments" },
  { key: "reactions", label: "Reactions" },
  { key: "impressions", label: "Impressions" },
];

export default function HistoryClient({ posts }: { posts: Row[] }) {
  const [filter, setFilter] = useState<"all" | "published" | "draft" | "skipped">("published");
  const [q, setQ] = useState("");
  const shown = useMemo(
    () => posts.filter((p) => (filter === "all" || p.status === filter) && (!q || (p.final_body ?? p.body).toLowerCase().includes(q.toLowerCase()) || (p.topic ?? "").toLowerCase().includes(q.toLowerCase()))),
    [posts, filter, q],
  );
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-2">
        {(["published", "draft", "skipped", "all"] as const).map((f) => (
          <button key={f} onClick={() => setFilter(f)} className={filter === f ? "btn" : "btn-ghost"}>
            {f === "draft" ? "Not used" : f[0].toUpperCase() + f.slice(1)} ({f === "all" ? posts.length : posts.filter((p) => p.status === f).length})
          </button>
        ))}
        <input className="input max-w-xs sm:ml-auto" placeholder="Search posts" value={q} onChange={(e) => setQ(e.target.value)} />
      </div>
      {shown.length === 0 && <p className="text-sm text-muted">Nothing here yet.</p>}
      <ul className="space-y-3">
        {shown.map((p) => (
          <HistoryItem key={p.id} post={p} />
        ))}
      </ul>
    </div>
  );
}

function HistoryItem({ post }: { post: Row }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const date = new Date(post.published_at ?? post.created_at).toLocaleDateString("en-IN", { timeZone: "Asia/Kolkata", day: "numeric", month: "short" });
  const text = post.final_body ?? post.body;
  return (
    <li className="card space-y-2">
      <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
        <span className="text-sm font-medium">{date}</span>
        <span className="text-xs text-muted">{post.pillar_name ?? post.pillar}</span>
        {post.is_best_pick && <span className="text-xs text-accent">Best pick</span>}
        {post.linkedin_url && <a className="text-xs text-accent underline" href={post.linkedin_url} target="_blank" rel="noreferrer">View on LinkedIn</a>}
        <button className="ml-auto text-sm text-accent" onClick={() => setOpen((o) => !o)}>{open ? "Hide" : "Show"}</button>
      </div>
      <p className="line-clamp-2 text-sm text-muted">{text.split("\n")[0]}</p>
      {open && <p className="whitespace-pre-line text-sm leading-relaxed">{text}</p>}
      {post.status === "published" && (
        <form
          className="grid grid-cols-2 gap-2 border-t border-line pt-3 sm:grid-cols-6"
          action={(fd) =>
            start(async () => {
              setError(null);
              const r = await saveMetrics(post.id, fd);
              if (!r.ok) setError(r.error ?? "Could not save.");
              else router.refresh();
            })
          }
        >
          {METRIC_FIELDS.map((f) => (
            <label key={f.key} className="text-xs text-muted">
              {f.label}
              <input name={f.key} inputMode="numeric" className="input mt-1" defaultValue={post.metrics?.[f.key] ?? ""} />
            </label>
          ))}
          <div className="col-span-2 flex items-center gap-3 sm:col-span-6">
            <button className="btn-ghost" disabled={pending}>{pending ? "Saving…" : post.metrics ? "Update numbers" : "Save numbers"}</button>
            {post.metrics && <span className="hint">Last updated {new Date(String(post.metrics.recorded_at)).toLocaleDateString("en-IN")}</span>}
            {error && <span className="text-sm text-danger">{error}</span>}
          </div>
        </form>
      )}
    </li>
  );
}
