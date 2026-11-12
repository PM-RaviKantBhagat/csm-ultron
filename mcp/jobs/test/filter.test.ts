import { test } from "node:test";
import assert from "node:assert/strict";
import { classify, detectRegions, matchesTargetRegions } from "../src/filter.js";

test("classify: CS titles and seniority", () => {
  const cases: [string, boolean, string | undefined][] = [
    ["Customer Success Manager", true, "ic"],
    ["Senior Customer Success Manager", true, "senior"],
    ["Manager, Customer Success", true, "manager"],
    ["Senior Manager, Customer Success", true, "manager"],
    ["Head of Customer Success - India", true, "head"],
    ["Director of Customer Success", true, "director"],
    ["VP, Customer Success", true, "vp"],
    ["Chief Customer Officer", false, undefined],
    ["Strategic Account Manager", true, "ic"],
    ["Customer Success Engineer", false, undefined],
    ["Sales Development Representative", false, undefined],
    ["Recruiter, GTM", false, undefined],
  ];
  for (const [title, cs, sen] of cases) {
    const r = classify(title);
    assert.equal(r.isCustomerSuccess, cs, title);
    if (sen) assert.equal(r.seniority, sen, title);
  }
});

test("classify: senior roles score higher than IC roles", () => {
  assert.ok(classify("Director, Customer Success").csScore > classify("Customer Success Manager").csScore);
  assert.ok(classify("Customer Success Manager").csScore > classify("Account Manager").csScore);
});

test("regions", () => {
  assert.deepEqual(detectRegions("Bengaluru, Karnataka, India", false), ["IN"]);
  assert.deepEqual(detectRegions("London; New York", false), ["UK", "US"]);
  assert.deepEqual(detectRegions("Remote", true), ["REMOTE"]);
  assert.deepEqual(detectRegions("Tokyo, Japan", false), ["OTHER"]);
  assert.equal(matchesTargetRegions(["REMOTE"], ["IN", "REMOTE"]), true);
  assert.equal(matchesTargetRegions(["EU", "REMOTE"], ["IN", "REMOTE"]), false, "remote-in-Europe is not remote-anywhere");
  assert.equal(matchesTargetRegions(["OTHER"], ["IN", "UK", "US", "REMOTE"]), false);
});
