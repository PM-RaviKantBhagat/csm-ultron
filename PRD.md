# PRD — CSM Ultron (MVP)

Version: Nov 12, 2026

## 1. Overview

We are building a web app that writes one strong LinkedIn post every morning for an experienced Customer Success Manager (CSM), so the right recruiters and hiring managers notice him. Supporting tools help him find CS peers, open roles and the people hiring for them, and build the best possible CV. The product is called **CSM Ultron**.

**Problem.** The first user is a CSM with 10 years of experience who wants a senior or leadership role. He knows the work but does not post on LinkedIn regularly. Writing daily takes time, and generic AI posts sound fake and can hurt his credibility.

**Objective.** Help an experienced Customer Success professional build visibility, credibility and real professional relationships that improve his chances of getting hired.

**Target user (MVP).** One person: a senior CSM (10 years) in India, open to roles in India, the UK and the US. Targets: Senior CSM, Head of Customer Success, Director of Customer Success. Build the app single-user first, but keep the data model ready for more users later.

**Positioning rule.** Every post must show him as an experienced professional who understands the business, never as someone desperate for a job. No "open to work" begging in posts.

## 2. Goals, non-goals and success metrics

The app wins when it produces recruiter conversations and interviews, not likes.

**Goals**

- Generate three daily post options in his voice, with one marked as the best pick.
- Learn from top CS creators what topics, hooks and structures work, without copying them.
- Keep posts in simple, conversational English with no jargon.
- Track career outcomes next to content outcomes.
- Learn every day from what he picks, edits and publishes, and from his results, to improve topics, style and his CV.

**Non-goals (MVP)**

- Auto-posting to LinkedIn. He copies, edits and posts himself.
- Making him famous or chasing follower counts.
- Guaranteeing a job. The app improves the odds; it cannot promise an offer.
- Mass outreach or spam messaging.

**Success metrics**

| Type | Metric | How captured (MVP) |
| --- | --- | --- |
| Career (primary) | Recruiter profile visits | Manual weekly entry |
| Career (primary) | Relevant connection requests | Manual weekly entry |
| Career (primary) | Recruiter conversations | Manual entry |
| Career (primary) | Interview invitations | Manual entry |
| Career (primary) | Job offers | Manual entry |
| Content | Impressions | Manual entry per post |
| Content | Relevant comments | Manual entry per post |
| Content | Profile visits | Manual weekly entry |
| Content | New followers from the CS industry | Manual weekly entry |
| Product | Days with a post published | Auto: user marks post as published |

Career metrics carry more weight than content metrics in every dashboard and in the learning loop.

## 3. Scope and priorities

The daily post generator is the core of the product; everything else supports it. Build P0 first and ship it before starting P1.

| Priority | Feature | Phase |
| --- | --- | --- |
| P0 | Candidate profile and writing preferences | MVP |
| P0 | Voice onboarding interview (4.1a) | MVP |
| P0 | LinkedIn history import and audit (4.1b) | MVP |
| P0 | Creator research and content intelligence | MVP |
| P0 | Daily LinkedIn post generator (3 options, 1 best pick) | MVP |
| P0 | Post history and topic de-duplication | MVP |
| P0 | Daily learning loop (4.10) | MVP |
| P1 | CSM network discovery | MVP |
| P1 | Job and hiring intelligence | MVP |
| P1 | Recruiter and hiring-contact discovery | MVP |
| P1 | CV builder (5.5) | MVP |
| P1 | Outcome tracking (manual metric entry) | MVP |
| P2 | Advanced analytics dashboards | Later |
| P2 | Multi-user accounts | Later |

## 4. Module 1 — LinkedIn Content Intelligence (P0)

Each morning the app delivers three original post options in his voice, built from what works for top CS creators and from his real experience.

### 4.1 Candidate profile (onboarding)

Editable at any time. The generator must use this on every run. It can be filled by form or by the voice interview (4.1a).

- Name, current title, years of experience (10), location, target roles and target countries.
- Career history: companies, roles, team sizes, customer segments (SMB, mid-market, enterprise), industries.
- Achievements with numbers: retention, churn, NRR, renewals, team growth, processes built.
- Real stories: a bank of 10–30 work stories (a churn save, a failed onboarding, a hard escalation, a hire that worked out).
- Opinions: strong views he holds about CS, SaaS, AI and leadership.
- Topics to avoid, and company or client names that must never be mentioned.
- Writing samples: 3–5 of his own posts or messages, used for voice matching.
- Style toggles: emoji (default off), hashtags (default 3 max, at the end), post length (default 120–220 words).

#### 4.1a Voice onboarding interview (P0)

He can talk to the app instead of filling forms. The app interviews him and builds his profile and story bank from his answers.

- "Talk to me" button: browser microphone recording, speech-to-text (e.g. OpenAI Whisper or Deepgram via an adapter), Claude as the interviewer.
- Guided interview, one question at a time: career history, team sizes, customers handled, achievements with numbers, hard situations, wins, failures, opinions on CS and AI.
- Claude asks follow-ups to get specifics: "What was churn before and after?", "How many accounts?", "What did you do differently?"
- After each session, Claude extracts structured facts, achievements and stories, and shows them for him to approve, edit or delete before saving.
- He can come back anytime for a short "story session" (5–10 minutes) to add new stories. The generator flags when the story bank runs low.
- Keep audio only until it is transcribed, then delete it; keep the approved text.
- Text fallback: the same interview can run as a typed chat.

#### 4.1b LinkedIn history import and audit (P0)

The app learns from what he has already posted and tells him what worked, what didn't, and what to change.

- **Connect LinkedIn** with Sign In with LinkedIn (OpenID Connect) for name, photo and email. LinkedIn's standard API does not give ordinary apps access to a member's past posts, so do not rely on it for history.
- **Post history:** guide him to request his LinkedIn data export (Settings → Data privacy → Get a copy of your data) and upload the ZIP. Parse the posts/shares and profile files from it. Also allow pasting individual posts with their numbers.
- **Audit report:** Claude reviews his past posts and profile, then gives: top-performing topics and formats, weak patterns (jargon, long paragraphs, job-seeking tone, no clear point), gaps against target roles, and 5 concrete do's and don'ts.
- Feed the audit into the learning loop (4.10) as the starting weights and voice samples.
- Never automate actions on his LinkedIn account.

### 4.2 Creator research engine

The app keeps a list of CS creators and studies their public posts for patterns, not text to reuse.

- Seed list (starting candidates, not a ranking): Nick Mehta, Lincoln Murphy, Jay Nathan, Kristi Faltorusso, Rachel Provan, Daphne Costa Lopes, Maranda Dziekonski.
- Separate lists for India, UK and US. Admin can add, remove and tag creators by country.
- For each creator, store: profile URL, country, focus areas, posting frequency, and a set of analysed posts.
- For each analysed post, extract with Claude: topic, content pillar, hook type, structure, length, tone, call-to-action, and engagement signals (reactions, comments, whether comments are real discussion).
- Output a weekly **Patterns report**: top topics, best hook types, common structures, and what drives real discussion.
- Rule: never store or reuse a creator's sentences in generated posts. Analysis stores summaries and tags, plus a short excerpt at most for the UI.

See section 6.4 for how post data is collected within LinkedIn's terms.

### 4.3 Industry news research

Daily, collect 10–20 recent items on Customer Success, SaaS, AI in CS, retention, churn, onboarding and customer experience. Store title, source, URL, date and a one-line summary. Use a web search API (see 6.1).

### 4.4 Daily generation workflow

Runs automatically at 06:30 IST (configurable). Also runs on demand from a "Generate now" button.

1. Load the candidate profile, the last 30 posts, the current Patterns report and the learning weights.
2. Load today's industry news items.
3. Pick the content pillar for the day, keeping the weekly mix close to the target allocation (4.6), adjusted by learning weights.
4. Generate 5 candidate topics; drop any that repeat a topic from the last 21 days or don't match his real experience.
5. Pick the best 3 topics, each with a different angle.
6. Write one post per topic using the best-fit framework (4.5) and the language rules (4.7).
7. Run the quality check (4.8) on each post; rewrite any that fail, max 2 retries.
8. Rank the 3 posts and mark one as **Best pick**, with a one-line reason.
9. Save all three and show them on the Today screen with a suggested posting time and a Copy button.

### 4.5 Writing frameworks

The default is our **S-I-R-E** framework. It is a starting point, not a rule for every post.

| Step | What it does | Example |
| --- | --- | --- |
| S — Story / strong opening | A relatable experience, surprising observation or clear opinion in 1–2 lines | "I have seen companies lose good customers even when the product worked perfectly." |
| I — Insight | What happened, why it matters, the real lesson | 2–4 short lines |
| R — Recommendation | 2–3 practical things another CSM can do | Short list or short lines |
| E — Engagement | One natural question that invites others to share | "What is the first sign of churn you watch for?" |

Other formats the generator may choose: personal story, contrarian opinion, practical lesson or checklist, industry commentary on a news item, career lesson. Each post records which format it used, so the learning loop can compare them.

### 4.6 Content pillars

These are our starting allocations, not industry benchmarks.

| Pillar | Target share | Example topic |
| --- | --- | --- |
| Customer Success strategies and practical lessons | 30% | Why customer onboarding fails |
| Leadership and team management | 20% | Lessons from managing CS teams |
| AI and the future of Customer Success | 20% | How AI is changing CSM work |
| Personal experiences and career lessons | 20% | What 10 years in CS taught me |
| Industry opinions and discussions | 10% | Why SaaS companies misunderstand churn |

Over time, posts should show recruiters he can: manage enterprise customers, improve retention and reduce churn, lead and develop CSM teams, build CS processes, work with product, sales and operations, understand SaaS business models, and use AI to improve CS operations. Tag each post with the skills it demonstrates.

### 4.7 Language rules (non-negotiable)

The app must write like an experienced CSM talking to another professional, not like an AI writing a corporate post. Put these rules directly into the generation system prompt.

| Rule | Requirement |
| --- | --- |
| English | Simple, everyday English |
| Sentences | Short and conversational; aim under 15 words |
| Jargon | Avoid; if a CS term is needed (NRR, QBR), explain it in plain words or skip it |
| Tone | Experienced, confident, approachable |
| Authenticity | Sound like a real person; use his real stories and numbers only |
| Examples | Practical workplace situations |
| Formatting | One idea per line or short paragraph; white space between |
| Engagement | A natural question; never engagement bait ("comment YES", "agree?") |
| Originality | Never copy or closely paraphrase another creator |
| Positioning | Show senior-level expertise; never sound desperate |

**Banned words and phrases list** (editable): leverage, synergy, game-changer, unlock, delve, in today's fast-paced world, orchestrate, holistic, paradigm, "Let that sink in", "Here's the thing", and similar AI clichés. No em dashes by default.

Avoid: "Customer Success transformation requires a proactive, data-driven, cross-functional approach to maximising NRR through scalable lifecycle orchestration."

Write like: "Customer Success is not just about keeping customers happy. It is about helping customers get real value from the product. When customers see results, they stay longer, trust you more and grow with your business."

### 4.8 Quality check

Run automatically before showing a post. Use a code check plus a second Claude call as reviewer.

- Readability: Flesch reading ease 60 or higher; average sentence under 15 words (code check).
- No banned words or phrases (code check).
- Length inside the user's range (code check).
- Facts: every claim about his career comes from the profile; no invented numbers or employers (reviewer).
- Originality: no sentence closely matches any stored creator excerpt (similarity check: code + reviewer).
- Positioning: sounds senior and confident, not job-seeking (reviewer).
- No engagement bait; ends with a genuine question or clear takeaway (reviewer).

Show a small pass badge per check on each post.

### 4.9 Today screen and post history

- Today screen: three post cards, Best pick first, each with pillar, format, skills shown, suggested time and quality badges.
- Actions per post: Copy, Edit inline, Regenerate, "Make it shorter", "Make it more personal", Mark as published.
- When he marks a post as published, ask for the LinkedIn post URL (optional) and save his final edited text. The edited text becomes a new voice sample.
- History screen: all generated and published posts, filter by pillar and date, search by text.

### 4.10 Daily learning loop (P0, from day one)

The app learns every day from what it suggests and what he actually posts, and uses it to raise his chances of getting hired. "Learning" means updating stored weights, voice samples and summaries that feed the prompts — not fine-tuning a model.

- Track daily: which of the 3 options he picked, which he skipped, what he edited, and when he published.
- Learn his voice from his edits: words he removes, phrases he adds, length he prefers. Update voice samples automatically.
- Score each published post on career outcomes first (recruiter visits, relevant connection requests, recruiter messages, interview invites), then content metrics.
- Each night, update weights for topics, pillars, formats, hooks and posting times based on those scores.
- Next morning's topic picking and ranking use the updated weights.
- Weekly "What's working" summary: best topics, formats and times for attracting recruiters, plus 2–3 changes for next week.
- Link learning to jobs: favour topics that show the skills most asked for in saved job listings.

### 4.11 Best time to post (daily)

Every morning the app suggests one best posting time for that day, shown in IST on the Best pick card, with a backup slot.

- **Starting defaults:** weekday morning and lunch windows for the audience he targets most (India, UK or US recruiters), converted to IST. These are starting guesses, not proven rules.
- **Learns daily:** compares the reach and recruiter signals of his own posts by day and hour, and moves the suggestion toward what works for him.
- **Day-aware:** separate suggestions per weekday; flags weekends and public holidays in his target countries as weaker days.
- **Reminder:** optional browser notification 10 minutes before the suggested time.
- Store the suggested and actual post time on every post so the learning loop can compare them.

## 5. Modules 2–5 — Supporting features (P1)

These modules turn visibility into conversations: who to connect with, which companies are hiring, who to contact, and a CV that converts.

### 5.1 Module 2 — CSM Network Discovery

- Find CS professionals, leaders and thought leaders in India, the UK and the US, filtered by country, seniority, company size and industry.
- Show name, title, company, country, LinkedIn URL and why they are relevant (e.g. "Head of CS at a Series B SaaS in London").
- Save people to a **Network list** with status: To connect, Request sent, Connected, Talking.
- For each person, generate a short, personal connection note under 300 characters. He sends it himself.
- Suggest 5 people per day, not more.

### 5.2 Module 3 — CSM Hiring Intelligence

- Collect open roles: Senior CSM, Lead CSM, CS Manager, Head of Customer Success, Director / VP of Customer Success.
- Locations: India (incl. remote), UK, US; remote-friendly flag.
- Store company, title, location, posted date, source URL, salary if listed, and a short summary.
- Score each role 0–100 for fit against his profile, with a one-line reason.
- Job board with status: New, Saved, Applied, Interviewing, Rejected, Offer. Hide roles older than 30 days by default.
- Daily digest of the top 5 new roles on the Today screen.
- **Job source (decided):** the careers boards of 100 target startups, AI startups and tech companies (`mcp/jobs/data/companies.json`), read through public job-board APIs (Greenhouse, Lever, Ashby, Workable, SmartRecruiters) by the CSM Ultron Jobs MCP server (`mcp/jobs`). A `verify_sources` tool confirms each company's board and fixes wrong ones.
- **Polling:** fetch all boards every 3 hours, store only new or changed CS roles, and close roles that disappear. Show "new since last check" on the job board.

### 5.3 Module 4 — Recruiter and Hiring-Contact Discovery

- For a saved job or a target company, find the likely hiring manager (Head/VP of CS) and relevant recruiters or talent partners.
- Show name, title, LinkedIn URL and a verified work email where available, with the data source and verification status.
- Generate a short outreach draft (email or LinkedIn note) that refers to the role and one relevant post or achievement.
- Never send messages automatically. He reviews and sends.
- Log every contact against the job, with the date contacted and the reply status.

### 5.4 Outcome tracking

- Weekly check-in form (Sunday prompt) for the career and content metrics in section 2.
- Per-post fields: impressions, reactions, comments, relevant comments, profile visits after posting.
- Simple dashboard: posts published per week, recruiter conversations, interviews, offers. Career metrics shown first.

### 5.5 Module 5 — CV Builder

The app builds and keeps improving the strongest possible CV for senior CS roles, from the same profile, stories and achievements.

- **Master CV:** generated from the profile and story bank; results-first bullets with numbers (retention, churn, NRR, renewals, team size); simple, plain English; no invented facts.
- **Tailored CVs:** one click per saved job; rewrites summary and bullets to match the job's keywords and the skills it asks for, without adding anything untrue.
- **ATS check:** score 0–100 for keyword match, clean single-column layout, standard headings, and length (2 pages max); list the fixes.
- **CV review:** Claude acts as a senior CS hiring manager and flags weak bullets, vague claims and missing numbers, with suggested rewrites.
- **Export:** PDF and DOCX, ATS-friendly template; keep every version with the job it was sent to.
- **Voice updates:** new achievements from the voice interview (4.1a) are offered as new CV bullets.

**Daily learning for the CV:** each day the app reads newly saved job listings and updates the most-wanted skills and keywords; it tracks which CV versions led to replies and interviews; it suggests CV changes when the market or results shift. The CV and the post generator share these learnings, so posts showcase the same skills the CV claims.

## 6. Technical design

Build a responsive web app on Next.js, Neon and a free AI provider (Groq by default), deployed on Vercel. Everything must stay on free plans. Every external data source sits behind an adapter so it can be swapped, and every optional integration (contacts, jobs, speech-to-text) must fail gracefully when its key is missing.

### 6.1 Tech stack

| Layer | Choice | Notes |
| --- | --- | --- |
| Frontend | Next.js (App Router), TypeScript, Tailwind, shadcn/ui | Mobile-friendly; he will copy posts from his phone |
| Backend | Next.js server actions + API routes | Keep logic in `/lib/services` |
| Database + auth | Neon Free (Postgres) + Neon Auth (Managed Better Auth) + Neon object storage | Email and password login limited to `ALLOWED_EMAILS`; every query filters by user id on the server |
| Scheduler | GitHub Actions cron (free): posts 06:30 IST; job polling every 3 hours (`0 */3 * * *`); learning 23:30 IST | Calls `/api/cron/*` with `CRON_SECRET`. Vercel Hobby only allows daily crons |
| AI | Provider-agnostic layer (`lib/ai.ts`). Default: Groq free tier, Llama 3.3 70B. Optional: Claude, OpenRouter, xAI | Prompts stored as versioned files in `/prompts`. Switch provider with env vars only |
| Speech-to-text | Browser built-in speech recognition (free) | Typed chat fallback in browsers without it |
| News search | Web search API adapter (e.g. Tavily or Serper) | Key in env vars |
| Contact data | Adapters for Apollo, Lusha and/or Hunter; email verification via MillionVerifier | Each optional; connected later |
| CV export | Server-side PDF (e.g. react-pdf) and DOCX (e.g. docx npm) | ATS-friendly single-column template |
| Hosting | Vercel Hobby (free, non-commercial) | Env vars for all keys |

### 6.2 Data model

| Table | Key fields |
| --- | --- |
| `profiles` | user_id, name, title, years_exp, location, target_roles[], target_countries[], achievements (jsonb), opinions (jsonb), avoid_topics[], banned_names[], style_prefs (jsonb) |
| `stories` | id, user_id, title, body, tags[], times_used, last_used_at |
| `voice_samples` | id, user_id, text, source (manual / edited_post / linkedin_import) |
| `interview_sessions` | id, user_id, started_at, transcript, extracted (jsonb), status (pending_review / approved) |
| `linkedin_imports` | id, user_id, uploaded_at, posts_count, audit_report (jsonb) |
| `creators` | id, name, linkedin_url, country, focus_areas[], posting_freq, active |
| `creator_posts` | id, creator_id, url, posted_at, excerpt (max 200 chars), topic, pillar, hook_type, structure, length, reactions, comments, discussion_quality, analysed_at |
| `pattern_reports` | id, week_start, summary (jsonb) |
| `news_items` | id, title, source, url, published_at, summary, topic_tags[] |
| `generation_runs` | id, user_id, run_at, pillar, status, error |
| `posts` | id, run_id, user_id, topic, pillar, format, hook_type, skills_shown[], body, final_body, is_best_pick, best_pick_reason, quality (jsonb), suggested_time, status (draft / published / skipped), linkedin_url, published_at |
| `post_events` | id, post_id, event (shown / picked / skipped / edited / published), diff, created_at |
| `post_metrics` | post_id, impressions, reactions, comments, relevant_comments, profile_visits, recorded_at |
| `weekly_outcomes` | user_id, week_start, recruiter_visits, relevant_requests, recruiter_convos, interviews, offers, followers_cs |
| `learning_weights` | user_id, dimension (topic / pillar / format / hook / post_time / skill), key, weight, updated_at |
| `people` | id, name, title, company, country, linkedin_url, relevance_note, status, connection_note |
| `jobs` | id, source_id (ats:board:job_id), company, title, location, remote, posted_at, url, salary, summary, skills[], fit_score, fit_reason, status, first_seen_at, last_seen_at, closed_at |
| `job_sources` | company, domain, category, region, ats, board, verified, last_checked_at, last_error |
| `contacts` | id, job_id, company, name, title, linkedin_url, email, email_status, source, contacted_at, reply_status |
| `cv_versions` | id, user_id, job_id (null = master), content (jsonb), ats_score, review (jsonb), file_url, created_at, outcome |
| `banned_phrases` | id, phrase |

### 6.3 Key prompts (store in `/prompts`, versioned)

- `interview` — runs the onboarding interview, one question at a time, with follow-ups for numbers.
- `extract_profile` — turns an interview transcript into structured facts, achievements and stories (JSON).
- `linkedin_audit` — reviews past posts and profile; returns the audit report (JSON).
- `analyse_creator_post` — returns JSON tags for a creator post.
- `weekly_patterns` — summarises a week of analysed posts into the Patterns report.
- `pick_topics` — returns 5 topic ideas with pillar, angle, matching story ID and skills shown, using learning weights.
- `write_post` — writes one post; includes the full language rules, banned list, profile, chosen story and 2 voice samples.
- `review_post` — returns pass/fail per quality check with reasons.
- `rank_posts` — picks the Best pick with a one-line reason.
- `learn_from_edits` — summarises his edits into voice-preference notes.
- `job_fit`, `connection_note`, `outreach_draft` — for Modules 2–4.
- `cv_build`, `cv_tailor`, `cv_review` — for Module 5.

All Claude calls return JSON validated with Zod. Log token use per run.

### 6.4 Data sourcing and compliance

LinkedIn's User Agreement prohibits scraping and automated activity on its site, and accounts can be restricted for it. So the MVP must not scrape LinkedIn or automate a logged-in LinkedIn account.

- **His own history:** the official LinkedIn data export ZIP he downloads and uploads (4.1b).
- **Creator posts (MVP):** an "Add post" form where he or an admin pastes a post URL, the text and the visible engagement numbers. The app analyses and stores tags plus a short excerpt only.
- **Later option:** plug in a licensed third-party data provider through the same adapter, after checking its terms.
- **Jobs:** use job-board APIs or feeds that permit this use, plus manual "Add job" by URL or pasted description.
- **Contacts:** use providers he licenses (Apollo, Lusha, Hunter) through their official APIs. Show source and verification status. Respect opt-outs.
- **Posting:** manual only. No auto-posting, auto-commenting or auto-connecting.
- **Privacy:** store only professional contact data; let him delete any person, contact, story or import. Delete raw audio after transcription. Keep API keys server-side only.

## 7. Build plan and acceptance criteria

Build in four milestones; each must work end to end before the next starts.

| Milestone | Delivers | Done when |
| --- | --- | --- |
| M1 — Foundation | Repo, Neon schema, auth, profile and story bank, voice interview (4.1a), LinkedIn export import and audit (4.1b) | He can log in, complete his profile by voice with 10+ approved stories, and see an audit of his past posts |
| M2 — Daily generator | Topic picking, `write_post`, quality check, ranking, Today screen, history, cron, daily learning loop (4.10) | Three posts appear by 06:45 IST, one marked Best pick, all passing checks; next day's picks reflect yesterday's choices |
| M3 — Content intelligence | Creator list, Add post form, analysis, weekly Patterns report, news search | Patterns report feeds topic and hook choice in M2 |
| M4 — Career tools | Network list, job board with fit score, contact discovery adapters, outreach drafts, CV builder (5.5), outcome tracking | He can save a job, generate a tailored CV with an ATS score, find a contact and log a reply |

### 7.1 Acceptance criteria for the daily generator

- Three posts per day, different pillars or angles, one Best pick with a reason.
- Each post is 120–220 words by default, Flesch reading ease 60+, no banned phrases.
- No topic repeats within 21 days; no story reused within 14 days.
- Every career fact traces to the profile or story bank. Zero invented numbers.
- No sentence closely matches a stored creator excerpt.
- Copy button copies clean text with LinkedIn-friendly line breaks.
- If the cron run fails, the Today screen shows the error and a Retry button.

### 7.2 Open questions

- Review the 100-company job source list after the first verify run (5.2).
- Which contact provider(s) the friend has paid access to (to be connected later).
- Which audience to weight most when picking post times: India, UK or US recruiters?
- Who runs creator post imports each week: the friend or an admin?

### 7.3 Instructions for Claude (the developer)

- Read this whole PRD before writing code. Ask about any open question that blocks a milestone; otherwise pick a sensible default and note it in `DECISIONS.md`.
- Start with M1, then M2. Do not start M3 or M4 until M2 meets its acceptance criteria.
- Put the language rules (4.7) and banned list into the `write_post` and `review_post` prompts word for word.
- Never build LinkedIn scraping, auto-posting or auto-messaging (6.4).
- Keep all secrets in environment variables; provide `.env.example`. API keys and contact providers will be added later, so every integration must work in a "not configured" state.
- Seed the database with the creator list (4.2), the five pillars (4.6) and the banned phrases (4.7).
- Write tests for the quality checks, topic de-duplication, pillar rotation and learning-weight updates.
- The jobs MCP server in `mcp/jobs` already exists and is tested. Reuse it for Module 3; do not rebuild it.
- Ship a `README.md` with setup, env vars, how to run the cron jobs locally, and how to deploy to Vercel.
