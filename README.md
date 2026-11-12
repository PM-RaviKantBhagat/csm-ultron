# CSM Ultron

An AI-powered career growth workspace for experienced Customer Success professionals. The product is organised into exactly three sections:

1. **Content Studio** – AI-powered LinkedIn content creation and coaching.
2. **CV Builder** – One Master CV and unlimited job-specific CVs.
3. **Network Assistant** – Discover relevant Customer Success professionals and build connections.

The shared profile and AI services personalise all three sections. The first target user is a senior Customer Success professional with approximately 10 years of experience, targeting opportunities in India, the UK and the US.

## Product structure

| Section | Existing capabilities | Planned capabilities |
| --- | --- | --- |
| Content Studio | Daily LinkedIn post generation (three options and a recommended pick), post history, LinkedIn profile/content audit, voice interview and career story bank | Creator research, current CSM topic research, content pattern insights and improved performance learning |
| CV Builder | Master profile/CV import, job-specific CV tailoring, fit assessment, cover letter and document export | Multiple saved CV versions, version history and stronger role-specific tailoring |
| Network Assistant | Recruiter conversation drafts, reply assistance and outreach tracking | CSM professional discovery, network recommendations, CSM job discovery, hiring-manager research and verified business email discovery |

The exact section names above must be used in the application navigation, dashboard and product documentation. Do not introduce additional top-level product sections. Related features belong inside one of these three sections.

## Current implementation status

| Capability | State |
| --- | --- |
| Login, profile and story bank | Built |
| Voice interview | Built |
| LinkedIn audit/import | Built |
| Daily posts (3 options, best pick, suggested posting time) | Built |
| Post history and learning loop | Built |
| Recruiter conversations and outreach drafts | Built |
| CV import and job-specific tailoring | Built |
| Creator research and patterns report | Planned |
| CSM professional discovery | Planned |
| Job and hiring intelligence | Partially built in jobs service; app experience to verify |
| Hiring contact and business email discovery | Planned |

## Stack

Next.js 16 on Vercel · Neon Postgres + Neon Auth · Groq through a swappable AI layer · browser speech-to-text · Vercel Cron for daily post generation · GitHub Actions for job polling.

## Run locally

```bash
npm install
cp .env.example .env.local
npm run dev
npm test
npm run test:jobs
```

## Database

Migrations live in `db/migrations`. Apply them in order to a new Neon database using the Neon SQL editor.

## Deploy

Vercel builds on pushes to the configured production branch. Configure the environment variables from `.env.example` in Vercel before deploying.

## Product principles

- The Content Studio is the primary daily-use experience.
- Writing must use simple, conversational English with minimal jargon.
- Content must be original and grounded in the candidate's actual experience.
- Career outcomes (recruiter conversations and interviews) matter more than vanity engagement.
- Network and hiring recommendations must be relevant to Customer Success roles.
- Show source and freshness information for researched data.
- Never fabricate jobs, contacts, email addresses, engagement metrics or candidate achievements.
- Do not automate LinkedIn actions or send emails without explicit user action.
