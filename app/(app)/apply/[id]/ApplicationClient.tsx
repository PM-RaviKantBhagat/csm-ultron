"use client";

import { useEffect, useState, useTransition } from "react";
import type { Fit, TailoredCv } from "@/prompts/apply";
import { cvDocument, cvPlainText, downloadDocx, letterDocument, type Contact } from "@/lib/cv-docx";
import { saveCoverLetter, setApplicationStatus } from "../actions";

const VERDICT: Record<Fit["verdict"], { label: string; tone: string }> = {
  strong: { label: "Strong fit: apply", tone: "bg-accent text-accent-ink" },
  good: { label: "Good fit: worth applying", tone: "bg-accent-soft text-accent" },
  stretch: { label: "Stretch: apply only if you can close the gaps", tone: "bg-warn-soft text-warn" },
  poor: { label: "Poor fit: probably skip", tone: "bg-warn-soft text-danger" },
};
const STATUSES = ["draft", "applied", "interviewing", "rejected", "offer", "not_applying"];
const CONTACT_KEY = "csm-ultron-contact";

export default function ApplicationClient(props: {
  id: string;
  company: string | null;
  jobTitle: string | null;
  jobUrl: string | null;
  status: string;
  fit: Fit;
  cv: TailoredCv;
  coverLetter: string;
  defaultName: string;
  defaultLocation: string;
}) {
  const { fit, cv } = props;
  const [tab, setTab] = useState<"fit" | "cv" | "letter">("fit");
  const [letter, setLetter] = useState(props.coverLetter);
  const [contact, setContact] = useState<Contact>({ name: props.defaultName, location: props.defaultLocation });
  const [status, setStatus] = useState(props.status);
  const [msg, setMsg] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const v = VERDICT[fit.verdict] ?? VERDICT.stretch;

  // Phone and email stay in this browser only; they are never sent to the server.
  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(CONTACT_KEY) ?? "null");
      if (saved) setContact((c) => ({ ...c, ...saved, name: saved.name || c.name }));
    } catch {}
  }, []);
  const updateContact = (k: keyof Contact, val: string) => {
    setContact((c) => {
      const next = { ...c, [k]: val };
      try { localStorage.setItem(CONTACT_KEY, JSON.stringify(next)); } catch {}
      return next;
    });
  };

  const slug = `${(contact.name || "CV").replace(/\s+/g, "_")}_${(props.company ?? "role").replace(/[^\w]+/g, "_")}`;
  const flash = (m: string) => { setMsg(m); setTimeout(() => setMsg(null), 2000); };
  const print = (target: "cv" | "letter") => {
    document.body.dataset.print = target;
    window.print();
    setTimeout(() => delete document.body.dataset.print, 500);
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-start gap-3">
        <div className="flex-1">
          <h1 className="text-2xl font-semibold">{props.jobTitle ?? "Role"}{props.company ? <span className="text-muted"> · {props.company}</span> : null}</h1>
          {props.jobUrl && <a href={props.jobUrl} target="_blank" rel="noreferrer" className="text-sm text-accent underline">Job page</a>}
        </div>
        <select aria-label="Application status" className="input w-auto" value={status} disabled={pending} onChange={(e) => { const s = e.target.value; setStatus(s); start(async () => { await setApplicationStatus(props.id, s); }); }}>
          {STATUSES.map((s) => <option key={s} value={s}>{s.replace("_", " ").replace(/^./, (c) => c.toUpperCase())}</option>)}
        </select>
      </div>

      <section className="card flex flex-wrap items-center gap-4">
        <div className="text-center">
          <p className="text-4xl font-semibold">{Math.round(fit.score)}</p>
          <p className="text-xs text-muted">fit score</p>
        </div>
        <div className="flex-1 space-y-1">
          <span className={`inline-block rounded-full px-3 py-1 text-sm font-medium ${v.tone}`}>{v.label}</span>
          <p>{fit.headline}</p>
        </div>
      </section>

      <div className="flex flex-wrap gap-2">
        <button className={tab === "fit" ? "btn" : "btn-ghost"} onClick={() => setTab("fit")}>Why / why not</button>
        <button className={tab === "cv" ? "btn" : "btn-ghost"} onClick={() => setTab("cv")}>Tailored CV</button>
        <button className={tab === "letter" ? "btn" : "btn-ghost"} onClick={() => setTab("letter")}>Cover letter</button>
      </div>

      {tab === "fit" && (
        <div className="grid gap-4 sm:grid-cols-2">
          <List title="Why it fits" items={fit.why_it_fits} mark="✓" color="text-accent" />
          <List title="Gaps" items={fit.gaps} mark="!" color="text-warn" empty="No real gaps found." />
          <List title="How to handle the gaps (truthfully)" items={fit.how_to_close_gaps} mark="→" color="text-muted" />
          <List title="Dealbreakers" items={fit.red_flags} mark="✕" color="text-danger" empty="None found." />
          <div className="card sm:col-span-2">
            <h3 className="font-medium">Why it matters for you</h3>
            <p className="mt-1 text-sm">{fit.why_it_matters}</p>
          </div>
        </div>
      )}

      {(tab === "cv" || tab === "letter") && (
        <section className="card space-y-3">
          <h3 className="font-medium">Your contact details</h3>
          <p className="hint">Added to the downloads only. Saved in this browser, never sent to the server.</p>
          <div className="grid gap-2 sm:grid-cols-5">
            {(["name", "location", "phone", "email", "linkedin"] as const).map((k) => (
              <input key={k} className="input" placeholder={k === "linkedin" ? "linkedin.com/in/…" : k[0].toUpperCase() + k.slice(1)} value={contact[k] ?? ""} onChange={(e) => updateContact(k, e.target.value)} aria-label={k} />
            ))}
          </div>
        </section>
      )}

      {tab === "cv" && (
        <>
          <div className="flex flex-wrap gap-2">
            <button className="btn" onClick={() => downloadDocx(cvDocument(cv, contact), `${slug}_CV.docx`)}>Download Word</button>
            <button className="btn-ghost" onClick={() => print("cv")}>Save as PDF</button>
            <button className="btn-ghost" onClick={async () => { await navigator.clipboard.writeText(cvPlainText(cv, contact)); flash("CV copied"); }}>Copy text</button>
            {msg && <span className="self-center text-sm text-accent">{msg}</span>}
          </div>
          <div className="grid gap-4 lg:grid-cols-[1fr_280px]">
            <article id="print-cv" className="cv-paper space-y-3 bg-white px-7 py-8 text-[#202020] shadow-sm">
              <header className="text-center">
                <p className="text-2xl font-bold tracking-tight text-[#203c68]">{contact.name || "Your Name"}</p>
                <p className="mt-1 text-sm italic text-[#555]">{cv.headline}</p>
                <p className="mt-1 text-xs text-[#555]">{[contact.location, contact.phone, contact.email, contact.linkedin].filter(Boolean).join(" | ")}</p>
              </header>
              <CvSection title="Professional Summary"><p className="text-[13px] leading-[1.38]">{cv.summary}</p></CvSection>
              {cv.key_achievements.length > 0 && (
                <>
                  <div className="grid grid-cols-2 gap-2 bg-[#eaf0f7] p-3 sm:grid-cols-4">
                    {cv.key_achievements.slice(0, 4).map((item, i) => <p key={i} className="text-center text-[11px] font-semibold leading-snug text-[#203c68]">{item}</p>)}
                  </div>
                  <CvSection title="Key Achievements"><Bullets items={cv.key_achievements} /></CvSection>
                </>
              )}
              {cv.skills.length > 0 && <CvSection title="Core Competencies"><p className="text-[12px] leading-snug">{cv.skills.join("  •  ")}</p></CvSection>}
              <CvSection title="Professional Experience">
                <div className="space-y-2">
                  {cv.experience.map((e, i) => (
                    <div key={i}>
                      <div className="flex flex-wrap items-baseline justify-between gap-x-3">
                        <p className="text-[13px] font-bold">{e.role} <span className="font-normal">|</span> <span className="italic">{e.company}{e.location ? `, ${e.location}` : ""}</span></p>
                        <p className="shrink-0 text-[11px] font-bold text-[#203c68]">{e.dates}</p>
                      </div>
                      <Bullets items={e.bullets} />
                    </div>
                  ))}
                </div>
              </CvSection>
              {cv.tools.length > 0 && <CvSection title="Platforms & Tools"><p className="text-[12px]">{cv.tools.join("  ·  ")}</p></CvSection>}
              {(cv.education.length > 0 || cv.certifications.length > 0) && (
                <CvSection title="Education & Certifications">
                  <div className="grid gap-3 sm:grid-cols-2">
                    <div>{cv.education.length > 0 && <p className="mb-1 text-[11px] font-bold text-[#203c68]">EDUCATION</p>}{cv.education.map((e, i) => <p key={i} className="text-[11px] leading-snug">{e}</p>)}</div>
                    <div>{cv.certifications.length > 0 && <p className="mb-1 text-[11px] font-bold text-[#203c68]">CERTIFICATIONS</p>}{cv.certifications.map((e, i) => <p key={i} className="text-[11px] leading-snug">{e}</p>)}</div>
                  </div>
                </CvSection>
              )}
            </article>  </article>
            <aside className="space-y-3">
              <List title="Job keywords included" items={cv.keywords_used} mark="✓" color="text-accent" />
              <List title="Job keywords you don't have (not added)" items={cv.keywords_missing} mark="–" color="text-muted" empty="None." />
              <List title="What was changed" items={cv.changes_made} mark="•" color="text-muted" />
            </aside>
          </div>
        </>
      )}

      {tab === "letter" && (
        <>
          <div className="flex flex-wrap gap-2">
            <button className="btn" onClick={() => downloadDocx(letterDocument(letter, contact), `${slug}_Cover_Letter.docx`)}>Download Word</button>
            <button className="btn-ghost" onClick={() => print("letter")}>Save as PDF</button>
            <button className="btn-ghost" onClick={async () => { await navigator.clipboard.writeText(letter); flash("Letter copied"); }}>Copy text</button>
            <button className="btn-ghost" disabled={pending} onClick={() => start(async () => { const r = await saveCoverLetter(props.id, letter); flash(r.ok ? "Saved" : "Could not save"); })}>Save edits</button>
            {msg && <span className="self-center text-sm text-accent">{msg}</span>}
          </div>
          <textarea className="input min-h-[420px] leading-relaxed" value={letter} onChange={(e) => setLetter(e.target.value)} aria-label="Cover letter" />
          <article id="print-letter" className="hidden whitespace-pre-line bg-white text-[#1c1b19] print:absolute print:block">
            <p className="font-bold">{contact.name}</p>
            <p className="mb-6 text-sm">{[contact.phone, contact.email, contact.linkedin].filter(Boolean).join(" | ")}</p>
            {letter}
          </article>
        </>
      )}
    </div>
  );
}

function List({ title, items, mark, color, empty }: { title: string; items: string[]; mark: string; color: string; empty?: string }) {
  if (!items?.length && !empty) return null;
  return (
    <div className="card">
      <h3 className="font-medium">{title}</h3>
      {items?.length ? (
        <ul className="mt-2 space-y-1.5 text-sm">
          {items.map((it, i) => <li key={i} className="flex gap-2"><span className={color} aria-hidden>{mark}</span><span>{it}</span></li>)}
        </ul>
      ) : (
        <p className="mt-1 text-sm text-muted">{empty}</p>
      )}
    </div>
  );
}

const CvSection = ({ title, children }: { title: string; children: React.ReactNode }) => (
  <section>
    <h4 className="mb-1 border-b border-[#ccc] text-xs font-bold tracking-wider">{title.toUpperCase()}</h4>
    {children}
  </section>
);

const Bullets = ({ items }: { items: string[] }) => (
  <ul className="list-disc space-y-0.5 pl-5 text-sm">{items.map((b, i) => <li key={i}>{b}</li>)}</ul>
);
