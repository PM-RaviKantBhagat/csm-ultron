#!/usr/bin/env node
/**
 * Command line entry for cron jobs and quick checks.
 *   npm run poll            -> fetch all boards, print new/changed CS roles (run every 3 hours)
 *   npm run verify          -> confirm each company's job board
 *   npm run verify -- --deep
 *   npm run search -- "head of customer success"
 */
import { poll, verifySources, fetchJobs, DEFAULT_REGIONS } from "./core.js";

const [cmd, ...rest] = process.argv.slice(2);

async function main() {
  switch (cmd) {
    case "poll": {
      const s = await poll();
      console.log(`Polled at ${s.polledAt}: ${s.boardsOk} boards OK, ${s.boardsFailed.length} failed, ${s.csJobsTracked} open CS roles tracked.`);
      console.log(`New: ${s.added.length}  Changed: ${s.changed.length}  Reopened: ${s.reopened.length}  Closed: ${s.closed.length}`);
      for (const j of s.added) console.log(`  + [${j.csScore}] ${j.company} — ${j.title} (${j.location}) ${j.url}`);
      for (const f of s.boardsFailed) console.log(`  ! ${f.company}: ${f.error}`);
      break;
    }
    case "verify": {
      const deep = rest.includes("--deep");
      const names = rest.filter((a) => !a.startsWith("--"));
      const results = await verifySources(names.length ? names : undefined, deep);
      for (const r of results) {
        const where = r.ats ? `${r.ats}:${r.board}` : "-";
        const extra = r.changedFrom ? ` (was ${r.changedFrom})` : "";
        console.log(`${r.status.padEnd(22)} ${r.company.padEnd(22)} ${where}${extra}  open=${r.openJobs ?? 0} cs=${r.csJobs ?? 0}`);
      }
      const nf = results.filter((r) => r.status === "not_found").length;
      const un = results.filter((r) => r.status === "unreachable").length;
      console.log(`\n${results.length - nf - un}/${results.length} boards found. ${nf ? "Run with --deep to search for the rest. " : ""}${un ? `${un} could not be reached: check your internet connection or firewall.` : ""}`);
      break;
    }
    case "search": {
      const r = await fetchJobs(undefined, { query: rest.join(" ") || undefined, regions: DEFAULT_REGIONS });
      for (const j of r.jobs.slice(0, 50)) console.log(`[${j.csScore}] ${j.company} — ${j.title} (${j.location}) ${j.url}`);
      console.log(`\n${r.jobs.length} matches from ${r.boardsOk} boards (${r.boardsFailed.length} failed).`);
      break;
    }
    default:
      console.log("Usage: cli <poll|verify [--deep] [company...]|search [text]>");
      process.exitCode = 1;
  }
}

main().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
