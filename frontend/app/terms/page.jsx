export const metadata = { title: "Terms of service", alternates: { canonical: "/terms" } };

export default function TermsPage() {
    return (
        <article className="mx-auto max-w-4xl px-5 py-14 lg:px-8 lg:py-20">
            <header className="border-b border-slate-200 pb-7 dark:border-slate-800">
                <p className="text-xs font-extrabold uppercase tracking-[.18em] text-brand">Legal</p>
                <h1 className="mt-3 font-heading text-4xl font-extrabold text-ink dark:text-white">
                    Terms of service
                </h1>
                <p className="mt-2 text-sm text-muted">Draft for review · December 2026</p>
            </header>
            <div className="mt-8 space-y-7 rounded-3xl border border-slate-200/80 bg-white p-6 text-sm leading-7 text-body shadow-sm sm:p-9 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300">
                <p>
                    This draft is a starting point for review by the service operator and is not legal advice.
                </p>
                <section className="space-y-2">
                    <h2 className="font-heading text-base font-bold text-ink dark:text-white">Use of the service</h2>
                    <p>
                        Use AmanPilot only for lawful purposes and only with files you are authorized to process. Do not attempt to disrupt, overload, or bypass service safeguards.
                    </p>
                </section>
                <section className="space-y-2">
                    <h2 className="font-heading text-base font-bold text-ink dark:text-white">Availability</h2>
                    <p>
                        Tools identified as available perform actual operations. Features marked Coming soon are not available. The service is provided without a service-level guarantee in this early release.
                    </p>
                </section>
                <section className="space-y-2">
                    <h2 className="font-heading text-base font-bold text-ink dark:text-white">Plans and payments</h2>
                    <p>
                        No paid plans, subscriptions, or payment processing are active. No payments are collected through this release.
                    </p>
                </section>
                <section className="space-y-2">
                    <h2 className="font-heading text-base font-bold text-ink dark:text-white">Operator details</h2>
                    <p>
                        Add the responsible legal entity, jurisdiction, contact address, liability terms, and dispute process before public launch.
                    </p>
                </section>
            </div>
        </article>
    );
}
