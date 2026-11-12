const UA = "CSM-Ultron-Jobs/1.0 (+job alerts for a single job seeker)";

export class HttpError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

/** GET JSON with a timeout and one retry on network errors, 429 and 5xx. 404 is not retried. */
export async function getJson<T = unknown>(url: string, timeoutMs = 15000, retries = 1): Promise<T> {
  let lastErr: unknown;
  for (let attempt = 0; attempt <= retries; attempt++) {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), timeoutMs);
    try {
      const res = await fetch(url, { headers: { "User-Agent": UA, Accept: "application/json" }, signal: ctrl.signal });
      if (res.ok) return (await res.json()) as T;
      const err = new HttpError(res.status, `HTTP ${res.status} for ${url}`);
      if (res.status !== 429 && res.status < 500) throw err;
      lastErr = err;
    } catch (e) {
      if (e instanceof HttpError && e.status !== 429 && e.status < 500) throw e;
      lastErr = e;
    } finally {
      clearTimeout(timer);
    }
    if (attempt < retries) await new Promise((r) => setTimeout(r, 1000 * (attempt + 1)));
  }
  throw lastErr instanceof Error ? lastErr : new Error(String(lastErr));
}

/** Run tasks with a fixed concurrency, preserving input order in the results. */
export async function pool<I, O>(items: I[], limit: number, fn: (item: I) => Promise<O>): Promise<O[]> {
  const out = new Array<O>(items.length);
  let next = 0;
  const workers = Array.from({ length: Math.min(limit, items.length) }, async () => {
    while (next < items.length) {
      const i = next++;
      out[i] = await fn(items[i]);
    }
  });
  await Promise.all(workers);
  return out;
}
