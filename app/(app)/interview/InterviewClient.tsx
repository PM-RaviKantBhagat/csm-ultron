"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import type { ChatMessage } from "@/lib/ai";
import type { Extracted } from "@/prompts/interview";
import { approveSession, backToInterview, discardSession, finishSession, sendMessage, type SessionView } from "./actions";
import { useSpeech } from "./useSpeech";
import ExtractReview from "@/components/ExtractReview";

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
      <ExtractReview
        data={review}
        pending={pending}
        error={error}
        actions={
          <>
            <button className="btn-ghost" onClick={() => start(async () => { await backToInterview(initial.id); setReview(null); })} disabled={pending}>Keep talking</button>
            <button className="btn-ghost ml-auto text-danger" onClick={() => start(async () => { await discardSession(initial.id); router.refresh(); })} disabled={pending}>Discard session</button>
          </>
        }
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

