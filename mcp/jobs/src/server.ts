#!/usr/bin/env node
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { z } from "zod";
import { fetchJobs, getTrackedJob, poll, trackedJobs, verifySources, DEFAULT_REGIONS } from "./core.js";
import { loadSources } from "./sources.js";
import type { Job } from "./types.js";

const RegionEnum = z.enum(["IN", "UK", "US", "EU", "REMOTE", "OTHER"]);

/** Compact job for list results; full description comes from get_job. */
const brief = (j: Job & { firstSeenAt?: string }) => ({
  id: j.id,
  company: j.company,
  title: j.title,
  location: j.location,
  regions: j.regions,
  remote: j.remote,
  seniority: j.seniority,
  csScore: j.csScore,
  postedAt: j.postedAt,
  firstSeenAt: j.firstSeenAt,
  salary: j.salary,
  url: j.url,
});

const json = (data: unknown) => ({ content: [{ type: "text" as const, text: JSON.stringify(data, null, 2) }] });

const server = new McpServer({ name: "csm-ultron-jobs", version: "1.0.0" });

server.registerTool(
  "list_companies",
  {
    title: "List job source companies",
    description: "List the 100 target companies whose careers boards CSM Ultron watches, with their job board (ATS) and whether it has been verified.",
    inputSchema: {
      category: z.enum(["ai_startup", "startup", "tech"]).optional().describe("Filter by company type"),
      hq: z.string().optional().describe("Filter by HQ region code, e.g. IN, UK, US, EU"),
      verified: z.boolean().optional().describe("Only verified (true) or unverified (false) boards"),
    },
  },
  async ({ category, hq, verified }) => {
    const rows = loadSources()
      .filter((s) => !category || s.category === category)
      .filter((s) => !hq || s.hq.toUpperCase().split("/").includes(hq.toUpperCase()))
      .filter((s) => verified === undefined || s.verified === verified)
      .map((s) => ({ company: s.company, domain: s.domain, category: s.category, hq: s.hq, ats: s.ats, board: s.board, verified: s.verified, openJobs: s.openJobs, lastError: s.lastError }));
    return json({ count: rows.length, companies: rows });
  },
);

server.registerTool(
  "verify_sources",
  {
    title: "Verify job boards",
    description:
      "Check each company's careers board and save the one that works. Run once after install and weekly after that. With deep=true it also guesses boards on every supported ATS for companies whose listed boards fail.",
    inputSchema: {
      companies: z.array(z.string()).optional().describe("Company names or domains; omit for all 100"),
      deep: z.boolean().optional().default(false),
    },
  },
  async ({ companies, deep }) => {
    const results = await verifySources(companies, deep);
    const count = (s: string) => results.filter((r) => r.status === s).length;
    return json({
      confirmed: count("confirmed"),
      confirmedNoOpenJobs: count("confirmed_no_open_jobs"),
      notFound: count("not_found"),
      unreachable: count("unreachable"),
      corrected: results.filter((r) => r.changedFrom).map((r) => ({ company: r.company, from: r.changedFrom, to: `${r.ats}:${r.board}` })),
      results,
    });
  },
);

server.registerTool(
  "search_jobs",
  {
    title: "Search live jobs",
    description:
      "Fetch open roles live from the companies' careers boards. Defaults to Customer Success roles in India, UK, US or remote, best matches first.",
    inputSchema: {
      companies: z.array(z.string()).optional().describe("Limit to these companies; omit for all"),
      query: z.string().optional().describe("Text to match in title, company, location or department"),
      regions: z.array(RegionEnum).optional().describe("Default: IN, UK, US, REMOTE"),
      min_score: z.number().min(0).max(100).optional().describe("Minimum CS fit score (0-100). 60+ = clear CS role, 75+ = senior CS role"),
      posted_within_days: z.number().optional(),
      cs_only: z.boolean().optional().default(true).describe("Set false to return every open role"),
      limit: z.number().min(1).max(500).optional().default(50),
    },
  },
  async ({ companies, query, regions, min_score, posted_within_days, cs_only, limit }) => {
    const r = await fetchJobs(companies, { query, regions: regions ?? DEFAULT_REGIONS, minScore: min_score, postedWithinDays: posted_within_days, csOnly: cs_only });
    return json({ matches: r.jobs.length, totalOpenJobs: r.totalOpenJobs, boardsOk: r.boardsOk, boardsFailed: r.boardsFailed, jobs: r.jobs.slice(0, limit).map(brief) });
  },
);

server.registerTool(
  "poll_jobs",
  {
    title: "Poll all boards for new CS jobs",
    description:
      "Fetch every board, save Customer Success roles, and report what is new, changed, reopened or closed since the last poll. The app runs this every 3 hours.",
    inputSchema: { regions: z.array(RegionEnum).optional().describe("Regions for the new/changed lists. Default: IN, UK, US, REMOTE") },
  },
  async ({ regions }) => {
    const s = await poll(regions ?? DEFAULT_REGIONS);
    return json({ ...s, added: s.added.map(brief), changed: s.changed.map(brief), reopened: s.reopened.map(brief), closed: s.closed.map((j) => ({ id: j.id, company: j.company, title: j.title })) });
  },
);

server.registerTool(
  "get_tracked_jobs",
  {
    title: "Get saved CS jobs",
    description: "Read open Customer Success roles saved by the last poll, without calling the job boards. Use new_since_hours for a 'new since last check' list.",
    inputSchema: {
      query: z.string().optional(),
      regions: z.array(RegionEnum).optional(),
      min_score: z.number().min(0).max(100).optional(),
      new_since_hours: z.number().optional().describe("Only roles first seen in the last N hours"),
      limit: z.number().min(1).max(500).optional().default(50),
    },
  },
  async ({ query, regions, min_score, new_since_hours, limit }) => {
    const r = trackedJobs({ query, regions: regions ?? DEFAULT_REGIONS, minScore: min_score, newSinceHours: new_since_hours });
    return json({ lastPollAt: r.lastPollAt ?? null, matches: r.jobs.length, jobs: r.jobs.slice(0, limit).map(brief) });
  },
);

server.registerTool(
  "get_job",
  {
    title: "Get one job with full description",
    description: "Return a saved job by id, including its full description, for fit scoring or CV tailoring.",
    inputSchema: { id: z.string().describe("Job id from another tool, e.g. greenhouse:stripe:12345") },
  },
  async ({ id }) => {
    const s = getTrackedJob(id);
    if (!s) return { ...json({ error: `No saved job with id ${id}. Run poll_jobs first.` }), isError: true };
    return json({ ...s.job, firstSeenAt: s.firstSeenAt, lastSeenAt: s.lastSeenAt, closedAt: s.closedAt });
  },
);

await server.connect(new StdioServerTransport());
