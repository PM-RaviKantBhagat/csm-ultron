import { NextResponse } from "next/server";
import { sql } from "@/lib/db";
import { runGeneration, startRun } from "@/lib/generate";

// Runs once a day from Vercel Cron (06:30 IST target; Hobby runs it within that hour).
// Vercel sends "Authorization: Bearer $CRON_SECRET" automatically.
export const maxDuration = 300;
export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || req.headers.get("authorization") !== `Bearer ${secret}`) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }
  // Users with a profile and no posts yet today.
  const users = await sql`
    select pr.user_id from profiles pr
    where not exists (
      select 1 from generation_runs r where r.user_id = pr.user_id and r.status = 'done'
        and (r.run_at at time zone 'Asia/Kolkata')::date = (now() at time zone 'Asia/Kolkata')::date)`;
  const results: { user: string; ok: boolean; note?: string }[] = [];
  for (const u of users) {
    const runId = await startRun(u.user_id);
    await runGeneration(u.user_id, runId);
    const [r] = await sql`select status, error from generation_runs where id = ${runId}`;
    results.push({ user: String(u.user_id).slice(0, 8), ok: r?.status === "done", note: r?.error ?? undefined });
  }
  console.log("daily-run", JSON.stringify(results));
  return NextResponse.json({ ran: results.length, results });
}
