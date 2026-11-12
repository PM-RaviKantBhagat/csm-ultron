# CSM Ultron

Helps an experienced Customer Success Manager get hired: daily LinkedIn posts in his voice, a voice interview that builds his profile, a LinkedIn audit, job alerts from 100 companies, and a CV builder. Full spec: [PRD.md](PRD.md).

## Status

| Milestone | What | State |
| --- | --- | --- |
| M1 | Login, profile and story bank, voice interview, LinkedIn audit | Built |
| M2 | Daily posts (3 options, best pick, best time to post), history with results, learning loop | Built |
| M3 | Creator research, patterns report, news | Planned |
| Extra | Open to work (weekly career post + toggleable P.S. line), Recruiter conversations (drafts, replies, log linked to posts), CV import, Apply (fit verdict, tailored CV, cover letter, Word/PDF) | Built |
| M4 | Jobs board (polled every 3 hours) | Jobs server built in `mcp/jobs`; app screen planned |

## Stack (all free)

Next.js 16 on Vercel Hobby · Neon Postgres + Neon Auth · Groq (gpt-oss-120b, picked automatically from available models) through a swappable AI layer · browser speech-to-text · Vercel Cron for the daily posts (06:30 IST) · GitHub Actions for 3-hourly job polling (M4).

## Run locally

```bash
npm install
cp .env.example .env.local   # fill in the values
npm run dev                  # http://localhost:3000
npm test                     # app tests
npm run test:jobs            # jobs MCP server tests
```

## Database

Migrations live in `db/migrations` and are already applied to the Neon project `csm-ultron`. To apply them to a new database, run each file in order in the Neon SQL editor.

## Deploy

Vercel builds every push to `main`. Environment variables are listed in `.env.example`; set them in Vercel → Project → Settings → Environment Variables.

## Switching AI provider

Set `AI_PROVIDER` (`groq`, `openrouter`, `xai`, `anthropic`) and that provider's key in Vercel, then redeploy. Optional `AI_MODEL` overrides the default model.

## How the daily posts work

1. **06:30 IST** (Vercel Cron; Hobby runs it within that hour) `/api/cron/daily-run` writes posts for every user who has none today. "Write today's posts now" on the Today screen does the same on demand.
2. Learning weights are refreshed from his picks, edits and post results (`lib/learning.ts`).
3. Three pillars are chosen to keep the mix near the targets (`lib/pillars.ts`).
4. The AI plans three topics from his real stories, then writes all three posts in one call (`prompts/posts.ts`).
5. Code checks (`lib/quality.ts`): reading ease 60+, sentences under 15 words, banned words, length, hashtags, emoji. Failures are rewritten (up to 2 rounds).
6. An AI reviewer checks facts, originality, senior tone and bait, and picks the best post.
7. Best time to post (`lib/posting-time.ts`): default weekday slots for his main audience (India 9:00 / 13:00 IST, UK 8:30 / 12:30 London, US 8:30 / 12:00 New York, all shown in IST), moving to his own best hours after 3+ posts at an hour. Weekends are flagged.

## Learning loop (what makes posts better over time)

| Signal | Where it comes from | What it changes |
| --- | --- | --- |
| Recruiter conversation started by a post | Recruiters page, "Did one of your posts start this?" | Strongest signal: that post's pillar, format, hook and hour get more weight; the post becomes an example for new drafts |
| Post numbers | History page | Career-weighted score (recruiter messages ≫ profile visits ≫ comments ≫ likes) updates the weights |
| Which option he publishes or skips | Today page | Small nudge to pillar and format weights |
| His edits before publishing | "I posted this" | AI turns the edits into style rules added to every writing prompt |
| His published text | "I posted this" | Becomes a voice sample |
| Best time | Post hour + results | After 3+ posts at an hour, the suggested time moves there |
