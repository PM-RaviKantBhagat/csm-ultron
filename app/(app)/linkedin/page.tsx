import { requireUser } from "@/lib/auth/server";
import { sql } from "@/lib/db";
import type { Audit } from "@/prompts/linkedin-audit";
import LinkedInClient from "./LinkedInClient";

export default async function LinkedInPage() {
  const user = await requireUser();
  const [last] = await sql`
    select uploaded_at, posts_count, audit_report, status from linkedin_imports
    where user_id = ${user.id} order by uploaded_at desc limit 1`;
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold">LinkedIn audit</h1>
        <p className="mt-1 text-muted">Learn from what you have already posted. Nothing is posted or changed on your LinkedIn account.</p>
      </div>
      <LinkedInClient
        last={last ? { uploadedAt: String(last.uploaded_at), postsCount: last.posts_count as number, audit: (last.audit_report as Audit) ?? null } : null}
      />
    </div>
  );
}
