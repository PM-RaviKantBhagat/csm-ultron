import { requireUser } from "@/lib/auth/server";
import { sql } from "@/lib/db";
import CvClient from "./CvClient";

export const maxDuration = 120;

export default async function CvPage() {
  const user = await requireUser();
  const [p] = await sql`select cv_imported_at, open_to_work from profiles where user_id = ${user.id}`;
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold">Master CV</h1>
        <p className="mt-1 text-muted">Read your CV once and build the verified career foundation for Content Studio, professional networking, job matching and every job-specific CV. Review what Ultron extracts before saving.</p>
      </div>
      <CvClient importedAt={p?.cv_imported_at ? new Date(p.cv_imported_at).toISOString() : null} openToWork={!!p?.open_to_work} />
    </div>
  );
}
