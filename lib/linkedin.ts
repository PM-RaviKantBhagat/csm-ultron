import JSZip from "jszip";
import Papa from "papaparse";

export interface LinkedInPost {
  date: string; // ISO date
  text: string;
  url?: string;
}

export interface LinkedInProfile {
  headline?: string;
  summary?: string;
  industry?: string;
  positions: { company: string; title: string; description?: string; location?: string; started?: string; finished?: string }[];
}

export interface ParsedExport {
  posts: LinkedInPost[];
  profile: LinkedInProfile;
  filesFound: string[];
}

/**
 * Parse a CSV from the LinkedIn export. Some files start with note lines before the header,
 * so we look for the first line that contains the expected column.
 */
export function parseCsv(text: string, mustHaveColumn: string): Record<string, string>[] {
  const lines = text.replace(/^﻿/, "").split(/\r?\n/);
  const headerIdx = lines.findIndex((l) => l.toLowerCase().includes(mustHaveColumn.toLowerCase()));
  if (headerIdx === -1) return [];
  const res = Papa.parse<Record<string, string>>(lines.slice(headerIdx).join("\n"), { header: true, skipEmptyLines: true });
  return res.data;
}

const pick = (row: Record<string, string>, ...keys: string[]) => {
  for (const k of keys) {
    const hit = Object.keys(row).find((c) => c.trim().toLowerCase() === k.toLowerCase());
    if (hit && row[hit]?.trim()) return row[hit].trim();
  }
  return undefined;
};

function toIsoDate(s?: string): string {
  if (!s) return "";
  const d = new Date(s.replace(" ", "T") + (s.length === 19 ? "Z" : ""));
  return isNaN(d.getTime()) ? s : d.toISOString();
}

/** Only the fields the app needs: posts, headline, summary, industry, positions. Personal details (birth date, address, contacts) are ignored. */
export async function parseLinkedInExport(zipBytes: ArrayBuffer | Uint8Array): Promise<ParsedExport> {
  const zip = await JSZip.loadAsync(zipBytes);
  const files = Object.keys(zip.files).filter((f) => !zip.files[f].dir);
  const find = (name: string) => files.find((f) => f.split("/").pop()!.toLowerCase() === name.toLowerCase());
  const read = async (name: string) => {
    const f = find(name);
    return f ? zip.files[f].async("string") : undefined;
  };

  const posts: LinkedInPost[] = [];
  const shares = await read("Shares.csv");
  if (shares) {
    for (const r of parseCsv(shares, "ShareCommentary")) {
      const text = (pick(r, "ShareCommentary") ?? "").replace(/""/g, '"').trim();
      if (!text) continue; // reposts without commentary
      posts.push({ date: toIsoDate(pick(r, "Date")), text, url: pick(r, "ShareLink") });
    }
  }
  posts.sort((a, b) => b.date.localeCompare(a.date));

  const profile: LinkedInProfile = { positions: [] };
  const prof = await read("Profile.csv");
  if (prof) {
    const r = parseCsv(prof, "Headline")[0];
    if (r) {
      profile.headline = pick(r, "Headline");
      profile.summary = pick(r, "Summary");
      profile.industry = pick(r, "Industry");
    }
  }
  const pos = await read("Positions.csv");
  if (pos) {
    profile.positions = parseCsv(pos, "Company Name")
      .map((r) => ({
        company: pick(r, "Company Name") ?? "",
        title: pick(r, "Title") ?? "",
        description: pick(r, "Description"),
        location: pick(r, "Location"),
        started: pick(r, "Started On"),
        finished: pick(r, "Finished On"),
      }))
      .filter((p) => p.company || p.title);
  }

  return { posts, profile, filesFound: ["Shares.csv", "Profile.csv", "Positions.csv"].filter((n) => find(n)) };
}

/** Compact text for the audit prompt: newest posts first, trimmed to fit a free-tier context window. */
export function auditInput(parsed: Pick<ParsedExport, "posts" | "profile">, maxPosts = 40, maxChars = 24000): string {
  const p = parsed.profile;
  let out = `PROFILE\nHeadline: ${p.headline ?? "-"}\nIndustry: ${p.industry ?? "-"}\nAbout: ${p.summary ?? "-"}\n\nPOSITIONS\n`;
  out += p.positions.map((x) => `- ${x.title} at ${x.company} (${x.started ?? "?"} – ${x.finished ?? "now"})`).join("\n") || "-";
  out += `\n\nPOSTS (${parsed.posts.length} total, newest first)\n`;
  for (const post of parsed.posts.slice(0, maxPosts)) {
    const block = `\n[${post.date.slice(0, 10)}]\n${post.text.slice(0, 1200)}\n`;
    if (out.length + block.length > maxChars) break;
    out += block;
  }
  return out;
}
