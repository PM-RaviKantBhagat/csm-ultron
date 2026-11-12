"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import type { ChatMessage } from "@/lib/ai";
import type { Extracted } from "@/prompts/interview";
import { approveSession, backToInterview, discardSession, finishSession, sendMessage, type SessionView } from "./actions";
import { useSpeech } from "./useSpeech";

export default function InterviewClient({ initial }: { initial: SessionView }) {
  const router = useRouter();
  const [messages, setMessages] = useState<ChatMessage[]>(initial.messages);
  const [review, setReview] = useState<Extracted | null>(initial.status === "pending_review" ? initial.extracted : null);
  const [draft, setDraft] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const [pending, start] = useTransition();
  const endRef = useRef<HTMLDivElement>(null);
  const speech = useSpeech((text) => setDraft((d) => (d ? `${d} ${text}` : text)));

  useEffect(() => endRef.current?.scrollIntoView({ behavior: "smooth" }), [messages.length]);

  const send = () => {
    const text = draft.trim();
    if (!text || pending) return;
    speech.stop();
    setError(null);
    setMessages((m) => [...m, { role: "user", content: text }]);
    setDraft("");
    start(async () => {
      const r = await sendMessage(initial.id, text);
      if (r.ok) setMessages(r.data);
      else {
        setError(r.error);
        setMessages((m) => m.slice(0, -1));
        setDraft(text);
      }
    });
  };

  const finish = () =>
    start(async () => {
      setError(null);
      const r = await finishSession(initial.id);
      if (r.ok) setReview(r.data);
      else setError(r.error);
    });

  if (saved) {
    return (
      <div className="card space-y-3">
        <h2 className="font-semibold">Saved to your profile</h2>
        <p className="text-sm text-muted">Your stories and achievements are in the profile now. You can run another short session any time to add more.</p>
        <div className="flex gap-3">
          <button className="btn" onClick={() => router.push("/profile")}>Open profile</button>
          <button className="btn-ghost" onClick={() => router.refresh()}>New session</button>
        </div>
      </div>
    );
  }

  if (review) {
    return (
      <Review
        data={review}
        pending={pending}
        error={error}
        onBack={() => start(async () => { await backToInterview(initial.id); setReview(null); })}
        onDiscard={() => start(async () => { await discardSession(initial.id); router.refresh(); })}
        onSave={(kept) =>
          start(async () => {
            const r = await approveSession(initial.id, kept);
            if (r.ok) setSaved(true);
            else setError(r.error);
          })
        }
      />
    );
  }

  const userTurns = messages.filter((m) => m.role === "user").length;
  return (
    <div className="card flex flex-col gap-4 p-0">
      <div className="max-h-[55vh] min-h-[300px] space-y-3 overflow-y-auto p-5" aria-live="polite">
        {messages.map((m, i) => (
          <div key={i} className={m.role === "user" ? "flex justify-end" : "flex"}>
            <p className={`max-w-[85%] whitespace-pre-line rounded-2xl px-4 py-2 text-sm ${m.role === "user" ? "bg-accent text-accent-ink" : "bg-bg"}`}>{m.content}</p>
          </div>
        ))}
        {pending && <p className="text-sm text-muted">Ultron is thinking…</p>}
        <div ref={endRef} />
      </div>

      <div className="space-y-3 border-t border-line p-4">
        {error && <p className="text-sm text-danger" role="alert">{error}</p>}
        <textarea
          className="input"
          rows={3}
          placeholder={speech.listening ? "Listening… speak now" : "Type your answer, or press the mic and speak"}
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey) {
              e.preventDefault();
              send();
            }
          }}
        />
        <div className="flex flex-wrap items-center gap-2">
          {speech.supported ? (
            <button type="button" className={speech.listening ? "btn" : "btn-ghost"} onClick={speech.listening ? speech.stop : speech.start}>
              {speech.listening ? "■ Stop" : "🎙 Speak"}
            </button>
          ) : (
            <span className="hint">Voice works in Chrome and Edge. Typing works everywhere.</span>
          )}
          <button type="button" className="btn" onClick={send} disabled={pending || !draft.trim()}>Send</button>
          <button type="button" className="btn-ghost ml-auto" onClick={finish} disabled={pending || userTurns < 2}>Finish and review</button>
        </div>
      </div>
    </div>
  );
}

function Review({ data, pending, error, onSave, onBack, onDiscard }: { data: Extracted; pending: boolean; error: string | null; onSave: (d: Extracted) => void; onBack: () => void; onDiscard: () => void }) {
  const [storyKeep, setStoryKeep] = useState(data.stories.map(() => true));
  const [achKeep, setAchKeep] = useState(data.profile.achievements.map(() => true));
  const p = data.profile;
  const save = () =>
    onSave({
      profile: { ...p, achievements: p.achievements.filter((_, i) => achKeep[i]) },
      stories: data.stories.filter((_, i) => storyKeep[i]),
    });

  return (
    <div className="space-y-4">
      <div className="card space-y-2">
        <h2 className="font-semibold">Check before saving</h2>
        <p className="text-sm text-muted">Untick anything that is wrong. Only what you keep is saved. You can edit everything later on the Profile page.</p>
        <dl className="grid gap-x-6 gap-y-1 text-sm sm:grid-cols-2">
          {p.name && <Row k="Name" v={p.name} />}
          {p.title && <Row k="Title" v={p.title} />}
          {p.years_exp != null && <Row k="Experience" v={`${p.years_exp} years`} />}
          {p.location && <Row k="Location" v={p.location} />}
          {p.target_roles.length > 0 && <Row k="Target roles" v={p.target_roles.join(", ")} />}
          {p.career_history.length > 0 && <Row k="Jobs" v={p.career_history.map((c) => `${c.role} at ${c.company}`).join("; ")} />}
          {p.opinions.length > 0 && <Row k="Opinions" v={`${p.opinions.length} noted`} />}
        </dl>
      </div>

      {p.achievements.length > 0 && (
        <div className="card space-y-2">
          <h3 className="font-medium">Achievements</h3>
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
        {data.stories.length === 0 && <p className="text-sm text-muted">No full stories yet. Go back and tell one: what happened, what you did, and the result.</p>}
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
        <button className="btn" onClick={save} disabled={pending}>{pending ? "Saving…" : "Save to profile"}</button>
        <button className="btn-ghost" onClick={onBack} disabled={pending}>Keep talking</button>
        <button className="btn-ghost ml-auto text-danger" onClick={onDiscard} disabled={pending}>Discard session</button>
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
