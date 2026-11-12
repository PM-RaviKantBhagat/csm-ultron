# Decisions

Defaults chosen while building, so future work stays consistent. Newest first.

| Date | Decision | Why |
| --- | --- | --- |
| 2026-11-12 | **Starter posts** when he has no stories yet: opinions, frameworks and industry takes, never invented events or numbers, each with a "make it yours" tip | He can do the interview later; fabricated experience would hurt credibility with recruiters |
| 2026-11-12 | Creator playbook (`prompts/creator-playbook.ts`) in every post prompt until Milestone 3 creator research exists | Best practices of top CS writers, written as our own guidance, no copied text |
| 2026-11-12 | Daily posts via **Vercel Cron** once a day (01:00 UTC = 06:30 IST); job polling stays on GitHub Actions | Hobby allows one daily cron, which is all the post run needs |
| 2026-11-12 | Three posts are written in one AI call, reviewed and ranked in one call | Keeps a daily run to 3–5 calls, inside Groq's free per-minute limits; the AI layer waits and retries on rate limits |
| 2026-11-12 | Best-time defaults: IN 9:00/13:00 IST, UK 8:30/12:30 London, US 8:30/12:00 New York; learned hours need 3+ posts | Starting guesses, replaced by his own results |
| 2026-11-12 | Everything on free plans: Vercel Hobby, Neon Free, Groq free tier, GitHub Actions | Owner's requirement: no spending |
| 2026-11-12 | Database and logins on **Neon** (project `csm-ultron`, Singapore) with Neon Auth (Managed Better Auth) instead of Supabase | Supabase free slots were used by other projects; Neon free plan includes Postgres, auth and file storage |
| 2026-11-12 | AI layer is provider-agnostic (`lib/ai.ts`); default **Groq, Llama 3.3 70B** | Free, no training on prompts. Switch to Claude later with `AI_PROVIDER=anthropic` if post quality needs it |
| 2026-11-12 | Speech-to-text uses the browser's built-in recognition | Free, no key. Typed chat works everywhere as a fallback |
| 2026-11-12 | LinkedIn export ZIP is parsed in the browser; only post text and work history go to the server | Exports can be large (Vercel limits request size) and contain personal data the app doesn't need |
| 2026-11-12 | Open sign-up capped at `MAX_USERS` (default 5); optional `ALLOWED_EMAILS` list | Owner and friend each sign in separately; the cap protects the free AI quota |
| 2026-11-12 | Hosting on **Vercel** (Hobby) rather than Cloudflare | Native Next.js; heavy tasks (ZIP parsing, PDF export) exceed Cloudflare's free CPU limit. Hobby is non-commercial: upgrade or move if this becomes a paid product |
| 2026-11-12 | 3-hourly job polling and daily post runs via **GitHub Actions** cron calling `/api/cron/*` | Vercel Hobby only allows daily crons |
| 2026-11-12 | Next.js 16: `proxy.ts` (not `middleware.ts`), system fonts (no Google Fonts fetch) | Matches Next 16; builds offline |
