import { neon } from "@neondatabase/serverless";

let _sql: ReturnType<typeof neon> | null = null;

/** Neon serverless SQL (HTTP). Use as a tagged template: await sql`select ...`. */
export function sql(strings: TemplateStringsArray, ...values: unknown[]) {
  if (!_sql) {
    const url = process.env.DATABASE_URL;
    if (!url) throw new Error("DATABASE_URL is not set. Add it in Vercel → Settings → Environment Variables.");
    _sql = neon(url);
  }
  return _sql(strings, ...values) as Promise<any[]>;
}
