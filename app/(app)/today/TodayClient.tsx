"use client";

import { useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import type { PostView } from "@/lib/posts";
import type { PostTimeSuggestion } from "@/lib/posting-time";
import { toLinkedInText } from "@/lib/quality";
import { adjust, generateNow, markPublished, recordCopy, saveEdit, skipPost } from "./actions";

const FORMAT_LABEL: Record<string, string> = {
  sire: "Story → insight → tips",
  personal_story: "Personal story",
  contrarian: "Strong opinion",
  practical_checklist: "Practical checklist",
  career_lesson: "Career lesson",
  industry_commentary: "Industry take",
};

type Latest = { id: string; status: string; error: string | null; run_at: string } | null;
type ContentStyle = "balanced" | "leadership" | "checklist" | "starter" | "open_to_work";
const STYLE_OPTIONS: { value: ContentStyle; label: string; detail: string }[] = [
  { value: "balanced", label: "Balanced thought leadership", detail: "A natural mix of insights, experience and practical advice" },
  { value: "leadership", label: "Leadership and team management", detail: "Team coaching, performance, hiring, operating rhythm and CS leadership" },
  { value: "checklist", label: "Practical checklist", detail: "Actionable steps, frameworks and simple lists people can use" },
  { value: "starter", label: "Starter post", detail: "A safe starting point based on CS knowledge, without claiming personal stories" },
  { value: "open_to_work", label: "Open to work", detail: "A confident career update designed to attract recruiters and hiring managers" },
];

export default function TodayClient({ posts, runAt, time, audience, latest, initialStyle }: { posts: PostView[]; runAt: string | null; time: PostTimeSuggestion; audience: string; latest: Latest; initialStyle: ContentStyle }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [started, setStarted] = useState(false);
  const [contentStyle, setContentStyle] = useState<ContentStyle>(initialStyle);
  const published = posts.find((p) => p.status === "published");
  const running = latest?.status === "running" || (started && latest?.status !== "failed" && latest?.status !== "done");
  const failed = !running && latest?.status === "failed" ? latest.error : null;

  // While a run is in progress, refresh every 5 seconds until the posts appear.
  useEffect(() => {
    if (!running) return;
    const t = setInterval(() => router.refresh(), 5000);
    return () => clearInterval(t);
  }, [running, router]);
  useEffect(() => {
    if (latest && latest.status !== "running") setStarted(false);
  }, [latest]);

  const generate = () =>
    start(async () => {
      setError(null);
      try {
        const r = await generateNow(contentStyle);
        if (r.ok) {
          setStarted(true);
          router.refresh();
        } else setError(r.error);
      } catch {
        setError("Couldn't reach the server. Check your connection and try again.");
      }
    });

  const status = running ? (
    <div className="card flex items-center gap-3">
      <span className="h-3 w-3 animate-pulse rounded-full bg-accent" aria-hidden />
      <p className="text-sm">Writing your three posts… this usually takes 30–90 seconds. You can leave this page; they’ll be here when you come back.</p>
    </div>
  ) : failed ? (
    <div className="card space-y-2 border-danger">
      <p className="text-sm text-danger">The last attempt didn’t finish: {failed}</p>
      <button className="btn" onClick={generate} disabled={pending}>Try again</button>
    </div>
  ) : null;

  return (
    <div className="space-y-5">
      <TimeCard time={time} audience={audience} published={!!published} />
      <section className="card space-y-3">
        <div><h2 className="font-semibold">What kind of post do you want today?</h2><p className="mt-1 text-sm text-muted">Choose a style. Ultron will shape the topics, hooks and writing around your choice, with the goal of starting relevant recruiter conversations.</p></div>
        <div className="grid gap-2 sm:grid-cols-2">
          {STYLE_OPTIONS.map((option) => <button key={option.value} type="button" onClick={() => setContentStyle(option.value)} aria-pressed={contentStyle === option.value} className={`rounded-xl border p-3 text-left transition ${contentStyle === option.value ? "border-accent bg-accent-soft ring-1 ring-accent" : "border-line bg-white hover:border-accent"}`}><span className="block text-sm font-semibold text-ink">{option.label}</span><span className="mt-1 block text-xs leading-relaxed text-muted">{option.detail}</span></button>)}
        </div>
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line pt-3">
          <p className="text-xs text-muted">Generate and every rewrite will follow: <b>{STYLE_OPTIONS.find((s) => s.value === contentStyle)?.label}</b>.</p>
          <button className="btn" onClick={generate} disabled={pending || running}>{pending ? "Starting…" : running ? "Generating…" : "Generate"}</button>
        </div>
      </section>
      {status}

      {posts.length === 0 && !running && !failed ? (
        <div className="card space-y-3">
          <h2 className="font-semibold">No posts yet today</h2>
          <p className="text-sm text-muted">They are written automatically every morning around 6:30–7:30 am IST. You can also write them now. It takes about a minute.</p>
          <p className="text-sm text-muted">No stories in your profile yet? You still get <b>starter posts</b> built from your views and proven Customer Success practice, with a tip on what real detail to add. They switch to your own stories once you do the interview.</p>
          {error && <p className="text-sm text-danger" role="alert">{error}</p>}
          <button className="btn" onClick={generate} disabled={pending}>{pending ? "Starting…" : "Generate"}</button>
        </div>
      ) : posts.length === 0 ? null : (
        <>
          {posts.some((p) => p.quality?.mode === "starter") && (
            <p className="rounded-lg border border-line px-4 py-2 text-sm text-muted">These are starter posts: no personal stories are used yet, and nothing is made up. A 10-minute <a className="text-accent underline" href="/interview">Talk to Ultron</a> session makes them much more personal.</p>
          )}
          {published && <p className="rounded-lg bg-accent-soft px-4 py-2 text-sm text-accent">Nice. You published today’s post. Add its numbers in History in a day or two so Ultron learns what works.</p>}
          <div className="space-y-4">
            {posts.map((p) => (
              <PostCard key={p.id} post={p} />
            ))}
          </div>
          <div className="flex flex-wrap items-center gap-3 text-sm text-muted">
            <span>Written {runAt ? new Date(runAt).toLocaleTimeString("en-IN", { timeZone: "Asia/Kolkata", hour: "numeric", minute: "2-digit" }) : ""} IST.</span>
            <button className="text-accent underline disabled:opacity-50" onClick={generate} disabled={pending || running}>{running ? "Writing…" : "Generate again"}</button>
          </div>
          {error && <p className="text-sm text-danger" role="alert">{error}</p>}
        </>
      )}
    </div>
  );
}

function TimeCard({ time, audience, published }: { time: PostTimeSuggestion; audience: string; published: boolean }) {
  const passed = Date.now() > Date.parse(time.primary);
  const backupPassed = Date.now() > Date.parse(time.backup);
  const tone = time.dayQuality === "weak" ? "bg-warn-soft text-warn" : "bg-accent-soft text-accent";
  return (
    <section className="card flex flex-wrap items-center gap-x-6 gap-y-2">
      <div>
        <p className="text-xs font-medium uppercase tracking-wide text-muted">Best time to post today</p>
        <p className="mt-0.5 text-lg font-semibold">{time.primaryIST}</p>
        <p className="text-sm text-muted">Backup: {time.backupIST}</p>
      </div>
      <div className="flex-1 text-sm text-muted">
        <p>{time.reason}</p>
        {!published && passed && !backupPassed && <p className="mt-1 text-warn">The first slot has passed. Use the backup time.</p>}
        {!published && backupPassed && <p className="mt-1 text-warn">Both slots have passed for today. Posting now is fine, or keep it for tomorrow morning.</p>}
      </div>
      <span className={`rounded-full px-3 py-1 text-xs font-medium ${tone}`}>{time.dayQuality === "strong" ? "Strong day" : time.dayQuality === "good" ? "Good day" : "Weak day"} · {audience} audience</span>
    </section>
  );
}

function PostCard({ post }: { post: PostView }) {
  const router = useRouter();
  const [text, setText] = useState(post.final_body ?? post.body);
  const [editing, setEditing] = useState(false);
  const [copied, setCopied] = useState(false);
  const [publishing, setPublishing] = useState(false);
  const [url, setUrl] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const psLine = post.quality?.ps_line ?? null;
  const [includePs, setIncludePs] = useState<boolean>(!!post.quality?.ps_default);
  const done = post.status !== "draft";
  const fullText = () => toLinkedInText(includePs && psLine ? `${text}

${psLine}` : text);
  const code = post.quality?.code;
  const review = post.quality?.review;

  const run = (fn: () => Promise<{ ok: boolean; error?: string }>, after?: () => void) =>
    start(async () => {
      setError(null);
      const r = await fn();
      if (!r.ok) setError(r.error ?? "Something went wrong.");
      else {
        after?.();
        router.refresh();
      }
    });

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(fullText());
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
      recordCopy(post.id);
    } catch {
      setError("Copy failed. Select the text and copy it manually.");
    }
  };

  const badges = [
    code && { ok: code.readability.pass, label: `Easy English (${Math.round(code.readability.flesch)})` },
    code && { ok: code.banned.pass, label: "No jargon" },
    code && { ok: code.length.pass, label: `${code.length.words} words` },
    review && { ok: review.facts_ok, label: "True to your facts" },
    review && { ok: review.positioning_ok, label: "Senior tone" },
    review && { ok: review.no_bait_ok, label: "No bait" },
  ].filter(Boolean) as { ok: boolean; label: string }[];

  return (
    <article className={`card space-y-4 ${post.is_best_pick ? "border-accent" : ""} ${post.status === "skipped" ? "opacity-60" : ""}`}>
      <header className="flex flex-wrap items-center gap-2">
        {post.is_best_pick && <span className="rounded-full bg-accent px-2.5 py-0.5 text-xs font-semibold text-accent-ink">Best pick</span>}
        <span className="rounded-full border border-line px-2.5 py-0.5 text-xs text-muted">{post.pillar_name ?? post.pillar}</span>
        {post.format && <span className="rounded-full border border-line px-2.5 py-0.5 text-xs text-muted">{FORMAT_LABEL[post.format] ?? post.format}</span>}
        {post.pillar === "open_to_work" && <span className="rounded-full bg-accent px-2.5 py-0.5 text-xs font-semibold text-accent-ink">Career update · Open to work</span>}
        {post.quality?.mode === "starter" && <span className="rounded-full bg-warn-soft px-2.5 py-0.5 text-xs text-warn">Starter post</span>}
        {post.status === "published" && <span className="ml-auto text-xs font-medium text-accent">Published</span>}
        {post.status === "skipped" && <span className="ml-auto text-xs text-muted">Skipped</span>}
      </header>
      {post.is_best_pick && post.best_pick_reason && <p className="text-sm text-muted">Why: {post.best_pick_reason}</p>}

      {editing ? (
        <textarea className="input min-h-[320px] font-[inherit] leading-relaxed" value={text} onChange={(e) => setText(e.target.value)} />
      ) : (
        <p className="whitespace-pre-line leading-relaxed">{text}</p>
      )}

      {psLine && (
        <div className="space-y-1">
          {includePs && <p className="whitespace-pre-line leading-relaxed text-ink">{psLine}</p>}
          {!done && (
            <label className="flex items-center gap-2 text-sm text-muted">
              <input type="checkbox" checked={includePs} onChange={(e) => setIncludePs(e.target.checked)} /> Add “open to work” line
            </label>
          )}
        </div>
      )}
      {post.quality?.personalize_tip && post.status === "draft" && (
        <p className="rounded-lg bg-warn-soft px-3 py-2 text-sm text-warn">Make it yours: {post.quality.personalize_tip}</p>
      )}
      {post.skills_shown?.length > 0 && <p className="text-xs text-muted">Shows recruiters: {post.skills_shown.join(" · ")}</p>}
      <ul className="flex flex-wrap gap-2">
        {badges.map((b) => (
          <li key={b.label} className={`rounded-full px-2.5 py-0.5 text-xs ${b.ok ? "bg-accent-soft text-accent" : "bg-warn-soft text-warn"}`}>
            {b.ok ? "✓" : "!"} {b.label}
          </li>
        ))}
      </ul>

      {error && <p className="text-sm text-danger" role="alert">{error}</p>}

      {!done && (
        <div className="flex flex-wrap gap-2">
          <button className="btn" onClick={copy}>{copied ? "Copied ✓" : "Copy"}</button>
          {editing ? (
            <button className="btn-ghost" disabled={pending} onClick={() => run(() => saveEdit(post.id, text), () => setEditing(false))}>Save edit</button>
          ) : (
            <button className="btn-ghost" onClick={() => setEditing(true)}>Edit</button>
          )}
          <button className="btn-ghost" disabled={pending} onClick={() => start(async () => { setError(null); const r = await adjust(post.id, "rewrite"); if (r.ok) setText(r.data.body); else setError(r.error); })}>Rewrite</button>
          <button className="btn-ghost" disabled={pending} onClick={() => start(async () => { setError(null); const r = await adjust(post.id, "shorter"); if (r.ok) setText(r.data.body); else setError(r.error); })}>Shorter</button>
          <button className="btn-ghost" disabled={pending} onClick={() => start(async () => { setError(null); const r = await adjust(post.id, "personal"); if (r.ok) setText(r.data.body); else setError(r.error); })}>More personal</button>
          <button className="btn-ghost" onClick={() => setPublishing((v) => !v)}>I posted this</button>
          <button className="btn-ghost ml-auto text-muted" disabled={pending} onClick={() => run(() => skipPost(post.id))}>Skip</button>
        </div>
      )}
      {pending && <p className="text-sm text-muted">Working…</p>}

      {publishing && !done && (
        <div className="space-y-2 rounded-lg border border-line p-3">
          <label className="label" htmlFor={`url-${post.id}`}>LinkedIn post link (optional)</label>
          <input id={`url-${post.id}`} className="input" placeholder="https://www.linkedin.com/feed/update/…" value={url} onChange={(e) => setUrl(e.target.value)} />
          <p className="hint">Your final text is saved so future posts sound more like you.</p>
          <button className="btn" disabled={pending} onClick={() => run(() => markPublished(post.id, url, includePs), () => setPublishing(false))}>Mark as published</button>
        </div>
      )}
    </article>
  );
}
