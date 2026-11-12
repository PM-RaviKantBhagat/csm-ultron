import { test, before } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, writeFileSync, readFileSync, existsSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

// Point the server at a temp data dir and a 3-company list before importing it.
const dir = mkdtempSync(join(tmpdir(), "ultron-"));
writeFileSync(
  join(dir, "companies.json"),
  JSON.stringify({
    companies: [
      { company: "Acme", domain: "acme.com", category: "startup", hq: "US", candidates: [{ ats: "greenhouse", board: "acme" }] },
      { company: "Beta", domain: "beta.io", category: "ai_startup", hq: "IN", candidates: [{ ats: "lever", board: "wrongslug" }, { ats: "ashby", board: "beta" }] },
      { company: "Gone", domain: "gone.dev", category: "tech", hq: "UK", candidates: [{ ats: "greenhouse", board: "gone" }] },
    ],
  }),
);
process.env.CSM_ULTRON_DATA_DIR = dir;
process.env.CSM_ULTRON_COMPANIES = join(dir, "companies.json");

const fx = (n: string) => JSON.parse(readFileSync(new URL(`./fixtures/${n}.json`, import.meta.url), "utf8"));

// Fake job boards. `acmeJobs` can be changed between polls.
let acmeJobs = fx("greenhouse");
let betaDown = false;
const calls: string[] = [];
globalThis.fetch = (async (input: any) => {
  const url = String(input);
  calls.push(url);
  const ok = (body: unknown) => new Response(JSON.stringify(body), { status: 200, headers: { "content-type": "application/json" } });
  if (url.includes("boards-api.greenhouse.io/v1/boards/acme/")) return ok(acmeJobs);
  if (url.includes("api.ashbyhq.com/posting-api/job-board/beta")) return betaDown ? new Response("err", { status: 503 }) : ok(fx("ashby"));
  return new Response("not found", { status: 404 });
}) as typeof fetch;

let core: typeof import("../src/core.js");
before(async () => {
  core = await import("../src/core.js");
});

test("verify_sources finds the working board and saves it", async () => {
  const results = await core.verifySources();
  const by = Object.fromEntries(results.map((r) => [r.company, r]));
  assert.equal(by.Acme.status, "confirmed");
  assert.equal(by.Beta.status, "confirmed");
  assert.equal(by.Beta.ats, "ashby");
  assert.equal(by.Beta.changedFrom, "lever:wrongslug");
  assert.equal(by.Gone.status, "not_found");
  const lock = JSON.parse(readFileSync(join(dir, "sources.lock.json"), "utf8"));
  assert.equal(lock.Beta.board, "beta");
  assert.equal(lock.Gone.verified, false);
});

test("verify_sources reports network failures as unreachable and keeps saved boards", async () => {
  const real = globalThis.fetch;
  globalThis.fetch = (async () => { throw new TypeError("fetch failed"); }) as typeof fetch;
  try {
    const [beta] = await core.verifySources(["Beta"]);
    assert.equal(beta.status, "unreachable");
    const lock = JSON.parse(readFileSync(join(dir, "sources.lock.json"), "utf8"));
    assert.equal(lock.Beta.board, "beta", "saved board untouched");
  } finally {
    globalThis.fetch = real;
  }
});

test("search_jobs returns CS roles in target regions, best first", async () => {
  const r = await core.fetchJobs(undefined, { regions: core.DEFAULT_REGIONS });
  assert.deepEqual(
    r.jobs.map((j) => j.title),
    ["Head of Customer Success, EMEA", "Senior Customer Success Manager", "Customer Success Manager, Enterprise"],
  );
  assert.equal(r.boardsFailed.length, 1); // Gone
});

test("poll diffs: added, changed, closed, and a failed board never closes its jobs", async () => {
  const first = await core.poll();
  assert.equal(first.added.length, 3);
  assert.equal(first.csJobsTracked, 3);
  assert.ok(existsSync(join(dir, "jobs-state.json")));

  // Second poll: Acme removes the Head role and edits the Senior CSM role; Beta's board is down.
  acmeJobs = structuredClone(fx("greenhouse"));
  acmeJobs.jobs = acmeJobs.jobs.filter((j: any) => j.id !== 103);
  acmeJobs.jobs[0].location.name = "Bengaluru or Remote, India";
  betaDown = true;
  const second = await core.poll();
  assert.equal(second.added.length, 0);
  assert.deepEqual(second.changed.map((j) => j.title), ["Senior Customer Success Manager"]);
  assert.deepEqual(second.closed.map((j) => j.title), ["Head of Customer Success, EMEA"]);
  assert.equal(second.csJobsTracked, 2, "Beta's job stays open while its board is down");

  // Third poll: the Head role comes back.
  acmeJobs = fx("greenhouse");
  betaDown = false;
  const third = await core.poll();
  assert.deepEqual(third.reopened.map((j) => j.title), ["Head of Customer Success, EMEA"]);
});

test("tracked jobs read from state without network", async () => {
  const before = calls.length;
  const r = core.trackedJobs({ regions: ["IN"] });
  assert.equal(calls.length, before);
  assert.deepEqual(r.jobs.map((j) => j.company).sort(), ["Acme", "Beta"]);
  const job = core.getTrackedJob("ashby:beta:uuid-1");
  assert.match(job!.job.description!, /Help customers/);
});
