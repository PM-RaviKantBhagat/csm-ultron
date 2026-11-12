import { getOrStartSession } from "./actions";
import InterviewClient from "./InterviewClient";

export default async function InterviewPage() {
  const session = await getOrStartSession();
  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-2xl font-semibold">Talk to Ultron</h1>
        <p className="mt-1 text-muted">Answer in your own words. When you have covered a few stories, press “Finish and review” to check what will be saved.</p>
      </div>
      <InterviewClient initial={session} />
    </div>
  );
}
