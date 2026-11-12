import Link from "next/link";

export const metadata = { title: "Copyright & IP | CSM Ultron", description: "Copyright and intellectual property notice for CSM Ultron." };

export default function CopyrightPage() {
  return <main className="mx-auto max-w-3xl px-6 py-12 text-[#242333]">
    <Link href="/" className="text-sm text-[#7541df]">← CSM Ultron</Link>
    <p className="mt-8 text-xs font-semibold uppercase tracking-widest text-[#7541df]">Intellectual property</p>
    <h1 className="mt-2 text-3xl font-bold">Copyright & Intellectual Property Notice</h1>
    <p className="mt-3 text-sm text-[#777583]">Effective date: 12 November 2026</p>
    <section className="mt-8 rounded-2xl border border-[#e8e1fb] bg-[#f8f5ff] p-6">
      <p className="text-xs font-semibold uppercase tracking-wider text-[#7541df]">Copyright notice</p>
      <p className="mt-3 text-lg font-semibold">© 2026 Ravi Kant Bhagat. All rights reserved.</p>
      <p className="mt-2 text-sm">Original CSM Ultron software, original interface and visual designs, original documentation and original brand artwork are claimed as the work of Ravi Kant Bhagat, subject to applicable law and the rights of third parties and any other contributors.</p>
    </section>
    <h2 className="mt-8 text-xl font-semibold">Ownership scope</h2><p className="mt-2">This notice records the project owner's claim over original materials created for CSM Ultron. Copyright does not protect ideas, functionality, methods, facts or names by themselves. Ownership can depend on authorship, employment or contractor arrangements, assignment documents, source history and applicable law. This notice is not a legal determination that every component is exclusively owned by one person.</p>
    <h2 className="mt-8 text-xl font-semibold">Third-party materials</h2><p className="mt-2">CSM Ultron uses third-party and open-source software, services, libraries, APIs, fonts and other materials that remain subject to their respective owners' licenses and terms. LinkedIn, Vercel, Neon, Groq and other third-party names and marks belong to their respective owners. No ownership of those materials or marks is claimed.</p>
    <h2 className="mt-8 text-xl font-semibold">User content and AI outputs</h2><p className="mt-2">Users retain whatever rights they hold in content they upload or create. AI-generated output may not qualify for copyright protection, may resemble other material, and must be reviewed for accuracy and rights before publication. Users are responsible for ensuring they have permission to use material they submit or publish.</p>
    <h2 className="mt-8 text-xl font-semibold">No unauthorized use</h2><p className="mt-2">Except where permitted by law or an applicable third-party license, you may not reproduce, redistribute, sell, sublicense or publicly present original CSM Ultron materials as your own without prior written permission from the rights holder.</p>
    <h2 className="mt-8 text-xl font-semibold">Preserving ownership evidence</h2><p className="mt-2">The project owner should retain dated source-control history, original design files, domain and hosting records, contributor agreements, asset licenses and records of independent creation. This page is a notice, not a substitute for signed IP assignments, trademark registration, a legal review or other evidence of title.</p>
    <h2 className="mt-8 text-xl font-semibold">Project status</h2><p className="mt-2">CSM Ultron is currently maintained as an independent hobby project by Ravi Kant Bhagat and is not represented here as a registered company or separate legal entity.</p>
    <div className="mt-10 border-t border-[#e8e6ef] pt-5 text-sm"><Link className="text-[#7541df]" href="/privacy">Privacy Policy</Link><span className="mx-3">·</span><Link className="text-[#7541df]" href="/terms">Terms of Use</Link></div>
  </main>;
}
