import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";
import { cvToText, stripContactDetails } from "../lib/cv";

test("contact details are removed, numbers in achievements are kept", () => {
  const t = stripContactDetails("Bangalore | +91 98530 31580 | Slok2330@gmail.com | linkedin.com/in/x\n$9M+ ARR, 96% retention, 450+ accounts, 2022 – 2025");
  assert.doesNotMatch(t, /98530|Slok2330/);
  assert.match(t, /\[phone removed\]/);
  assert.match(t, /\[email removed\]/);
  assert.match(t, /\$9M\+ ARR, 96% retention, 450\+ accounts, 2022 – 2025/);
  assert.match(t, /linkedin\.com\/in\/x/);
});

test("reads a real PDF CV and strips contacts", { skip: !existsSync(process.env.CV_FIXTURE ?? "") }, async () => {
  const text = await cvToText(new Uint8Array(readFileSync(process.env.CV_FIXTURE!)), "cv.pdf");
  assert.ok(text.length > 1000);
  assert.doesNotMatch(text, /@gmail\.com/);
  assert.doesNotMatch(text, /98530/);
  assert.match(text, /96%/);
});

test("rejects unsupported files and near-empty text", async () => {
  await assert.rejects(cvToText(new Uint8Array([1, 2, 3]), "cv.png"), /PDF, Word/);
  await assert.rejects(cvToText(new TextEncoder().encode("hi"), "cv.txt"), /Couldn't read much/);
});
