import Link from "next/link";
import { ArrowRight, Check, Clock3, LockKeyhole, ShieldCheck, Sparkles, WandSparkles } from "lucide-react";
import { HomeUploader } from "@/components/HomeUploader";
import { ToolCard } from "@/components/ToolCard";
import { tools } from "@/lib/tools";

const POPULAR_SLUGS = ["merge", "compress", "pdf-to-word", "jpg-to-pdf", "split", "sign"];
const CATEGORIES = [...new Set(tools.map((tool) => tool.category))];

const FEATURES = [
  [
    "Clear and simple",
    "A focused workflow, helpful defaults, and no mysterious buttons.",
    WandSparkles,
  ],
  [
    "Private by design",
    "Files are handled in memory and sent back directly, not placed at public URLs.",
    LockKeyhole,
  ],
  [
    "Made to keep moving",
    "Useful everyday PDF tasks, in one tidy place.",
    Check,
  ],
];

const STEPS = [
  ["01", "Choose a tool", "Pick the PDF task you need from the toolkit."],
  ["02", "Add your file", "Upload a PDF or image from your device."],
  ["03", "Download the result", "Process your file and save the generated output."],
];

export default function HomePage() {
  const popular = POPULAR_SLUGS
    .map((slug) => tools.find((tool) => tool.slug === slug))
    .filter(Boolean);

  return (
    <div className="overflow-hidden bg-[var(--bg-page)] text-[var(--text-ink)]">
      <section className="relative isolate border-b border-[var(--border-subtle)] bg-[radial-gradient(ellipse_at_10%_10%,rgba(81,69,229,.13),transparent_42%),radial-gradient(ellipse_at_95%_20%,rgba(6,182,212,.12),transparent_38%),var(--bg-page)]">
        <div aria-hidden="true" className="pointer-events-none absolute -right-32 top-20 h-80 w-80 rounded-full bg-indigo-300/20 blur-3xl" />
        <div className="relative mx-auto grid max-w-7xl items-center gap-12 px-5 py-14 md:grid-cols-[.95fr_1.05fr] md:gap-10 md:py-20 lg:px-8 lg:py-24">
          <div className="relative">
            <div className="inline-flex items-center gap-2 rounded-full border border-indigo-200/80 bg-white/80 px-3.5 py-2 text-xs font-bold text-brand shadow-sm backdrop-blur dark:border-indigo-900 dark:bg-slate-900/80">
              <Sparkles size={14} /> Your PDF Tools, Made Simple.
            </div>
            <h1 className="mt-6 max-w-2xl text-4xl font-extrabold leading-[1.08] tracking-[-.045em] text-ink sm:text-5xl lg:text-[3.55rem]">
              All Your PDF Tools,
              <span className="mt-1 block bg-gradient-to-r from-brand via-indigo-600 to-secondary bg-clip-text text-transparent">
                One Simple Platform.
              </span>
            </h1>
            <p className="mt-5 max-w-xl text-lg leading-8 text-body dark:text-slate-300">
              Get everyday document tasks done with clear, easy-to-use tools. Choose what you need, add a file, and download the result.
            </p>
            <div className="mt-6 flex flex-wrap gap-x-6 gap-y-3 text-sm font-semibold text-muted">
              <span className="inline-flex items-center gap-2">
                <LockKeyhole size={16} className="text-success" /> Files handled in memory
              </span>
              <span className="inline-flex items-center gap-2">
                <Clock3 size={16} className="text-brand" /> No sign-up needed for tools
              </span>
            </div>
            <div className="mt-8 flex flex-wrap items-center gap-3">
              <Link
                href="/tools"
                className="btn-primary inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-brand to-indigo-600 px-6 py-3.5 text-sm font-bold text-white shadow-lg shadow-brand/20 transition hover:-translate-y-0.5 hover:shadow-lift"
              >
                Explore all PDF tools <ArrowRight size={16} />
              </Link>
              <Link
                href="/pricing"
                className="btn-secondary inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white/80 px-5 py-3.5 text-sm font-bold text-ink transition hover:border-brand/30 hover:bg-white dark:border-slate-700 dark:bg-slate-900 dark:text-white"
              >
                See pricing
              </Link>
            </div>
            <p className="mt-4 text-xs text-muted">The available PDF tools are free to use.</p>
          </div>

          <div className="relative mx-auto w-full max-w-xl">
            <div aria-hidden="true" className="absolute -inset-4 -z-10 rounded-[36px] bg-gradient-to-br from-indigo-200/50 via-white/20 to-cyan-200/50 blur-xl dark:from-indigo-500/10 dark:to-cyan-500/10" />
            <HomeUploader />
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-5 py-14 lg:px-8 lg:py-20">
        <div className="flex flex-wrap items-end justify-between gap-5">
          <div>
            <p className="text-xs font-extrabold uppercase tracking-[.18em] text-brand">
              Start with a favorite
            </p>
            <h2 className="mt-2 text-3xl font-extrabold tracking-tight text-ink sm:text-4xl">
              Popular PDF tools
            </h2>
          </div>
          <Link
            href="/tools"
            className="inline-flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-bold text-brand transition hover:bg-indigo-50 dark:hover:bg-slate-800"
          >
            Browse all tools <ArrowRight size={16} />
          </Link>
        </div>

        <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {popular.map((tool) => (
            <ToolCard key={tool.slug} tool={tool} />
          ))}
        </div>
      </section>

      {CATEGORIES.map((category) => (
        <section key={category} className="mx-auto max-w-7xl px-5 pb-12 lg:px-8">
          <div className="mb-5 flex items-center justify-between">
            <div>
              <p className="text-xs font-extrabold uppercase tracking-[.18em] text-brand">
                Explore by category
              </p>
              <h2 className="mt-2 text-2xl font-extrabold text-ink">
                PDF {category.toLowerCase()} tools
              </h2>
            </div>
            <Link href="/tools" className="text-sm font-bold text-brand hover:underline">
              View category
            </Link>
          </div>

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {tools
              .filter((tool) => tool.category === category)
              .slice(0, 3)
              .map((tool) => (
                <ToolCard key={tool.slug} tool={tool} />
              ))}
          </div>
        </section>
      ))}

      <section className="border-y border-[var(--border-subtle)] bg-white py-16 dark:bg-slate-900/60">
        <div className="mx-auto max-w-7xl px-5 lg:px-8">
          <div className="mx-auto max-w-2xl text-center">
            <p className="text-xs font-extrabold uppercase tracking-[.18em] text-brand">
              A calmer workflow
            </p>
            <h2 className="mt-3 text-3xl font-extrabold tracking-tight text-ink sm:text-4xl">
              Simple steps, useful tools.
            </h2>
            <p className="mt-3 text-body dark:text-slate-300">
              Focus on the document task at hand, without a complicated workflow.
            </p>
          </div>

          <div className="mt-9 grid gap-5 md:grid-cols-3">
            {FEATURES.map(([title, body, FeatureIcon]) => (
              <div
                key={title}
                className="drop-glow rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-page)] p-6 shadow-sm"
              >
                <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-[var(--bg-subtle)] text-[var(--brand)]">
                  <FeatureIcon size={20} />
                </span>
                <h3 className="mt-4 font-bold text-ink">{title}</h3>
                <p className="mt-2 text-sm leading-6 text-muted">{body}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-5 py-14 lg:px-8 lg:py-20">
        <div className="text-center">
          <p className="text-xs font-extrabold uppercase tracking-[.18em] text-brand">
            How it works
          </p>
          <h2 className="mt-3 text-3xl font-extrabold text-ink sm:text-4xl">
            Three steps. Back to your day.
          </h2>
        </div>

        <div className="mt-8 grid gap-5 md:grid-cols-3">
          {STEPS.map(([number, title, body]) => (
            <div
              key={number}
              className="rounded-2xl border border-[var(--border-subtle)] bg-white p-6 shadow-sm dark:bg-slate-900"
            >
              <span className="text-sm font-black text-brand">{number}</span>
              <h3 className="mt-3 font-bold text-ink">{title}</h3>
              <p className="mt-2 text-sm leading-6 text-muted">{body}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-5 py-8 lg:px-8 lg:py-12">
        <div className="rounded-[28px] bg-gradient-to-r from-[#3730a3] via-[#5145e5] to-[#0891b2] px-7 py-10 text-white shadow-lift md:flex md:items-center md:justify-between md:px-12">
          <div>
            <p className="text-xs font-extrabold uppercase tracking-[.18em] text-indigo-100">
              Made to be straightforward
            </p>
            <h2 className="mt-2 text-3xl font-extrabold">Free tools, no surprises.</h2>
            <p className="mt-2 max-w-xl text-sm leading-6 text-indigo-50">
              Core PDF workflows are available for free. Paid plans are not offered until billing and account features are ready.
            </p>
          </div>
          <Link
            href="/pricing"
            className="mt-6 inline-flex shrink-0 items-center gap-2 rounded-full bg-white px-5 py-3 text-sm font-bold text-brand-dark transition hover:-translate-y-0.5 hover:bg-indigo-50 md:mt-0"
          >
            View pricing <ArrowRight size={16} />
          </Link>
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-5 py-16 lg:px-8">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-xs font-extrabold uppercase tracking-[.18em] text-brand">
              Built around your workflow
            </p>
            <h2 className="mt-2 text-3xl font-extrabold text-ink">
              Practical by design
            </h2>
          </div>
          <Link href="/privacy" className="text-sm font-bold text-brand hover:underline">
            Read about privacy
          </Link>
        </div>

        <div className="mt-7 grid gap-4 md:grid-cols-3">
          <article className="rounded-2xl border border-[var(--border-subtle)] bg-white p-6 dark:bg-slate-900">
            <ShieldCheck className="text-success" size={22} />
            <h3 className="mt-4 font-bold text-ink">Files stay in your flow</h3>
            <p className="mt-2 text-sm leading-6 text-muted">Files are processed in memory and results are returned directly to your browser.</p>
          </article>
          <article className="rounded-2xl border border-[var(--border-subtle)] bg-white p-6 dark:bg-slate-900">
            <Clock3 className="text-brand" size={22} />
            <h3 className="mt-4 font-bold text-ink">No account needed</h3>
            <p className="mt-2 text-sm leading-6 text-muted">Available PDF tools can be used without creating an account.</p>
          </article>
          <article className="rounded-2xl border border-[var(--border-subtle)] bg-white p-6 dark:bg-slate-900">
            <Check className="text-secondary" size={22} />
            <h3 className="mt-4 font-bold text-ink">Clear availability</h3>
            <p className="mt-2 text-sm leading-6 text-muted">Tools marked available are ready to use; upcoming tools are labeled clearly.</p>
          </article>
        </div>
      </section>
    </div>
  );
}