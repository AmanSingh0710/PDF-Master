import Link from "next/link";
import { ArrowRight } from "lucide-react";

export const metadata = {
    title: "Privacy Policy & Copyright | AmanPilot",
    description:
        "Read how AmanPilot handles your files, account data, cookies, and copyright notices.",
    alternates: { canonical: "/privacy" },
};

export default function PrivacyPage() {
    return (
        <div className="min-h-[65vh] bg-[var(--bg-page)] text-[var(--text-ink)]">
            <article className="mx-auto max-w-3xl px-5 py-14 lg:py-20">
                <p className="text-xs font-extrabold uppercase tracking-[.18em] text-brand">
                    Legal &amp; Copyright
                </p>
                <h1 className="mt-3 font-heading text-4xl font-extrabold tracking-tight text-ink">
                    Privacy Policy &amp; Terms
                </h1>
                <p className="mt-2 text-sm text-muted">
                    Last updated · December 2026
                </p>

                <div className="mt-8 space-y-8 rounded-3xl border border-slate-200/80 bg-white p-6 text-sm leading-7 text-body shadow-sm sm:p-8 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300">
                    <div className="rounded-xl border border-indigo-100 bg-indigo-50/60 p-4 text-xs leading-6 text-slate-700 dark:border-indigo-900 dark:bg-indigo-950/30 dark:text-slate-300">
                        This policy explains how document workflows, account data, session cookies, and
                        copyright rights work on AmanPilot. Please review and customize the contact details
                        below before public launch; this page is provided for informational purposes and is not
                        formal legal advice.
                    </div>

                    <section className="space-y-2">
                        <h2 className="text-lg font-bold text-ink">
                            1. Files You Process
                        </h2>
                        <p>
                            Document operations are designed to process uploaded files in memory and return the
                            processed result directly in the response rather than publishing your documents to
                            public URLs or permanent file galleries.
                        </p>
                        <p>
                            Please only upload documents and images that you own or have legal permission to
                            modify, convert, or process.
                        </p>
                    </section>

                    <section className="space-y-2">
                        <h2 className="text-lg font-bold text-ink">
                            2. Account &amp; Operational Data
                        </h2>
                        <p>
                            If you register or sign in, we store core account fields such as your name, email
                            address, authentication provider details, plan tier, role, and timestamps in our
                            database. Passwords are stored only as cryptographic hashes—never in plain text.
                        </p>
                        <p>
                            To keep the service fast and protect against abuse across worker processes, short-lived
                            rate-limit counters and operational cache entries may also be stored temporarily.
                        </p>
                    </section>

                    <section className="space-y-2">
                        <h2 className="text-lg font-bold text-ink">
                            3. Cookies &amp; Authentication
                        </h2>
                        <p>
                            When you sign in, AmanPilot uses an{" "}
                            <code className="rounded bg-[var(--bg-subtle)] px-1.5 py-0.5 text-xs font-semibold text-ink">
                                HttpOnly
                            </code>{" "}
                            session cookie to maintain your session securely. If you choose Google sign-in, your
                            Google ID token is verified on the server to link or authenticate your account.
                        </p>
                    </section>

                    <section className="space-y-2">
                        <h2 className="text-lg font-bold text-ink">
                            4. Acceptable Use &amp; Service Availability
                        </h2>
                        <p>
                            You agree not to misuse the platform, attempt unauthorized access to restricted
                            endpoints, overload the API with automated abuse, or upload unlawful, harmful, or
                            infringing material.
                        </p>
                        <p>
                            Some tools and plans may be in active development or labeled as upcoming; features are
                            provided as-is as workflows evolve.
                        </p>
                    </section>

                    <section className="space-y-2">
                        <h2 className="text-lg font-bold text-ink">
                            5. Copyright &amp; Intellectual Property
                        </h2>
                        <p>
                            <strong>Your Content:</strong> You retain full ownership and copyright over all
                            documents, images, and files you upload and generate using AmanPilot.
                        </p>
                        <p>
                            <strong>Platform Copyright:</strong> All original website design, branding, logos,
                            text, icons, and software code comprising AmanPilot are protected by applicable
                            copyright and intellectual property laws. You may not copy, scrape, redistribute, or
                            commercially exploit platform code or branding without permission.
                        </p>
                        <p className="pt-1 font-semibold text-ink">
                            © {new Date().getFullYear()} AmanPilot. All rights reserved.
                        </p>
                    </section>

                    <section className="space-y-2">
                        <h2 className="text-lg font-bold text-ink">
                            6. Contact &amp; Privacy Requests
                        </h2>
                        <p>
                            For privacy questions, account data requests, or copyright notices, reach out to the
                            site operator at{" "}
                            <span className="font-medium text-ink">
                                privacy@amanpilot.example
                            </span>{" "}
                            (replace with your official monitored support address before launch).
                        </p>
                    </section>

                    <div className="flex flex-wrap items-center gap-3 border-t border-[var(--border-subtle)] pt-6">
                        <Link
                            href="/about"
                            className="btn-secondary inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-bold text-ink transition hover:border-brand/30 hover:text-brand dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                        >
                            About AmanPilot
                        </Link>
                        <Link
                            href="/tools"
                            className="btn-primary inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-brand to-indigo-600 px-4 py-2.5 text-sm font-bold text-white shadow-sm transition hover:-translate-y-0.5"
                        >
                            Explore tools <ArrowRight size={16} />
                        </Link>
                    </div>
                </div>
            </article>
        </div>
    );
}