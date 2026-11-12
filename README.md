# CSM Ultron

Helps an experienced Customer Success Manager get hired: daily LinkedIn posts in his voice, a voice interview that builds his profile, a LinkedIn audit, job alerts from 100 companies, and a CV builder. Full spec: [PRD.md](PRD.md).

## Status

| Milestone | What | State |
| --- | --- | --- |
| M1 | Login, profile and story bank, voice interview, LinkedIn audit | Built |
| M2 | Daily posts (3 options, best pick, best time to post), learning loop | Next |
| M3 | Creator research, patterns report, news | Planned |
| M4 | Jobs board (polled every 3 hours), contacts, CV builder | Jobs server built in `mcp/jobs`; app screens planned |

## Stack (all free)

Next.js 16 on Vercel Hobby · Neon Postgres + Neon Auth · Groq (Llama 3.3 70B) through a swappable AI layer · browser speech-to-text · GitHub Actions for schedules.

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
