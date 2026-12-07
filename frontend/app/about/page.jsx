import Link from "next/link";
import { ArrowRight, ShieldCheck, Zap, Eye, Sparkles } from "lucide-react";

export const metadata = {
  title: "About PaperPilot",
  description: "Learn about the mission, values, and privacy-first approach behind the PaperPilot PDF toolkit.",
  alternates: { canonical: "/about" },
};

const VALUES = [
  {
    icon: Zap,
    title: "Built for Speed",
    description:
      "No bloated software downloads or multi-step wizards. Upload your file, run the tool, and get back to your day in seconds.",
  },
  {
    icon: ShieldCheck,
    title: "Privacy by Design",
    description:
      "Your documents are yours. Files are processed in memory and returned directly to your browser—never stored on public URLs or mined for data.",
  },
  {
    icon: Eye,
    title: "Honest & Transparent",
    description:
      "We build each tool as a real, reliable workflow and label upcoming features plainly. No fake buttons, no hidden paywalls, and no surprises.",
  },
];

export default function AboutPage() {
  return (
    <div className="bg-[var(--bg-page)] text-[var(--text-ink)]">
      {/* Header Section */}
      <section className="border-b border-[var(--border-subtle)] bg-[radial-gradient(ellipse_at_top,rgba(79,70,229,0.08)_0,transparent_60%)]">
        <div className="mx-auto max-w-4xl px-5 py-16 text-center md:py-24 lg:px-8">
          <div className="inline-flex items-center gap-2 rounded-full border border-indigo-200 bg-[var(--bg-surface)] px-3.5 py-1.5 text-xs font-bold text-[var(--brand)] shadow-sm dark:border-indigo-900">
            <Sparkles size={14} /> About Amanpilot
          </div>
          <h1 className="mt-6 text-4xl font-black tracking-tight text-[var(--text-ink)] sm:text-5xl">
            Documents shouldn’t slow you down.
          </h1>
          <p className="mx-auto mt-5 max-w-2xl text-lg leading-8 text-[var(--text-muted)]">
            Amanpilot is an independent software project built around a simple belief: everyday PDF tasks should be fast, intuitive, and respectful of your privacy.
          </p>
        </div>
      </section>

      {/* Our Story Section */}
      <section className="mx-auto max-w-3xl px-5 py-16 lg:px-8">
        <div className="space-y-6 text-base leading-8 text-[var(--text-muted)]">
          <h2 className="text-2xl font-black tracking-tight text-[var(--text-ink)] sm:text-3xl">
            Why we built Amanpilot
          </h2>
          <p>
            Most document tools today feel stuck between two extremes: heavy desktop suites that take minutes just to open, or cluttered websites buried under intrusive ads, forced sign-ups, and confusing paywalls just to merge two files.
          </p>
          <p>
            We created Amanpilot to be the quiet, reliable alternative. Whether you are combining invoices, splitting a large report, rotating a scanned contract, or converting images into a clean PDF, our goal is to give you a focused workspace that gets the job done without friction.
          </p>
        </div>
      </section>

      {/* Core Values Grid */}
      <section className="border-y border-[var(--border-subtle)] bg-[var(--bg-surface)] py-16">
        <div className="mx-auto max-w-5xl px-5 lg:px-8">
          <div className="text-center">
            <p className="text-xs font-extrabold uppercase tracking-[.18em] text-[var(--brand)]">
              How we work
            </p>
            <h2 className="mt-2 text-3xl font-black tracking-tight text-[var(--text-ink)]">
              Our core principles
            </h2>
          </div>

          <div className="mt-10 grid gap-6 md:grid-cols-3">
            {VALUES.map(({ icon: Icon, title, description }) => (
              <div
                key={title}
                className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-page)] p-6"
              >
                <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[var(--bg-subtle)] text-[var(--brand)]">
                  <Icon size={20} />
                </div>
                <h3 className="mt-4 text-lg font-bold text-[var(--text-ink)]">{title}</h3>
                <p className="mt-2 text-sm leading-6 text-[var(--text-muted)]">{description}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Honest Roadmap / Bottom CTA */}
      <section className="mx-auto max-w-3xl px-5 py-16 lg:px-8">
        <div className="space-y-5 text-base leading-8 text-[var(--text-muted)]">
          <h2 className="text-2xl font-black tracking-tight text-[var(--text-ink)]">
            A work in progress, with honest labels
          </h2>
          <p>
            We treat software craftsmanship seriously. Every active tool on Amanpilot is engineered as a real, tested workflow—and anything still in development is clearly marked as coming soon. We don’t pretend an unfinished conversion is ready, and we never charge for features that aren’t built yet.
          </p>
        </div>

        <div className="mt-10 flex flex-wrap items-center gap-4">
          <Link
            href="/tools"
            className="btn-primary inline-flex items-center gap-2 rounded-xl px-6 py-3 text-sm font-bold shadow-sm"
          >
            Explore all tools <ArrowRight size={16} />
          </Link>
          <Link
            href="/faq"
            className="btn-secondary inline-flex items-center gap-2 rounded-xl px-6 py-3 text-sm font-bold"
          >
            Visit the help center
          </Link>
        </div>
      </section>
    </div>
  );
}