# Kickoff prompt for Claude Code

Unzip the csm-ultron folder (it holds PRD.md and the ready-made jobs MCP server in mcp/jobs), open Claude Code in it, and paste this.

---

Read PRD.md in this repo end to end. It is the full spec for the app we are building.

Then:

1. Summarise the plan back to me in 10 bullets or fewer, and list any open questions from section 7.2 that block Milestone 1. For anything that doesn't block M1, pick a sensible default and record it in DECISIONS.md.
2. Set up the project: Next.js (App Router, TypeScript), Tailwind, shadcn/ui, Neon serverless driver, Zod, and a `/prompts` folder. Add `.env.example` with every key the PRD mentions. I will add the real API keys myself later, so every integration must run in a "not configured" state without crashing.
3. Build Milestone 1 only (PRD section 7): Neon schema for all tables in 6.2, Neon Auth email login, profile and story bank screens, the voice onboarding interview (4.1a, with a typed-chat fallback), and the LinkedIn data-export upload and audit (4.1b).
4. Stop after M1, show me how to run it locally, and wait for my go-ahead before starting M2.

The jobs MCP server in `mcp/jobs` is already built and tested (see its README). Don't rebuild it; in M4, call its `poll` function from `/api/cron/poll-jobs` every 3 hours and store the results in the `jobs` table.

Rules that always apply: no LinkedIn scraping, no auto-posting or auto-messaging, simple plain-English writing rules from 4.7 go into the prompts word for word, and all secrets stay in environment variables.
