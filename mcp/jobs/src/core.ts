import { fetchBoard } from "./adapters.js";
import { pool } from "./http.js";
import { loadSources, selectSources, updateLock } from "./sources.js";
import { loadState, mergeJobs, pruneClosed, saveState, type Diff } from "./store.js";
import { matchesTargetRegions } from "./filter.js";
import { ATS_LIST, type Ats, type Board, type FetchResult, type Job, type Region, type Source } from "./types.js";

const CONCURRENCY = Number(process.env.CSM_ULTRON_CONCURRENCY ?? 8);
export const DEFAULT_REGIONS: Region[] = ["IN", "UK", "US", "REMOTE"];

export interface JobFilter {
  csOnly?: boolean;
  regions?: Region[];
  minScore?: number;
  query?: string;
  postedWithinDays?: number;
}

export function applyFilter(jobs: Job[], f: JobFilter): Job[] {
  const q = f.query?.toLowerCase();
  const cutoff = f.postedWithinDays ? Date.now() - f.postedWithinDays * 86400_000 : undefined;
  return jobs
    .filter((j) => (f.csOnly === false ? true : j.isCustomerSuccess))
    .filter((j) => j.csScore >= (f.minScore ?? 0))
    .filter((j) => !f.regions?.length || matchesTargetRegions(j.regions, f.regions))
    .filter((j) => !q || `${j.title} ${j.company} ${j.location} ${j.department ?? ""}`.toLowerCase().includes(q))
    .filter((j) => !cutoff || !j.postedAt || Date.parse(j.postedAt) >= cutoff)
    .sort((a, b) => b.csScore - a.csScore || (b.postedAt ?? "").localeCompare(a.postedAt ?? ""));
}

async function fetchSource(s: Source): Promise<FetchResult> {
  try {
    const jobs = await fetchBoard(s.ats, s.board, s.company);
    return { company: s.company, ats: s.ats, board: s.board, ok: true, jobs };
  } catch (e: any) {
    return { company: s.company, ats: s.ats, board: s.board, ok: false, jobs: [], error: e?.message ?? String(e) };
  }
}

export async function fetchJobs(companies: string[] | undefined, filter: JobFilter) {
  const sources = selectSources(loadSources(), companies);
  const results = await pool(sources, CONCURRENCY, fetchSource);
  const all = results.flatMap((r) => r.jobs);
  return {
    jobs: applyFilter(all, filter),
    boardsOk: results.filter((r) => r.ok).length,
    boardsFailed: results.filter((r) => !r.ok).map((r) => ({ company: r.company, ats: r.ats, board: r.board, error: r.error })),
    totalOpenJobs: all.length,
  };
}

/** Slug guesses for a deep search when the listed candidates all fail. */
function guessBoards(s: Source): Board[] {
  const root = s.domain.split(".")[0];
  const name = s.company.toLowerCase().replace(/\(.*\)/, "").trim();
  const slugs = [...new Set([root, name.replace(/[^a-z0-9]/g, ""), name.replace(/[^a-z0-9]+/g, "-")])].filter(Boolean);
  return ATS_LIST.flatMap((ats) => slugs.map((board) => ({ ats, board })));
}

export interface VerifyResult {
  company: string;
  status: "confirmed" | "confirmed_no_open_jobs" | "not_found" | "unreachable";
  ats?: Ats;
  board?: string;
  openJobs?: number;
  csJobs?: number;
  changedFrom?: string;
  tried: string[];
  error?: string;
}

/**
 * Find the working job board for each company. A board with open jobs wins;
 * a board that answers with zero jobs is kept only if nothing better is found.
 */
export async function verifySources(companies?: string[], deep = false): Promise<VerifyResult[]> {
  const sources = selectSources(loadSources(), companies);
  const now = new Date().toISOString();
  const results = await pool(sources, CONCURRENCY, async (s): Promise<VerifyResult> => {
    const listed = s.candidates;
    const queue: Board[] = deep ? [...listed, ...guessBoards(s).filter((g) => !listed.some((c) => c.ats === g.ats && c.board === g.board))] : listed;
    const tried: string[] = [];
    let empty: { b: Board } | undefined;
    let lastError: string | undefined;
    let gotHttpAnswer = false;
    for (const b of queue) {
      tried.push(`${b.ats}:${b.board}`);
      try {
        const jobs = await fetchBoard(b.ats, b.board, s.company);
        if (jobs.length > 0) {
          return {
            company: s.company,
            status: "confirmed",
            ats: b.ats,
            board: b.board,
            openJobs: jobs.length,
            csJobs: jobs.filter((j) => j.isCustomerSuccess).length,
            changedFrom: s.ats !== b.ats || s.board !== b.board ? `${s.ats}:${s.board}` : undefined,
            tried,
          };
        }
        empty ??= { b };
      } catch (e: any) {
        if (typeof e?.status === "number") gotHttpAnswer = true;
        lastError = e?.message ?? String(e);
      }
    }
    if (empty) return { company: s.company, status: "confirmed_no_open_jobs", ats: empty.b.ats, board: empty.b.board, openJobs: 0, csJobs: 0, tried };
    // No board answered at all: a network problem, not a wrong board.
    if (!gotHttpAnswer) return { company: s.company, status: "unreachable", tried, error: lastError };
    return { company: s.company, status: "not_found", tried, error: lastError };
  });

  const lock: Record<string, any> = {};
  for (const r of results) {
    const s = sources.find((x) => x.company === r.company)!;
    lock[r.company] =
      r.status === "unreachable"
        ? null
        : r.status === "not_found"
        ? { ats: s.ats, board: s.board, verified: false, lastCheckedAt: now, lastError: r.error ?? "no board found" }
        : { ats: r.ats, board: r.board, verified: true, lastCheckedAt: now, openJobs: r.openJobs };
  }
  // Unreachable companies keep whatever was saved before.
  updateLock(Object.fromEntries(Object.entries(lock).filter(([, v]) => v !== null)));
  return results;
}

export interface PollSummary {
  polledAt: string;
  boardsOk: number;
  boardsFailed: { company: string; error?: string }[];
  csJobsTracked: number;
  added: Job[];
  changed: Job[];
  reopened: Job[];
  closed: Job[];
}

/**
 * Fetch every board, keep Customer Success roles, and diff them against the saved state.
 * Designed to run every 3 hours from cron. Returned lists are limited to the target regions.
 */
export async function poll(regions: Region[] = DEFAULT_REGIONS): Promise<PollSummary> {
  const sources = loadSources();
  const results = await pool(sources, CONCURRENCY, fetchSource);
  const okBoards = new Set(results.filter((r) => r.ok).map((r) => `${r.ats}:${r.board}`));
  const csJobs = results.flatMap((r) => r.jobs).filter((j) => j.isCustomerSuccess);

  const state = loadState();
  const diff: Diff = mergeJobs(state, csJobs, okBoards);
  pruneClosed(state);
  saveState(state);

  const inRegion = (js: Job[]) => applyFilter(js, { regions: regions });
  return {
    polledAt: state.lastPollAt!,
    boardsOk: okBoards.size,
    boardsFailed: results.filter((r) => !r.ok).map((r) => ({ company: r.company, error: r.error })),
    csJobsTracked: Object.values(state.jobs).filter((s) => !s.closedAt).length,
    added: inRegion(diff.added),
    changed: inRegion(diff.changed),
    reopened: inRegion(diff.reopened),
    closed: diff.closed,
  };
}

/** Open CS jobs from the last poll, without hitting the network. */
export function trackedJobs(filter: JobFilter & { newSinceHours?: number }) {
  const state = loadState();
  const since = filter.newSinceHours ? Date.now() - filter.newSinceHours * 3600_000 : undefined;
  const open = Object.values(state.jobs).filter((s) => !s.closedAt && (!since || Date.parse(s.firstSeenAt) >= since));
  const byId = new Map(open.map((s) => [s.job.id, s]));
  const jobs = applyFilter(
    open.map((s) => s.job),
    filter,
  );
  return {
    lastPollAt: state.lastPollAt,
    jobs: jobs.map((j) => ({ ...j, firstSeenAt: byId.get(j.id)!.firstSeenAt })),
  };
}

export function getTrackedJob(id: string) {
  return loadState().jobs[id];
}
