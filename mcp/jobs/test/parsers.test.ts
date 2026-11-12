import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { parseAshby, parseGreenhouse, parseLever, parseSmartRecruiters, parseWorkable, htmlToText } from "../src/adapters.js";

const fx = (n: string) => JSON.parse(readFileSync(new URL(`./fixtures/${n}.json`, import.meta.url), "utf8"));

test("greenhouse: normalises jobs and flags CS roles", () => {
  const jobs = parseGreenhouse(fx("greenhouse"), "acme", "Acme");
  assert.equal(jobs.length, 4);
  const [csm, eng, head, ae] = jobs;
  assert.equal(csm.id, "greenhouse:acme:101");
  assert.equal(csm.isCustomerSuccess, true);
  assert.equal(csm.seniority, "senior");
  assert.deepEqual(csm.regions, ["IN"]);
  assert.match(csm.description!, /enterprise accounts/);
  assert.match(csm.description!, /- Drive renewals/);
  assert.equal(csm.postedAt, "2026-11-09T15:00:00.000Z");
  assert.equal(eng.isCustomerSuccess, false, "engineers on CS tools are not CS roles");
  assert.equal(head.seniority, "head");
  assert.ok(head.csScore > csm.csScore);
  assert.deepEqual(head.regions, ["UK"]);
  assert.equal(ae.isCustomerSuccess, false);
});

test("lever: remote director with salary", () => {
  const [dir, designer] = parseLever(fx("lever"), "acme", "Acme");
  assert.equal(dir.title, "Director, Customer Success");
  assert.equal(dir.seniority, "director");
  assert.equal(dir.remote, true);
  assert.ok(dir.regions.includes("REMOTE"));
  assert.match(dir.salary!, /USD 180000–220000/);
  assert.equal(dir.url, "https://jobs.lever.co/acme/a1b2");
  assert.equal(designer.isCustomerSuccess, false);
});

test("ashby: skips unlisted jobs, joins secondary locations, keeps compensation", () => {
  const jobs = parseAshby(fx("ashby"), "acme", "Acme");
  assert.equal(jobs.length, 1);
  assert.equal(jobs[0].location, "Mumbai; Bengaluru");
  assert.deepEqual(jobs[0].regions, ["IN"]);
  assert.equal(jobs[0].salary, "₹40L – ₹55L");
  assert.equal(jobs[0].seniority, "ic");
  assert.equal(jobs[0].csScore, 65);
});

test("workable and smartrecruiters", () => {
  const [tam] = parseWorkable(fx("workable"), "acme", "Acme");
  assert.equal(tam.isCustomerSuccess, true);
  assert.deepEqual(tam.regions, ["UK"]);
  const [mgr] = parseSmartRecruiters(fx("smartrecruiters"), "Acme", "Acme");
  assert.equal(mgr.seniority, "manager");
  assert.deepEqual(mgr.regions, ["IN"]);
  assert.equal(mgr.url, "https://jobs.smartrecruiters.com/Acme/744000");
});

test("htmlToText handles double-escaped Greenhouse HTML", () => {
  assert.equal(htmlToText("&amp;lt;p&amp;gt;Hi &amp;amp; bye&amp;lt;/p&amp;gt;"), "Hi & bye");
  assert.equal(htmlToText(undefined), undefined);
});
