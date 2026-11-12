/**
 * Best-effort read of a public job posting. Many job sites (LinkedIn, Naukri, Workday) block bots
 * or render with JavaScript, so the UI always offers "paste the job description" as the reliable path.
 */
export async function fetchJobText(url: string): Promise<string> {
  let u: URL;
  try {
    u = new URL(url);
  } catch {
    throw new Error("That link doesn't look right. Paste the job description instead.");
  }
  if (!/^https?:$/.test(u.protocol)) throw new Error("Only http(s) links are supported.");
  if (/(^|\.)linkedin\.com$/i.test(u.hostname)) throw new Error("LinkedIn job pages can't be read automatically. Copy the job description from LinkedIn and paste it below.");
  if (/^(localhost|127\.|10\.|192\.168\.|169\.254\.|0\.)/.test(u.hostname)) throw new Error("That link isn't a public job page.");

  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 10000);
  try {
    const res = await fetch(u, { signal: ctrl.signal, redirect: "follow", headers: { "User-Agent": "Mozilla/5.0 (compatible; CSM-Ultron/1.0)", Accept: "text/html,application/json" } });
    if (!res.ok) throw new Error(`The job page returned an error (${res.status}). Paste the job description instead.`);
    const type = res.headers.get("content-type") ?? "";
    const raw = (await res.text()).slice(0, 600_000);
    const text = type.includes("json") ? raw : htmlToJobText(raw);
    if (text.length < 400) throw new Error("Couldn't read the job description from that page (it may need JavaScript). Paste it below instead.");
    return text.slice(0, 15000);
  } catch (e: any) {
    if (e?.name === "AbortError") throw new Error("The job page took too long to load. Paste the job description instead.");
    throw e;
  } finally {
    clearTimeout(timer);
  }
}

/** Prefer JSON-LD JobPosting (most career sites include it), else the visible page text. */
export function htmlToJobText(html: string): string {
  for (const m of html.matchAll(/<script[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi)) {
    try {
      const data = JSON.parse(m[1].trim());
      const items = Array.isArray(data) ? data : data["@graph"] ?? [data];
      const job = items.find((x: any) => x?.["@type"] === "JobPosting" || (Array.isArray(x?.["@type"]) && x["@type"].includes("JobPosting")));
      if (job) {
        const org = job.hiringOrganization?.name ?? "";
        const loc = [job.jobLocation?.address?.addressLocality, job.jobLocation?.address?.addressCountry].flat().filter(Boolean).join(", ");
        return `${job.title ?? ""}\n${org}${loc ? ` · ${loc}` : ""}\n\n${stripTags(job.description ?? "")}`.trim();
      }
    } catch {
      /* not valid JSON-LD */
    }
  }
  const body = html.replace(/<(script|style|noscript|svg|header|footer|nav)[\s\S]*?<\/\1>/gi, " ");
  return stripTags(body);
}

function stripTags(s: string): string {
  return s
    .replace(/<(br|\/p|\/li|\/h\d|\/div)[^>]*>/gi, "\n")
    .replace(/<li[^>]*>/gi, "- ")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&quot;/g, '"')
    .replace(/[ \t]+/g, " ")
    .replace(/\n\s*\n\s*\n+/g, "\n\n")
    .trim();
}
