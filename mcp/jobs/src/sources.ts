import { readFileSync, writeFileSync, existsSync, mkdirSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import type { Ats, Board, Company, Source } from "./types.js";

const here = dirname(fileURLToPath(import.meta.url));
/** Company list ships with the package; state files go in CSM_ULTRON_DATA_DIR (default: ./data). */
export const PACKAGE_DATA_DIR = resolve(here, "..", "data");
export const DATA_DIR = resolve(process.env.CSM_ULTRON_DATA_DIR ?? PACKAGE_DATA_DIR);

const companiesPath = () => process.env.CSM_ULTRON_COMPANIES ?? join(PACKAGE_DATA_DIR, "companies.json");
const lockPath = () => join(DATA_DIR, "sources.lock.json");

interface LockEntry {
  ats: Ats;
  board: string;
  verified: boolean;
  lastCheckedAt: string;
  lastError?: string;
  openJobs?: number;
}

export function loadCompanies(): Company[] {
  return JSON.parse(readFileSync(companiesPath(), "utf8")).companies as Company[];
}

function loadLock(): Record<string, LockEntry> {
  return existsSync(lockPath()) ? JSON.parse(readFileSync(lockPath(), "utf8")) : {};
}

export function saveLock(lock: Record<string, LockEntry>) {
  mkdirSync(DATA_DIR, { recursive: true });
  writeFileSync(lockPath(), JSON.stringify(lock, null, 2));
}

/** Companies merged with verify results. Unverified companies use their first candidate. */
export function loadSources(): Source[] {
  const lock = loadLock();
  return loadCompanies().map((c) => {
    const l = lock[c.company];
    const first: Board = c.candidates[0];
    return l ? { ...c, ...l } : { ...c, ats: first.ats, board: first.board, verified: false };
  });
}

export function updateLock(entries: Record<string, LockEntry>) {
  saveLock({ ...loadLock(), ...entries });
}

/** Case-insensitive match on company name or domain. */
export function selectSources(all: Source[], names?: string[]): Source[] {
  if (!names?.length) return all;
  const wanted = names.map((n) => n.toLowerCase());
  return all.filter((s) => wanted.some((w) => s.company.toLowerCase().includes(w) || s.domain.toLowerCase() === w));
}
