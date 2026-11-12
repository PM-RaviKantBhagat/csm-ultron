# CSM Ultron Jobs — MCP server

Finds Customer Success roles at 100 target companies by reading their public careers boards (Greenhouse, Lever, Ashby, Workable, SmartRecruiters, Recruitee). No scraping and no logins: these are the same public JSON feeds the companies' own careers pages use.

- Company list: `data/companies.json` (readable version: `COMPANIES.md`)
- Roles kept: Customer Success Manager up to VP, plus related post-sale roles (TAM, renewals, onboarding, implementation). Each gets a 0–100 fit score; senior roles score higher.
- Regions: India, UK, US and remote-anywhere by default.

## Setup

```bash
cd mcp/jobs
npm install
npm run build
npm run verify          # confirms each company's board; saves data/sources.lock.json
npm run verify -- --deep   # also guesses boards for companies that were not found
```

Run `verify` once after install, then weekly. Companies change job boards; `verify` fixes the list automatically and reports what it changed.

## Tools

| Tool | What it does |
| --- | --- |
| `list_companies` | The 100 companies, their board and whether it is verified |
| `verify_sources` | Confirms or corrects each company's board |
| `search_jobs` | Live search across all boards (CS roles, target regions, best first) |
| `poll_jobs` | Fetches everything, saves CS roles, returns new / changed / reopened / closed since last poll |
| `get_tracked_jobs` | Saved CS roles from the last poll, no network; `new_since_hours` for "new since last check" |
| `get_job` | One saved job with full description (for fit scoring and CV tailoring) |

## Use it from Claude Code or Claude Desktop

```json
{
  "mcpServers": {
    "csm-ultron-jobs": {
      "command": "node",
      "args": ["/absolute/path/to/csm-ultron/mcp/jobs/dist/server.js"],
      "env": { "CSM_ULTRON_DATA_DIR": "/absolute/path/to/csm-ultron/mcp/jobs/data" }
    }
  }
}
```

Claude Code shortcut: `claude mcp add csm-ultron-jobs -- node /absolute/path/to/mcp/jobs/dist/server.js`

## Poll every 3 hours

The app should call the poll on a schedule (PRD 5.2). Any of these work:

- **Cron on a server or your machine:** `0 */3 * * * cd /path/to/csm-ultron/mcp/jobs && npm run poll >> poll.log 2>&1`
- **In the CSM Ultron app:** import `poll` from `src/core.ts` inside `/api/cron/poll-jobs`, triggered every 3 hours by GitHub Actions (Vercel Hobby only allows daily crons). Then upsert the returned jobs into the `jobs` table.

## Settings (environment variables)

| Variable | Default | Purpose |
| --- | --- | --- |
| `CSM_ULTRON_DATA_DIR` | `./data` | Where `sources.lock.json` and `jobs-state.json` are written |
| `CSM_ULTRON_COMPANIES` | `./data/companies.json` | Use a different company list |
| `CSM_ULTRON_CONCURRENCY` | `8` | Boards fetched in parallel |

## Adding a company

Add an entry to `data/companies.json` with one or more `candidates` (`{"ats": "greenhouse", "board": "slug"}`), then run `npm run verify -- "Company Name"`. The board slug is the last part of the company's careers URL, for example `job-boards.greenhouse.io/stripe` → `stripe`, `jobs.lever.co/palantir` → `palantir`, `jobs.ashbyhq.com/openai` → `openai`.

Companies on Workday or their own careers portals (for example Salesforce, Microsoft, Zoho) have no public feed this server can read; add those roles manually in the app.

## Tests

`npm test` — parsers for every board type, the CS classifier, region matching, verify, polling diffs (added/changed/closed/reopened, and a failed board never closes its jobs), and an end-to-end MCP call over stdio.
