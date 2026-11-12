import { test } from "node:test";
import assert from "node:assert/strict";
import JSZip from "jszip";
import { auditInput, parseCsv, parseLinkedInExport } from "../lib/linkedin";

async function makeExport() {
  const zip = new JSZip();
  zip.file(
    "Shares.csv",
    [
      "Date,ShareLink,ShareCommentary,SharedUrl,MediaUrl,Visibility",
      `2026-10-01 09:15:00,https://www.linkedin.com/feed/update/urn:li:share:1,"Churn rarely starts at renewal.\n\nIt starts in week two, when nobody calls.",,,MEMBER_NETWORK`,
      `2026-09-12 18:00:00,https://www.linkedin.com/feed/update/urn:li:share:2,,https://example.com,,MEMBER_NETWORK`,
      `2026-11-05 08:00:00,https://www.linkedin.com/feed/update/urn:li:share:3,"He said ""thanks"" and renewed.",,,MEMBER_NETWORK`,
    ].join("\n"),
  );
  zip.file("Profile.csv", "First Name,Last Name,Birth Date,Headline,Summary,Industry\nAsha,K,1 Jan 1990,Senior CSM | SaaS,I help customers get value.,Software Development\n");
  zip.file("Positions.csv", "Company Name,Title,Description,Location,Started On,Finished On\nAcme,Senior CSM,Enterprise book,Bengaluru,Jan 2021,\nBeta,CSM,,Pune,Mar 2017,Dec 2020\n");
  zip.file("Connections.csv", "Notes:\nSome note line\nFirst Name,Last Name,Email Address\nX,Y,x@y.com\n");
  return zip.generateAsync({ type: "uint8array" });
}

test("parses posts newest first, skips reposts without text, keeps quotes and line breaks", async () => {
  const r = await parseLinkedInExport(await makeExport());
  assert.deepEqual(r.filesFound, ["Shares.csv", "Profile.csv", "Positions.csv"]);
  assert.equal(r.posts.length, 2);
  assert.equal(r.posts[0].text, 'He said "thanks" and renewed.');
  assert.match(r.posts[1].text, /week two/);
  assert.ok(r.posts[1].text.includes("\n\n"));
  assert.equal(r.posts[0].date, "2026-11-05T08:00:00.000Z");
});

test("keeps only headline, summary, industry and positions (no birth date)", async () => {
  const r = await parseLinkedInExport(await makeExport());
  assert.equal(r.profile.headline, "Senior CSM | SaaS");
  assert.equal(r.profile.industry, "Software Development");
  assert.equal((r.profile as any).birthDate, undefined);
  assert.equal(JSON.stringify(r.profile).includes("1990"), false);
  assert.equal(r.profile.positions.length, 2);
  assert.equal(r.profile.positions[0].finished, undefined);
});

test("parseCsv skips note lines before the header", () => {
  const rows = parseCsv("Notes:\nhello\nFirst Name,Email Address\nA,a@b.c\n", "First Name");
  assert.deepEqual(rows, [{ "First Name": "A", "Email Address": "a@b.c" }]);
});

test("audit input is capped", async () => {
  const r = await parseLinkedInExport(await makeExport());
  const many = { ...r, posts: Array.from({ length: 200 }, (_, i) => ({ date: "2026-01-01", text: "x".repeat(1000) + i })) };
  const s = auditInput(many);
  assert.ok(s.length <= 24000 + 1200);
  assert.match(s, /200 total/);
});

test("non-export zip finds nothing", async () => {
  const z = new JSZip();
  z.file("hello.txt", "hi");
  const r = await parseLinkedInExport(await z.generateAsync({ type: "uint8array" }));
  assert.deepEqual(r.filesFound, []);
  assert.equal(r.posts.length, 0);
});
