import Link from "next/link";
import { Check, CircleHelp, Sparkles } from "lucide-react";
export const metadata = { title: "Pricing", description: "See the current AmanPilot plan and upcoming subscription options.", alternates: { canonical: "/pricing" } };

export default function PricingPage() {
    const included = [
        "Available PDF tools",
        "No account required",
        "Private in-memory processing",
        "25 MB maximum upload per file",
    ];

    return (
        <div className="mx-auto max-w-6xl px-5 py-14 lg:px-8 lg:py-20">
            <header className="mx-auto max-w-2xl text-center">
                <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-indigo-50 text-brand dark:bg-slate-800">
                    <Sparkles size={21} />
                </span>
                <p className="mt-5 text-xs font-extrabold uppercase tracking-[.18em] text-brand">
                    Simple today
                </p>
                <h1 className="mt-2 font-heading text-4xl font-extrabold tracking-tight text-ink sm:text-5xl">
                    Straightforward pricing
                </h1>
                <p className="mx-auto mt-4 max-w-xl text-base leading-7 text-body dark:text-slate-300">
                    The available tools are free to use. We’ll publish paid plans only when subscriptions are ready.
                </p>
            </header>

            <section className="mx-auto mt-10 max-w-lg overflow-hidden rounded-3xl border border-indigo-100 bg-white shadow-card dark:border-slate-700 dark:bg-slate-900">
                <div className="h-1.5 bg-gradient-to-r from-brand via-indigo-500 to-secondary" />
                <div className="p-7 sm:p-9">
                    <div className="flex items-start justify-between gap-4">
                        <div>
                            <h2 className="font-heading text-xl font-extrabold text-ink dark:text-white">Free</h2>
                            <p className="mt-1 text-sm text-muted">For everyday document tasks</p>
                        </div>
                        <span className="rounded-full bg-green-50 px-3 py-1 text-xs font-bold text-success dark:bg-green-950 dark:text-green-300">
                            Available
                        </span>
                    </div>
                    <p className="mt-7 font-heading text-5xl font-extrabold tracking-tight text-ink dark:text-white">
                        $0 <span className="text-base font-semibold text-muted">/ forever</span>
                    </p>
                    <ul className="mt-7 space-y-4 text-sm text-body dark:text-slate-300">
                        {included.map((item) => (
                            <li key={item} className="flex items-center gap-3">
                                <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-green-50 text-success dark:bg-green-950">
                                    <Check size={13} strokeWidth={3} />
                                </span>
                                {item}
                            </li>
                        ))}
                    </ul>
                    <Link
                        href="/tools"
                        className="mt-8 flex items-center justify-center rounded-xl bg-gradient-to-r from-brand to-indigo-600 px-5 py-3.5 text-sm font-bold text-white shadow-md shadow-brand/20 transition hover:-translate-y-0.5 hover:shadow-lg"
                    >
                        Browse free tools
                    </Link>
                </div>
            </section>
            <p className="mx-auto mt-6 flex max-w-lg items-start gap-2 text-center text-sm leading-6 text-muted">
                <CircleHelp size={17} className="mt-1 shrink-0" />
                Premium plans and billing are not yet available. No payment is collected on this site.
            </p>
        </div>
    );
}
