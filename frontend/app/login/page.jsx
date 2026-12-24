import { AuthForm } from "@/components/AuthForm";
export const metadata = { title: "Log in", robots: { index: false } };

export default function LoginPage() {
    return (
        <div className="relative overflow-hidden px-5 py-16 sm:py-20">
            <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 top-0 -z-10 h-80 bg-[radial-gradient(ellipse_at_top,rgba(81,69,229,.13),transparent_68%)]" />
            <section className="mx-auto max-w-md rounded-3xl border border-slate-200/80 bg-white p-7 shadow-card sm:p-9 dark:border-slate-800 dark:bg-slate-900">
                <p className="text-xs font-extrabold uppercase tracking-[.18em] text-brand">
                    Welcome back
                </p>
                <h1 className="mt-2 font-heading text-3xl font-extrabold text-ink dark:text-white">
                    Log in to AmanPilot
                </h1>
                <p className="mt-2 text-sm leading-6 text-muted dark:text-slate-400">
                    Your free account, when you need it.
                </p>
                <AuthForm mode="login" />
            </section>
        </div>
    );
}
