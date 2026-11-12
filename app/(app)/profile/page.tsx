import { requireUser } from "@/lib/auth/server";
import { ensureProfile, listStories } from "@/lib/profile";
import { addStory, deleteStory, saveProfile } from "./actions";

const COUNTRIES = [
  { code: "IN", label: "India" },
  { code: "UK", label: "UK" },
  { code: "US", label: "US" },
];

export default async function ProfilePage() {
  const user = await requireUser();
  const p = await ensureProfile(user.id, user.name);
  const stories = await listStories(user.id);
  const join = (a?: string[] | null) => (a ?? []).join("\n");

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-semibold">Profile</h1>
        <p className="mt-1 text-muted">Everything the posts and CV are built from. <a className="text-accent underline" href="/cv">Import your CV</a> or <a className="text-accent underline" href="/interview">talk to Ultron</a> to fill it in, then edit anything here.</p>
      </div>

      <form action={saveProfile} className="card space-y-5">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Name" name="name" defaultValue={p.name ?? ""} />
          <Field label="Current title" name="title" defaultValue={p.title ?? ""} placeholder="Senior Customer Success Manager" />
          <Field label="Years of experience" name="years_exp" type="number" defaultValue={p.years_exp?.toString() ?? ""} />
          <Field label="Location" name="location" defaultValue={p.location ?? ""} placeholder="Bengaluru, India" />
        </div>

        <fieldset className="space-y-3 rounded-lg border border-accent bg-accent-soft p-4">
          <label className="flex items-center gap-3">
            <input type="checkbox" name="open_to_work" defaultChecked={p.open_to_work} className="h-4 w-4" />
            <span className="font-medium">I’m open to work right now</span>
          </label>
          <p className="hint">When on: one confident “career update” post each week, and an optional “P.S. I’m open to…” line under daily posts (you can switch it off per post). Also turn on LinkedIn’s own <b>Open to work</b> setting on your profile; “Recruiters only” is the quieter option.</p>
          <div className="grid gap-4 sm:grid-cols-3">
            <div>
              <label className="label" htmlFor="work_mode">Work mode</label>
              <select className="input" id="work_mode" name="work_mode" defaultValue={p.availability?.work_mode ?? "any"}>
                <option value="any">Any</option>
                <option value="remote">Remote</option>
                <option value="hybrid">Hybrid</option>
                <option value="onsite">On-site</option>
              </select>
            </div>
            <Field label="Available from" name="notice" defaultValue={p.availability?.notice ?? ""} placeholder="Immediately / 30 days" />
            <Field label="One line for recruiters (optional)" name="availability_note" defaultValue={p.availability?.note ?? ""} placeholder="Strongest in enterprise SaaS and AI products" />
          </div>
          <p className="hint">Roles and countries below are used in the open-to-work line.</p>
        </fieldset>

        <Area label="Target roles" name="target_roles" hint="One per line" defaultValue={join(p.target_roles)} placeholder={"Head of Customer Success\nDirector of Customer Success"} />

        <div className="grid gap-4 sm:grid-cols-2">
          <fieldset>
            <legend className="label">Open to roles in</legend>
            <div className="flex gap-4">
              {COUNTRIES.map((c) => (
                <label key={c.code} className="flex items-center gap-2 text-sm">
                  <input type="checkbox" name="target_countries" value={c.code} defaultChecked={p.target_countries?.includes(c.code)} /> {c.label}
                </label>
              ))}
            </div>
          </fieldset>
          <div>
            <label className="label" htmlFor="primary_audience">Recruiters to reach first</label>
            <select className="input" id="primary_audience" name="primary_audience" defaultValue={p.primary_audience}>
              {COUNTRIES.map((c) => <option key={c.code} value={c.code}>{c.label}</option>)}
            </select>
            <p className="hint mt-1">Used to pick the best time to post.</p>
          </div>
        </div>

        <Area
          label="Career history"
          name="career_history"
          hint="One job per line: Company | Role | Years | Notes"
          rows={5}
          defaultValue={(p.career_history ?? []).map((c) => [c.company, c.role, c.years, c.notes].filter(Boolean).join(" | ")).join("\n")}
          placeholder="Acme SaaS | Senior CSM | 2021–now | 40 enterprise accounts, $6M ARR"
        />
        <Area label="Achievements with numbers" name="achievements" hint="One per line. Real numbers only." rows={5} defaultValue={(p.achievements ?? []).map((a) => a.text).join("\n")} placeholder="Cut churn in my book from 14% to 6% in 12 months" />
        <Area label="Opinions you hold" name="opinions" hint="One per line" rows={4} defaultValue={join(p.opinions as string[])} placeholder="Most churn starts in the first 90 days, not at renewal" />

        <div className="grid gap-4 sm:grid-cols-2">
          <Area label="Topics to avoid" name="avoid_topics" hint="One per line" defaultValue={join(p.avoid_topics)} />
          <Area label="Names never to mention" name="banned_names" hint="Clients, employers. One per line." defaultValue={join(p.banned_names)} />
        </div>

        <fieldset className="grid gap-4 sm:grid-cols-4">
          <legend className="label sm:col-span-4">Post style</legend>
          <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="emoji" defaultChecked={p.style_prefs?.emoji} /> Allow emoji</label>
          <Field label="Max hashtags" name="max_hashtags" type="number" defaultValue={String(p.style_prefs?.max_hashtags ?? 3)} />
          <Field label="Min words" name="min_words" type="number" defaultValue={String(p.style_prefs?.min_words ?? 120)} />
          <Field label="Max words" name="max_words" type="number" defaultValue={String(p.style_prefs?.max_words ?? 220)} />
        </fieldset>

        <button className="btn">Save profile</button>
      </form>

      <section className="space-y-4">
        <div className="flex items-baseline justify-between">
          <h2 className="text-lg font-semibold">Story bank</h2>
          <span className="text-sm text-muted">{stories.length} stories · aim for 10–30</span>
        </div>

        <form action={addStory} className="card space-y-3">
          <Field label="Story title" name="title" placeholder="Saved a $400k account after a failed rollout" />
          <Area label="What happened" name="body" rows={4} hint="Situation, what you did, the result with a number. Plain words." />
          <Field label="Tags" name="tags" placeholder="churn, enterprise, escalation" />
          <button className="btn-ghost">Add story</button>
        </form>

        <ul className="space-y-3">
          {stories.map((s) => (
            <li key={s.id} className="card">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <h3 className="font-medium">{s.title}</h3>
                  <p className="mt-1 whitespace-pre-line text-sm text-muted">{s.body}</p>
                  {s.tags.length > 0 && <p className="mt-2 text-xs text-accent">{s.tags.map((t) => `#${t}`).join(" ")}</p>}
                </div>
                <form action={deleteStory}>
                  <input type="hidden" name="id" value={s.id} />
                  <button className="text-sm text-muted hover:text-danger" aria-label={`Delete ${s.title}`}>Delete</button>
                </form>
              </div>
            </li>
          ))}
          {stories.length === 0 && <li className="text-sm text-muted">No stories yet. The interview is the fastest way to add them.</li>}
        </ul>
      </section>
    </div>
  );
}

function Field({ label, name, ...rest }: { label: string; name: string } & React.InputHTMLAttributes<HTMLInputElement>) {
  return (
    <div>
      <label className="label" htmlFor={name}>{label}</label>
      <input className="input" id={name} name={name} {...rest} />
    </div>
  );
}

function Area({ label, name, hint, rows = 3, ...rest }: { label: string; name: string; hint?: string; rows?: number } & React.TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return (
    <div>
      <label className="label" htmlFor={name}>{label}</label>
      <textarea className="input" id={name} name={name} rows={rows} {...rest} />
      {hint && <p className="hint mt-1">{hint}</p>}
    </div>
  );
}
