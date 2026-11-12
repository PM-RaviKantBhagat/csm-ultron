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


## LinkedIn account connection and CSM networking

The Network Assistant includes a daily 25-profile networking tracker. Users can open a targeted LinkedIn people search, review profiles on LinkedIn, save relevant public profile URLs, add a relevance note, and track To connect / Request sent / Connected / Talking. Profiles are user-saved; Ultron does not scrape LinkedIn pages or send connection requests automatically.

To enable **Connect LinkedIn**:
1. Create an app in the [LinkedIn Developer Portal](https://www.linkedin.com/developers/).
2. Add the **Sign In with LinkedIn using OpenID Connect** product.
3. Add this exact authorized redirect URL: `https://csm-ultron.vercel.app/api/integrations/linkedin/callback`.
4. Add `LINKEDIN_CLIENT_ID`, `LINKEDIN_CLIENT_SECRET`, and `LINKEDIN_REDIRECT_URI` to Vercel Production environment variables, then redeploy.

This OAuth connection reads only the signed-in member's basic OIDC identity. LinkedIn does not make general member search available to ordinary apps. The Connections API is restricted to approved developers and only returns the consenting member's own first-degree connections; it does not provide general people discovery. Any future automated profile sourcing must use a separately approved LinkedIn API program or a compliant people-data provider.


## Privacy, terms and intellectual property

Public legal pages are available at `/privacy`, `/terms` and `/copyright`. The project currently carries the notice `© 2026 Ravi Kant Bhagat. All rights reserved.` for original CSM Ultron materials, subject to third-party licenses, user content rights, contributor rights and applicable law. This notice is not a substitute for legal review, written IP assignments, trademark registration or evidence of authorship. A dedicated privacy/legal contact address and self-service deletion workflow remain to be configured before broad public launch. Review the actual provider terms and data flows before representing the service as fully compliant.
