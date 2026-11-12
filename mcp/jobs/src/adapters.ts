import { getJson } from "./http.js";
import type { Ats, Job } from "./types.js";
import { classify, detectRegions } from "./filter.js";

/** Fields every adapter fills; classification is added in finish(). */
type RawJob = Omit<Job, "isCustomerSuccess" | "seniority" | "csScore" | "regions"> & { regions?: Job["regions"] };

const decodeEntities = (s: string) =>
  s
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&");

/** HTML (possibly entity-escaped, as Greenhouse sends it) to plain text. */
export function htmlToText(html?: string): string | undefined {
  if (!html) return undefined;
  const text = decodeEntities(decodeEntities(html))
    .replace(/<(br|\/p|\/li|\/h\d|\/div)[^>]*>/gi, "\n")
    .replace(/<li[^>]*>/gi, "- ")
    .replace(/<[^>]+>/g, "")
    .replace(/[ \t]+/g, " ")
    .replace(/\n\s*\n\s*\n+/g, "\n\n")
    .trim();
  return text || undefined;
}

function finish(r: RawJob): Job {
  const c = classify(r.title, r.department);
  const regions = r.regions ?? detectRegions(r.location, r.remote);
  return { ...r, regions, ...c };
}

const iso = (v: unknown): string | undefined => {
  if (v === undefined || v === null || v === "") return undefined;
  const d = typeof v === "number" ? new Date(v) : new Date(String(v));
  return isNaN(d.getTime()) ? undefined : d.toISOString();
};

// ---------- Greenhouse ----------
// GET https://boards-api.greenhouse.io/v1/boards/{board}/jobs?content=true
export function parseGreenhouse(data: any, board: string, company: string): Job[] {
  return (data?.jobs ?? []).map((j: any) => {
    const location: string = j.location?.name ?? (j.offices ?? []).map((o: any) => o.name).join("; ") ?? "";
    return finish({
      id: `greenhouse:${board}:${j.id}`,
      company,
      ats: "greenhouse",
      board,
      title: String(j.title ?? "").trim(),
      location,
      remote: /remote/i.test(location),
      department: j.departments?.[0]?.name,
      postedAt: iso(j.first_published),
      updatedAt: iso(j.updated_at),
      url: j.absolute_url,
      description: htmlToText(j.content),
    });
  });
}

// ---------- Lever ----------
// GET https://api.lever.co/v0/postings/{board}?mode=json  (EU accounts: api.eu.lever.co)
export function parseLever(data: any, board: string, company: string): Job[] {
  return (Array.isArray(data) ? data : []).map((j: any) => {
    const locs: string[] = j.categories?.allLocations ?? (j.categories?.location ? [j.categories.location] : []);
    const location = locs.join("; ");
    const sr = j.salaryRange;
    return finish({
      id: `lever:${board}:${j.id}`,
      company,
      ats: "lever",
      board,
      title: String(j.text ?? "").trim(),
      location,
      remote: j.workplaceType === "remote" || /remote/i.test(location),
      department: j.categories?.team ?? j.categories?.department,
      postedAt: iso(j.createdAt),
      url: j.hostedUrl,
      salary: sr ? `${sr.currency ?? ""} ${sr.min ?? "?"}–${sr.max ?? "?"} ${sr.interval ?? ""}`.trim() : undefined,
      description: j.descriptionPlain ?? htmlToText(j.description),
    });
  });
}

// ---------- Ashby ----------
// GET https://api.ashbyhq.com/posting-api/job-board/{board}?includeCompensation=true
export function parseAshby(data: any, board: string, company: string): Job[] {
  return (data?.jobs ?? [])
    .filter((j: any) => j.isListed !== false)
    .map((j: any) => {
      const locs = [j.location, ...(j.secondaryLocations ?? []).map((l: any) => l.location ?? l)].filter(Boolean);
      const location = locs.join("; ");
      return finish({
        id: `ashby:${board}:${j.id}`,
        company,
        ats: "ashby",
        board,
        title: String(j.title ?? "").trim(),
        location,
        remote: j.isRemote === true || j.workplaceType === "Remote" || /remote/i.test(location),
        department: j.department ?? j.team,
        postedAt: iso(j.publishedAt),
        url: j.jobUrl,
        salary: j.compensation?.compensationTierSummary ?? undefined,
        description: j.descriptionPlain ?? htmlToText(j.descriptionHtml),
      });
    });
}

// ---------- Workable ----------
// GET https://apply.workable.com/api/v1/widget/accounts/{board}
export function parseWorkable(data: any, board: string, company: string): Job[] {
  return (data?.jobs ?? []).map((j: any) => {
    const location = [j.city, j.state, j.country].filter(Boolean).join(", ");
    return finish({
      id: `workable:${board}:${j.shortcode ?? j.id}`,
      company,
      ats: "workable",
      board,
      title: String(j.title ?? "").trim(),
      location,
      remote: j.telecommuting === true || /remote/i.test(location),
      department: j.department,
      postedAt: iso(j.published_on ?? j.created_at),
      url: j.url ?? j.shortlink ?? `https://apply.workable.com/${board}/j/${j.shortcode}/`,
    });
  });
}

// ---------- SmartRecruiters ----------
// GET https://api.smartrecruiters.com/v1/companies/{board}/postings?limit=100&offset=N
export function parseSmartRecruiters(data: any, board: string, company: string): Job[] {
  return (data?.content ?? []).map((j: any) => {
    const l = j.location ?? {};
    const location = l.fullLocation ?? [l.city, l.region, l.country?.toUpperCase?.() ?? l.country].filter(Boolean).join(", ");
    return finish({
      id: `smartrecruiters:${board}:${j.id}`,
      company,
      ats: "smartrecruiters",
      board,
      title: String(j.name ?? "").trim(),
      location,
      remote: l.remote === true || /remote/i.test(location),
      department: j.department?.label ?? j.function?.label,
      postedAt: iso(j.releasedDate),
      url: `https://jobs.smartrecruiters.com/${board}/${j.id}`,
    });
  });
}

// ---------- Recruitee ----------
// GET https://{board}.recruitee.com/api/offers/
export function parseRecruitee(data: any, board: string, company: string): Job[] {
  return (data?.offers ?? []).map((j: any) => {
    const location = j.location ?? [j.city, j.country].filter(Boolean).join(", ");
    return finish({
      id: `recruitee:${board}:${j.id}`,
      company,
      ats: "recruitee",
      board,
      title: String(j.title ?? "").trim(),
      location,
      remote: j.remote === true || /remote/i.test(location),
      department: j.department,
      postedAt: iso(j.published_at ?? j.created_at),
      url: j.careers_url,
      description: htmlToText(j.description),
    });
  });
}

/** Fetch every open job on one board. Throws on HTTP errors (404 = wrong board). */
export async function fetchBoard(ats: Ats, board: string, company: string): Promise<Job[]> {
  const b = encodeURIComponent(board);
  switch (ats) {
    case "greenhouse":
      return parseGreenhouse(await getJson(`https://boards-api.greenhouse.io/v1/boards/${b}/jobs?content=true`), board, company);
    case "lever": {
      try {
        return parseLever(await getJson(`https://api.lever.co/v0/postings/${b}?mode=json`), board, company);
      } catch (e: any) {
        if (e?.status !== 404) throw e;
        return parseLever(await getJson(`https://api.eu.lever.co/v0/postings/${b}?mode=json`), board, company);
      }
    }
    case "ashby":
      return parseAshby(await getJson(`https://api.ashbyhq.com/posting-api/job-board/${b}?includeCompensation=true`), board, company);
    case "workable":
      return parseWorkable(await getJson(`https://apply.workable.com/api/v1/widget/accounts/${b}`), board, company);
    case "smartrecruiters": {
      const all: Job[] = [];
      for (let offset = 0; offset < 2000; offset += 100) {
        const data: any = await getJson(`https://api.smartrecruiters.com/v1/companies/${b}/postings?limit=100&offset=${offset}`);
        all.push(...parseSmartRecruiters(data, board, company));
        if ((data?.content?.length ?? 0) < 100) break;
      }
      return all;
    }
    case "recruitee":
      return parseRecruitee(await getJson(`https://${b}.recruitee.com/api/offers/`), board, company);
  }
}
