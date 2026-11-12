import { readFileSync, writeFileSync, existsSync, mkdirSync, renameSync } from "node:fs";
import { join } from "node:path";
import { createHash } from "node:crypto";
import { DATA_DIR } from "./sources.js";
import type { Job } from "./types.js";

export interface StoredJob {
  job: Job;
  hash: string;
  firstSeenAt: string;
  lastSeenAt: string;
  closedAt?: string;
}

export interface JobState {
  lastPollAt?: string;
  jobs: Record<string, StoredJob>;
}

const statePath = () => join(DATA_DIR, "jobs-state.json");

export function loadState(): JobState {
  return existsSync(statePath()) ? JSON.parse(readFileSync(statePath(), "utf8")) : { jobs: {} };
}

export function saveState(state: JobState) {
  mkdirSync(DATA_DIR, { recursive: true });
  const tmp = statePath() + ".tmp";
  writeFileSync(tmp, JSON.stringify(state));
  renameSync(tmp, statePath());
}

/** Hash of the fields whose change matters to the job seeker. */
export const jobHash = (j: Job) =>
  createHash("sha1").update([j.title, j.location, j.salary ?? "", j.url, (j.description ?? "").slice(0, 2000)].join("|")).digest("hex");

export interface Diff {
  added: Job[];
  changed: Job[];
  closed: Job[];
  reopened: Job[];
}

/**
 * Merge a fresh fetch into the state.
 * Only boards in `fetchedBoards` (fetched without error) can close jobs, so a failed board never wipes its jobs.
 */
export function mergeJobs(state: JobState, fresh: Job[], fetchedBoards: Set<string>, now = new Date().toISOString()): Diff {
  const diff: Diff = { added: [], changed: [], closed: [], reopened: [] };
  const seen = new Set<string>();
  for (const job of fresh) {
    seen.add(job.id);
    const h = jobHash(job);
    const prev = state.jobs[job.id];
    if (!prev) {
      state.jobs[job.id] = { job, hash: h, firstSeenAt: now, lastSeenAt: now };
      diff.added.push(job);
    } else {
      if (prev.closedAt) {
        delete prev.closedAt;
        diff.reopened.push(job);
      } else if (prev.hash !== h) diff.changed.push(job);
      prev.job = job;
      prev.hash = h;
      prev.lastSeenAt = now;
    }
  }
  for (const [id, s] of Object.entries(state.jobs)) {
    const boardKey = `${s.job.ats}:${s.job.board}`;
    if (!s.closedAt && !seen.has(id) && fetchedBoards.has(boardKey)) {
      s.closedAt = now;
      diff.closed.push(s.job);
    }
  }
  state.lastPollAt = now;
  return diff;
}

/** Drop jobs closed more than `days` ago so the state file stays small. */
export function pruneClosed(state: JobState, days = 30, now = Date.now()) {
  for (const [id, s] of Object.entries(state.jobs)) {
    if (s.closedAt && now - Date.parse(s.closedAt) > days * 86400_000) delete state.jobs[id];
  }
}
