import { requireUser } from "@/lib/auth/server";
import { latestRunToday, todaysPosts } from "@/lib/posts";
import { getProfile } from "@/lib/profile";
import { suggestPostTimes, todayIST, type Audience } from "@/lib/posting-time";
import { loadWeights } from "@/lib/learning-db";
import TodayClient from "./TodayClient";

// Generating three posts on the free AI tier can take a minute or two.
export const maxDuration = 300;

export default async function TodayPage() {
  const user = await requireUser();
  const [{ runAt, posts }, profile, weights, latest] = await Promise.all([todaysPosts(user.id), getProfile(user.id), loadWeights(user.id), latestRunToday(user.id)]);
  const audience = (profile?.primary_audience ?? "IN") as Audience;
  const time = posts[0]?.quality?.time ?? suggestPostTimes(todayIST(), audience, weights.post_hour_full ?? {});
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold">Today’s posts</h1>
        <p className="mt-1 text-muted">Three options written from your real stories. Pick one, edit if you like, copy it to LinkedIn, then mark it as published so Ultron learns.</p>
      </div>
      <TodayClient posts={posts} runAt={runAt} time={time} audience={audience} latest={latest} />
    </div>
  );
}
