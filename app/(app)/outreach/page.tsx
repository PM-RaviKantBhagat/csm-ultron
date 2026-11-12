import Link from "next/link";
import { requireUser } from "@/lib/auth/server";
import { sql } from "@/lib/db";
import { getProfile } from "@/lib/profile";
import OutreachClient from "./OutreachClient";

export default async function OutreachPage({ searchParams }: { searchParams?: Promise<{ linkedin?: string }> }) {
  const params = await searchParams;
  const user = await requireUser();
  const [profile, posts, convos, people] = await Promise.all([
    getProfile(user.id),
    sql`select id, topic, published_at from posts where user_id = ${user.id} and status = 'published' order by published_at desc limit 30`,
    sql`
      select c.*, p.topic as post_topic from recruiter_conversations c left join posts p on p.id = c.source_post_id
      where c.user_id = ${user.id} order by c.created_at desc limit 100`,
    sql`select id,name,title,company,country,linkedin_url,relevance_note,status,created_at from people where user_id = ${user.id} order by created_at desc limit 100`,
  ]);
  const counts = {
    total: convos.length,
    interview: convos.filter((c) => c.status === "interview").length,
    offer: convos.filter((c) => c.status === "offer").length,
    fromPosts: convos.filter((c) => c.source_post_id).length,
  };
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold">Recruiter conversations</h1>
        <p className="mt-1 text-muted">Start conversations, answer recruiters, and log every one. When a conversation came from a post, Ultron learns to write more posts like it.</p>
      </div>
      {params?.linkedin === "not_configured" && <p className="rounded-lg bg-warn-soft px-4 py-3 text-sm text-warn">LinkedIn sign-in is not configured yet. Add your LinkedIn Developer App Client ID and Client Secret to Vercel to enable account connection.</p>}
      {params?.linkedin === "connected" && <p className="rounded-lg bg-accent-soft px-4 py-3 text-sm text-accent">Your LinkedIn account is connected.</p>}
      {params?.linkedin === "failed" && <p className="rounded-lg bg-warn-soft px-4 py-3 text-sm text-warn">LinkedIn could not be connected. Check the Developer App settings and redirect URL, then try again.</p>}
      {!profile?.open_to_work && (
        <p className="rounded-lg bg-warn-soft px-4 py-2 text-sm text-warn">
          Open to work is off. Turn it on in <Link className="underline" href="/profile">Profile</Link> to get a weekly career-update post and the open-to-work line under posts.
        </p>
      )}
      <section className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Stat label="Conversations" value={counts.total} />
        <Stat label="Started by a post" value={counts.fromPosts} />
        <Stat label="Interviews" value={counts.interview} />
        <Stat label="Offers" value={counts.offer} />
      </section>
      <OutreachClient
        posts={posts.map((p) => ({ id: p.id as string, label: `${new Date(p.published_at).toLocaleDateString("en-IN", { day: "numeric", month: "short" })} · ${p.topic ?? "Post"}` }))}
        conversations={convos.map((c) => ({
          id: c.id as string,
          name: c.name as string,
          company: c.company as string | null,
          person_type: c.person_type as string,
          channel: c.channel as string,
          started_by: c.started_by as string,
          status: c.status as string,
          role_title: c.role_title as string | null,
          notes: c.notes as string | null,
          post_topic: c.post_topic as string | null,
          created_at: new Date(c.created_at).toISOString(),
        }))}
        people={people.map((p) => ({ id:p.id as string, name:p.name as string, title:p.title as string|null, company:p.company as string|null, country:p.country as string|null, linkedin_url:p.linkedin_url as string|null, relevance_note:p.relevance_note as string|null, status:p.status as string, created_at:new Date(p.created_at).toISOString() }))}
        linkedInConnected={!!profile?.linkedin_sub}
      />
    </div>
  );
}

function Stat({ label, value }: { label: string; value: number }) {
  return (
    <div className="card p-4">
      <p className="text-2xl font-semibold">{value}</p>
      <p className="text-xs text-muted">{label}</p>
    </div>
  );
}
