import Link from "next/link";

export const metadata = { title: "Privacy Policy | CSM Ultron", description: "How CSM Ultron handles account, CV, career and professional networking information." };

export default function PrivacyPage() {
  return <main className="mx-auto max-w-3xl px-6 py-12 text-[#242333]">
    <Link href="/" className="text-sm text-[#7541df]">← CSM Ultron</Link>
    <p className="mt-8 text-xs font-semibold uppercase tracking-widest text-[#7541df]">Privacy</p>
    <h1 className="mt-2 text-3xl font-bold">Privacy Policy</h1>
    <p className="mt-3 text-sm text-[#777583]">Effective date: 12 November 2026 · Hobby project / pre-commercial release</p>
    <p className="mt-8">CSM Ultron is an independently developed career-workspace project created by Ravi Kant Bhagat. This policy explains how information may be handled when you use the application. It is a plain-language project policy and will be reviewed and updated as the product and its legal arrangements evolve.</p>
    <h2 className="mt-8 text-xl font-semibold">1. Information you provide</h2>
    <p className="mt-2">Depending on the features you use, CSM Ultron may process account and profile details; CVs, employment history, skills and achievements; job descriptions and application details; professional stories and content drafts; LinkedIn sign-in identity information; networking profile details that you save; and recruiter conversation notes or drafts.</p>
    <h2 className="mt-8 text-xl font-semibold">2. How information is used</h2>
    <p className="mt-2">Information is used to authenticate your account, maintain your workspace, read and tailor CVs, compare career experience with job descriptions, draft professional content and outreach, and provide networking and career-support features. Do not upload information about another person unless you have a lawful reason and permission to do so.</p>
    <h2 className="mt-8 text-xl font-semibold">3. AI processing and service providers</h2>
    <p className="mt-2">When you request AI features, relevant prompts and information you provide may be sent to the configured AI service provider (currently Groq by default) to generate a response. The application is hosted through Vercel and uses Neon for database and authentication services. Those providers process information under their own terms and privacy documentation. Do not submit passwords, government identity numbers, financial account credentials, confidential employer information or sensitive personal data.</p>
    <h2 className="mt-8 text-xl font-semibold">4. LinkedIn and other third parties</h2>
    <p className="mt-2">If you connect LinkedIn, the app uses the permissions and data made available through the approved LinkedIn integration, such as basic sign-in identity. Connecting an account does not grant CSM Ultron unrestricted access to LinkedIn or its members. LinkedIn is an independent service governed by LinkedIn's terms and privacy policy. You may also choose to open LinkedIn or other external sites yourself; their privacy practices are separate.</p>
    <h2 className="mt-8 text-xl font-semibold">5. Storage, security and retention</h2>
    <p className="mt-2">Information is stored using the application's configured hosting, database and service providers. Reasonable technical and organizational safeguards are used, but no internet service can guarantee absolute security. Information is retained while needed to provide the workspace and maintain its records, and may remain temporarily in provider backups or security logs. The current hobby-project release does not promise a fixed deletion or backup-erasure timeline.</p>
    <h2 className="mt-8 text-xl font-semibold">6. Sharing and sale</h2>
    <p className="mt-2">CSM Ultron does not offer user CVs or career information for sale. Information may be processed by the providers described above, or disclosed where reasonably necessary to protect the service, comply with law, or respond to a valid legal request. The project does not intentionally publish private CVs or account information.</p>
    <h2 className="mt-8 text-xl font-semibold">7. Your choices</h2>
    <p className="mt-2">Use care when uploading information. You can stop using the service and disconnect third-party access through the relevant provider where available. For access, correction or deletion requests, use the contact route supplied by the project owner. A dedicated privacy contact address and self-service deletion workflow have not yet been configured; this is a pre-commercial release and those items must be completed before broad public launch.</p>
    <h2 className="mt-8 text-xl font-semibold">8. Children</h2>
    <p className="mt-2">CSM Ultron is designed for professional career use and is not intended for children.</p>
    <h2 className="mt-8 text-xl font-semibold">9. International processing and changes</h2>
    <p className="mt-2">Service providers may process information in countries other than your own. This policy may be updated as features, providers and applicable legal requirements change. The effective date above will be revised when material changes are made.</p>
    <h2 className="mt-8 text-xl font-semibold">10. Project owner</h2>
    <p className="mt-2">CSM Ultron is currently maintained as an independent hobby project by Ravi Kant Bhagat. It is not presented by this policy as a registered company or separate legal entity.</p>
    <div className="mt-10 border-t border-[#e8e6ef] pt-5 text-sm"><Link className="text-[#7541df]" href="/terms">Terms of Use</Link><span className="mx-3">·</span><Link className="text-[#7541df]" href="/copyright">Copyright & IP</Link></div>
  </main>;
}
