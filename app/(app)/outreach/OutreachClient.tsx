"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import type { Outreach } from "@/prompts/outreach";
import { draftOutreach, draftReply, logConversation, updateConversationStatus } from "./actions";

interface Convo {
  id: string;
  name: string;
  company: string | null;
  person_type: string;
  channel: string;
  started_by: string;
  status: string;
  role_title: string | null;
  notes: string | null;
  post_topic: string | null;
  created_at: string;
}

const TYPES = [
  { v: "recruiter", l: "Recruiter" },
  { v: "hiring_manager", l: "Hiring manager" },
  { v: "cs_leader", l: "CS leader" },
  { v: "other", l: "Other" },
];
const STATUSES = ["new", "talking", "interview", "offer", "closed"];

export default function OutreachClient({ posts, conversations }: { posts: { id: string; label: string }[]; conversations: Convo[] }) {
  const [tab, setTab] = useState<"start" | "reply" | "log">("start");
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap gap-2">
        <button className={tab === "start" ? "btn" : "btn-ghost"} onClick={() => setTab("start")}>Start a conversation</button>
        <button className={tab === "reply" ? "btn" : "btn-ghost"} onClick={() => setTab("reply")}>Reply to a recruiter</button>
        <button className={tab === "log" ? "btn" : "btn-ghost"} onClick={() => setTab("log")}>Log a conversation</button>
      </div>
      {tab === "start" && <StartForm posts={posts} />}
      {tab === "reply" && <ReplyForm />}
      {tab === "log" && <LogForm posts={posts} onDone={() => setTab("start")} />}
      <ConvoList items={conversations} />
    </div>
  );
}

function Copyable({ label, text, limit }: { label: string; text: string; limit?: number }) {
  const [copied, setCopied] = useState(false);
  return (
    <div className="space-y-1">
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-medium">{label}{limit ? <span className="ml-2 text-xs text-muted">{text.length}/{limit}</span> : null}</h3>
        <button className="text-sm text-accent" onClick={async () => { await navigator.clipboard.writeText(text); setCopied(true); setTimeout(() => setCopied(false), 1500); }}>{copied ? "Copied ✓" : "Copy"}</button>
      </div>
      <p className="whitespace-pre-line rounded-lg bg-bg p-3 text-sm">{text}</p>
    </div>
  );
}

function StartForm({ posts }: { posts: { id: string; label: string }[] }) {
  const [out, setOut] = useState<Outreach | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <form
        className="card space-y-3"
        action={(fd) => start(async () => { setError(null); const r = await draftOutreach(fd); if (r.ok) setOut(r.data); else setError(r.error); })}
      >
        <p className="text-sm text-muted">Who are you writing to? The more you add, the more personal the message.</p>
        <div className="grid gap-3 sm:grid-cols-2">
          <Select name="person_type" label="They are a" options={TYPES} />
          <Input name="name" label="Their first name" placeholder="Priya" />
          <Input name="company" label="Company" placeholder="Freshworks" />
          <Input name="role" label="Role or reason" placeholder="Hiring a Head of CS / works in CS ops" />
        </div>
        <div>
          <label className="label" htmlFor="context">Anything you know about them (optional)</label>
          <textarea id="context" name="context" rows={2} className="input" placeholder="Posted about AI in support last week; team is growing in Bengaluru" />
        </div>
        {posts.length > 0 && (
          <div>
            <label className="label" htmlFor="post_id">Mention one of your posts (optional)</label>
            <select id="post_id" name="post_id" className="input" defaultValue="">
              <option value="">Don’t mention a post</option>
              {posts.map((p) => <option key={p.id} value={p.id}>{p.label}</option>)}
            </select>
          </div>
        )}
        {error && <p className="text-sm text-danger" role="alert">{error}</p>}
        <button className="btn" disabled={pending}>{pending ? "Writing…" : "Draft messages"}</button>
        <p className="hint">Nothing is sent for you. Copy, check, and send it yourself on LinkedIn or email. Then log it.</p>
      </form>
      <div className="card space-y-4">
        {out ? (
          <>
            <Copyable label="Connection request note" text={out.connection_note} limit={300} />
            <Copyable label="Direct message" text={out.short_dm} />
            <Copyable label="Email" text={`Subject: ${out.email_subject}\n\n${out.email_body}`} />
          </>
        ) : (
          <p className="text-sm text-muted">Your drafts appear here: a connection note, a short message and an email.</p>
        )}
      </div>
    </div>
  );
}

function ReplyForm() {
  const [out, setOut] = useState<{ reply: string; fit_note: string } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <form className="card space-y-3" action={(fd) => start(async () => { setError(null); const r = await draftReply(fd); if (r.ok) setOut(r.data); else setError(r.error); })}>
        <label className="label" htmlFor="message">Paste the message you received</label>
        <textarea id="message" name="message" rows={8} className="input" placeholder="Hi, I came across your profile and have a Senior CSM role at…" />
        {error && <p className="text-sm text-danger" role="alert">{error}</p>}
        <button className="btn" disabled={pending}>{pending ? "Writing…" : "Draft a reply"}</button>
      </form>
      <div className="card space-y-3">
        {out ? (
          <>
            {out.fit_note && <p className="rounded-lg bg-accent-soft px-3 py-2 text-sm text-accent">{out.fit_note}</p>}
            <Copyable label="Reply" text={out.reply} />
            <p className="hint">After you reply, log the conversation so it’s tracked.</p>
          </>
        ) : (
          <p className="text-sm text-muted">Your reply appears here, with a one-line note on how well the role fits.</p>
        )}
      </div>
    </div>
  );
}

function LogForm({ posts, onDone }: { posts: { id: string; label: string }[]; onDone: () => void }) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  return (
    <form className="card space-y-3" action={(fd) => start(async () => { setError(null); const r = await logConversation(fd); if (r.ok) { router.refresh(); onDone(); } else setError(r.error); })}>
      <div className="grid gap-3 sm:grid-cols-3">
        <Input name="name" label="Name" required />
        <Input name="company" label="Company" />
        <Input name="role_title" label="Role discussed" placeholder="Head of Customer Success" />
        <Select name="person_type" label="They are a" options={TYPES} />
        <Select name="started_by" label="Who reached out first" options={[{ v: "them", l: "They did" }, { v: "me", l: "I did" }]} />
        <Select name="channel" label="Where" options={[{ v: "linkedin_dm", l: "LinkedIn message" }, { v: "linkedin_comment", l: "Comment on my post" }, { v: "email", l: "Email" }, { v: "referral", l: "Referral" }, { v: "other", l: "Other" }]} />
      </div>
      <div>
        <label className="label" htmlFor="source_post_id">Did one of your posts start this?</label>
        <select id="source_post_id" name="source_post_id" className="input" defaultValue="">
          <option value="">No / not sure</option>
          {posts.map((p) => <option key={p.id} value={p.id}>{p.label}</option>)}
        </select>
        <p className="hint mt-1">This is the strongest signal Ultron learns from.</p>
      </div>
      <div>
        <label className="label" htmlFor="notes">Notes</label>
        <textarea id="notes" name="notes" rows={2} className="input" />
      </div>
      {error && <p className="text-sm text-danger" role="alert">{error}</p>}
      <button className="btn" disabled={pending}>{pending ? "Saving…" : "Save conversation"}</button>
    </form>
  );
}

function ConvoList({ items }: { items: Convo[] }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  if (!items.length) return <p className="text-sm text-muted">No conversations logged yet.</p>;
  return (
    <section className="space-y-2">
      <h2 className="font-semibold">Your conversations</h2>
      <ul className="space-y-2">
        {items.map((c) => (
          <li key={c.id} className="card flex flex-wrap items-center gap-x-4 gap-y-1 p-4">
            <div className="min-w-0 flex-1">
              <p className="font-medium">{c.name}{c.company ? <span className="font-normal text-muted"> · {c.company}</span> : null}</p>
              <p className="text-xs text-muted">
                {TYPES.find((t) => t.v === c.person_type)?.l} · {c.started_by === "them" ? "they reached out" : "you reached out"} · {new Date(c.created_at).toLocaleDateString("en-IN", { day: "numeric", month: "short" })}
                {c.role_title ? ` · ${c.role_title}` : ""}{c.post_topic ? ` · from post: ${c.post_topic}` : ""}
              </p>
              {c.notes && <p className="mt-1 text-sm text-muted">{c.notes}</p>}
            </div>
            <select
              aria-label={`Status for ${c.name}`}
              className="input w-auto"
              defaultValue={c.status}
              disabled={pending}
              onChange={(e) => start(async () => { await updateConversationStatus(c.id, e.target.value); router.refresh(); })}
            >
              {STATUSES.map((s) => <option key={s} value={s}>{s[0].toUpperCase() + s.slice(1)}</option>)}
            </select>
          </li>
        ))}
      </ul>
    </section>
  );
}

function Input({ name, label, ...rest }: { name: string; label: string } & React.InputHTMLAttributes<HTMLInputElement>) {
  return (
    <div>
      <label className="label" htmlFor={name}>{label}</label>
      <input className="input" id={name} name={name} {...rest} />
    </div>
  );
}

function Select({ name, label, options }: { name: string; label: string; options: { v: string; l: string }[] }) {
  return (
    <div>
      <label className="label" htmlFor={name}>{label}</label>
      <select className="input" id={name} name={name} defaultValue={options[0].v}>
        {options.map((o) => <option key={o.v} value={o.v}>{o.l}</option>)}
      </select>
    </div>
  );
}
