import { notFound } from "next/navigation";
import Link from "next/link";
import { requireUser } from "@/lib/auth/server";
import { sql } from "@/lib/db";
import { getProfile } from "@/lib/profile";
import type { Fit, TailoredCv } from "@/prompts/apply";
import ApplicationClient from "./ApplicationClient";

export default async function ApplicationPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const user = await requireUser();
  const [[a], profile] = await Promise.all([sql`select * from applications where id = ${id} and user_id = ${user.id}`, getProfile(user.id)]);
  if (!a) notFound();
  return (
    <div className="space-y-4">
      <Link href="/apply" className="text-sm text-accent">← All applications</Link>
      <ApplicationClient
        id={a.id}
        company={a.company}
        jobTitle={a.job_title}
        jobUrl={a.job_url}
        status={a.status}
        fit={a.fit as Fit}
        cv={a.tailored_cv as TailoredCv}
        coverLetter={a.cover_letter ?? ""}
        defaultName={profile?.name ?? user.name ?? ""}
        defaultLocation={profile?.location ?? ""}
      />
    </div>
  );
}
