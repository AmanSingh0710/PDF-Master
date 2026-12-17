import Link from "next/link";
import { ArrowRight } from "lucide-react";

export const metadata = {
    title: "Privacy Policy & Copyright | PaperPilot",
    description:
        "Read how PaperPilot handles your files, account data, cookies, and copyright notices.",
    alternates: { canonical: "/privacy" },
};

export default function PrivacyPage() {
    return (
        <div className="bg-[var(--bg-page)] text-[var(--text-ink)]">
            <article className="mx-auto max-w-3xl px-5 py-16">
                <p className="text-xs font-extrabold uppercase tracking-[.18em] text-[var(--brand)]">
                    Legal &amp; Copyright
                </p>
                <h1 className="mt-3 text-4xl font-black tracking-tight text-[var(--text-ink)]">
                    Privacy Policy &amp; Terms
                </h1>
                <p className="mt-2 text-sm text-[var(--text-muted)]">
                    Last updated · December 2026
                </p>

                <div className="mt-8 space-y-8 text-sm leading-7 text-[var(--text-muted)]">
                    <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 text-xs leading-6">
                        This policy explains how document workflows, account data, session cookies, and
                        copyright rights work on PaperPilot. Please review and customize the contact details
                        below before public launch; this page is provided for informational purposes and is not
                        formal legal advice.
                    </div>

                    <section className="space-y-2">
                        <h2 className="text-lg font-bold text-[var(--text-ink)]">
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
                        <h2 className="text-lg font-bold text-[var(--text-ink)]">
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
                        <h2 className="text-lg font-bold text-[var(--text-ink)]">
                            3. Cookies &amp; Authentication
                        </h2>
                        <p>
                            When you sign in, Amanpilot uses an{" "}
                            <code className="rounded bg-[var(--bg-subtle)] px-1.5 py-0.5 text-xs font-semibold text-[var(--text-ink)]">
                                HttpOnly
                            </code>{" "}
                            session cookie to maintain your session securely. If you choose Google sign-in, your
                            Google ID token is verified on the server to link or authenticate your account.
                        </p>
                    </section>

                    <section className="space-y-2">
                        <h2 className="text-lg font-bold text-[var(--text-ink)]">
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
                        <h2 className="text-lg font-bold text-[var(--text-ink)]">
                            5. Copyright &amp; Intellectual Property
                        </h2>
                        <p>
                            <strong>Your Content:</strong> You retain full ownership and copyright over all
                            documents, images, and files you upload and generate using PaperPilot.
                        </p>
                        <p>
                            <strong>Platform Copyright:</strong> All original website design, branding, logos,
                            text, icons, and software code comprising PaperPilot are protected by applicable
                            copyright and intellectual property laws. You may not copy, scrape, redistribute, or
                            commercially exploit platform code or branding without permission.
                        </p>
                        <p className="pt-1 font-semibold text-[var(--text-ink)]">
                            © {new Date().getFullYear()} PaperPilot. All rights reserved.
                        </p>
                    </section>

                    <section className="space-y-2">
                        <h2 className="text-lg font-bold text-[var(--text-ink)]">
                            6. Contact &amp; Privacy Requests
                        </h2>
                        <p>
                            For privacy questions, account data requests, or copyright notices, reach out to the
                            site operator at{" "}
                            <span className="font-medium text-[var(--text-ink)]">
                                privacy@Amanpilot.example
                            </span>{" "}
                            (replace with your official monitored support address before launch).
                        </p>
                    </section>

                    <div className="flex flex-wrap items-center gap-3 border-t border-[var(--border-subtle)] pt-6">
                        <Link
                            href="/about"
                            className="btn-secondary inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-bold"
                        >
                            About Amanpilot
                        </Link>
                        <Link
                            href="/tools"
                            className="btn-primary inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-bold"
                        >
                            Explore tools <ArrowRight size={16} />
                        </Link>
                    </div>
                </div>
            </article>
        </div>
    );
}