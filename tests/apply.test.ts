import { test } from "node:test";
import assert from "node:assert/strict";
import { Packer } from "docx";
import JSZip from "jszip";
import { htmlToJobText, fetchJobText } from "../lib/jobpage";
import { cvDocument, cvPlainText, letterDocument } from "../lib/cv-docx";
import { FitSchema, TailoredCvSchema, TAILOR_SYSTEM, FIT_SYSTEM } from "../prompts/apply";

test("job page: JSON-LD JobPosting is preferred over page text", () => {
  const html = `<html><head><script type="application/ld+json">${JSON.stringify({ "@context": "https://schema.org", "@type": "JobPosting", title: "Head of Customer Success", hiringOrganization: { name: "Acme AI" }, jobLocation: { address: { addressLocality: "Bengaluru", addressCountry: "IN" } }, description: "<p>Lead a team of <b>12 CSMs</b>.</p><ul><li>Own NRR</li></ul>" })}</script></head><body><nav>menu</nav>Cookie banner</body></html>`;
  const t = htmlToJobText(html);
  assert.match(t, /^Head of Customer Success\nAcme AI · Bengaluru, IN/);
  assert.match(t, /Lead a team of 12 CSMs/);
  assert.match(t, /- Own NRR/);
  assert.doesNotMatch(t, /Cookie banner/);
});

test("job page: falls back to visible text without scripts or nav", () => {
  const t = htmlToJobText("<html><nav>Jobs Home</nav><script>var x=1</script><main><h1>Senior CSM</h1><p>Own renewals &amp; expansion.</p></main></html>");
  assert.match(t, /Senior CSM/);
  assert.match(t, /Own renewals & expansion\./);
  assert.doesNotMatch(t, /var x|Jobs Home/);
});

test("job page: LinkedIn and private addresses are refused with a clear message", async () => {
  await assert.rejects(fetchJobText("https://www.linkedin.com/jobs/view/123"), /paste it below/i);
  await assert.rejects(fetchJobText("http://localhost:3000/x"), /public job page/);
  await assert.rejects(fetchJobText("not a url"), /doesn't look right/);
});

const cv = TailoredCvSchema.parse({
  headline: "Head of Customer Success | SaaS Retention & Expansion",
  summary: "Customer Success leader with 8+ years in SaaS.",
  key_achievements: ["Sustained 96% retention on a $6M+ ARR portfolio"],
  skills: ["Renewals", "Onboarding"],
  experience: [{ role: "Senior Manager, Customer Success", company: "Spyne", location: "Gurgaon", dates: "2022–2025", bullets: ["Owned $6M+ ARR across 450+ accounts"] }],
  education: ["PGDM, IILM, 2018"],
  tools: ["Gainsight", "HubSpot"],
});

test("Word CV is a real .docx with the content and contact line", async () => {
  const buf = await Packer.toBuffer(cvDocument(cv, { name: "Test Person", phone: "+91 90000 00000", email: "t@example.com" }));
  const zip = await JSZip.loadAsync(buf);
  const xml = await zip.file("word/document.xml")!.async("string");
  assert.match(xml, /Test Person/);
  assert.match(xml, /96% retention/);
  assert.match(xml, /t@example\.com/);
  assert.doesNotMatch(xml, /<w:tbl>/, "no tables (ATS friendly)");
});

test("cover letter docx and plain-text CV", async () => {
  const buf = await Packer.toBuffer(letterDocument("Dear Hiring Team,\n\nPara two.", { name: "Test Person" }));
  assert.ok(buf.length > 1000);
  const txt = cvPlainText(cv, { name: "Test Person", location: "Bengaluru" });
  assert.match(txt, /^Test Person\nHead of Customer Success/);
  assert.match(txt, /- Owned \$6M\+ ARR across 450\+ accounts/);
});

test("apply prompts forbid invented experience; schemas are forgiving", () => {
  assert.match(TAILOR_SYSTEM, /may NOT add skills, tools, numbers/);
  assert.match(FIT_SYSTEM, /Be honest/);
  assert.equal(FitSchema.parse({ score: 72, verdict: "maybe", headline: "x" }).verdict, "stretch");
});
