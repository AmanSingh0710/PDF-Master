import Link from "next/link";
import { Mail } from "lucide-react";
export const metadata = { title: "Contact", description: "Contact the AmanPilot team.", alternates: { canonical: "/contact" } };

export default function ContactPage() {
    return (
        <div className="mx-auto max-w-7xl px-5 py-14 lg:px-8 lg:py-20">
            <section className="grid overflow-hidden rounded-[30px] border border-slate-200/80 bg-white shadow-card md:grid-cols-[.8fr_1.2fr] dark:border-slate-800 dark:bg-slate-900">
                <div className="bg-gradient-to-br from-brand to-indigo-700 p-8 text-white sm:p-10">
                    <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-white/15">
                        <Mail size={22} />
                    </span>
                    <p className="mt-7 text-xs font-bold uppercase tracking-[.16em] text-indigo-100">
                        Contact AmanPilot
                    </p>
                    <h1 className="mt-3 font-heading text-3xl font-extrabold leading-tight sm:text-4xl">
                        We’d like to hear from you.
                    </h1>
                </div>
                <div className="p-8 sm:p-10">
                    <h2 className="font-heading text-xl font-bold text-ink dark:text-white">
                        How can we help?
                    </h2>
                    <p className="mt-3 max-w-lg text-sm leading-7 text-body dark:text-slate-300">
                        For product feedback or support, email us. Please don’t send confidential documents or passwords by email.
                    </p>
                    <a
                        href="mailto:support@amanpilot.example"
                        className="mt-7 inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-brand to-indigo-600 px-5 py-3 text-sm font-bold text-white shadow-md shadow-brand/20 transition hover:-translate-y-0.5 hover:shadow-lg"
                    >
                        <Mail size={17} /> support@amanpilot.example
                    </a>
                    <p className="mt-4 text-xs leading-5 text-muted">
                        Replace this example address with your monitored support inbox before launch.
                    </p>
                    <Link href="/faq" className="mt-6 inline-flex text-sm font-bold text-brand hover:underline">
                        Visit the help center
                    </Link>
                </div>
            </section>
        </div>
    );
}
