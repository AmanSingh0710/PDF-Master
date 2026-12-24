import Link from "next/link";
import { ArrowRight, Check, Clock3, LockKeyhole, Sparkles, WandSparkles } from "lucide-react";
import { HomeUploader } from "@/components/HomeUploader";
import { ToolCard } from "@/components/ToolCard";
import { tools } from "@/lib/tools";

const POPULAR_SLUGS = ["merge", "compress", "pdf-to-word", "jpg-to-pdf", "split", "sign"];
const CATEGORIES = ["Convert", "Edit", "Organize"];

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

const FAQS = [
  ["Do I need an account?", "No, the available PDF tools work without registration."],
  [
    "Are my documents stored online?",
    "Files are handled in memory and the generated result is returned directly to your browser.",
  ],
  [
    "Are all tools ready to use?",
    "Only tools marked as available accept files; upcoming tools are clearly labeled.",
  ],
];

export default function HomePage() {
  const popular = POPULAR_SLUGS
    .map((slug) => tools.find((tool) => tool.slug === slug))
    .filter(Boolean);

  return (
    <div className="bg-[var(--bg-page)] text-[var(--text-ink)]">
      <section className="relative overflow-hidden border-b border-[var(--border-subtle)] bg-[radial-gradient(ellipse_at_18%_10%,rgba(79,70,229,0.12)_0,transparent_45%),radial-gradient(ellipse_at_90%_25%,rgba(14,165,233,0.10)_0,transparent_40%),var(--bg-page)]">
        <div className="mx-auto grid max-w-7xl items-center gap-12 px-5 py-16 md:grid-cols-[1.03fr_.97fr] md:py-24 lg:px-8">
          <div className="relative">
            <div className="inline-flex items-center gap-2 rounded-full border border-indigo-200 bg-[var(--bg-surface)] px-3.5 py-2 text-xs font-bold text-[var(--brand)] shadow-sm dark:border-indigo-900">
              <Sparkles size={14} /> Your PDF Tools, Made Simple.
            </div>
            <h1 className="mt-6 max-w-xl text-5xl font-black leading-[1.06] tracking-[-.045em] text-[var(--text-ink)] sm:text-6xl">
              Your PDFs, <span className="text-[var(--brand)]">moving</span> right along.
            </h1>
            <p className="mt-5 max-w-lg text-lg leading-8 text-[var(--text-muted)]">
              Thoughtful tools for the document tasks that slow you down. Simple to use, private by design.
            </p>
            <div className="mt-7 flex flex-wrap gap-x-6 gap-y-3 text-sm font-semibold text-[var(--text-muted)]">
              <span className="inline-flex items-center gap-2">
                <LockKeyhole size={16} className="text-emerald-600 dark:text-emerald-400" /> Private processing
              </span>
              <span className="inline-flex items-center gap-2">
                <Clock3 size={16} className="text-[var(--brand)]" /> No sign-up needed
              </span>
            </div>
            <div className="mt-8 flex flex-wrap items-center gap-3">
              <Link
                href="/tools"
                className="btn-primary inline-flex items-center gap-2 rounded-xl px-5 py-3 text-sm font-bold shadow-sm"
              >
                Explore all tools <ArrowRight size={16} />
              </Link>
              <Link
                href="/pricing"
                className="btn-secondary inline-flex items-center gap-2 rounded-xl px-5 py-3 text-sm font-bold"
              >
                View plans
              </Link>
            </div>
          </div>

          <div className="relative">
            <HomeUploader />
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-5 py-16 lg:px-8">
        <div className="flex flex-wrap items-end justify-between gap-5">
          <div>
            <p className="text-xs font-extrabold uppercase tracking-[.18em] text-[var(--brand)]">
              Popular tools
            </p>
            <h2 className="mt-2 text-3xl font-black tracking-tight text-[var(--text-ink)]">
              A good place to start
            </h2>
          </div>
          <Link
            href="/tools"
            className="btn-secondary inline-flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-bold"
          >
            See all tools <ArrowRight size={16} />
          </Link>
        </div>

        <div className="mt-7 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {popular.map((tool) => (
            <ToolCard key={tool.slug} tool={tool} />
          ))}
        </div>
      </section>

      {CATEGORIES.map((category) => (
        <section key={category} className="mx-auto max-w-7xl px-5 pb-14 lg:px-8">
          <div className="mb-5 flex items-center justify-between">
            <div>
              <p className="text-xs font-extrabold uppercase tracking-[.18em] text-[var(--brand)]">
                Find your flow
              </p>
              <h2 className="mt-2 text-2xl font-black text-[var(--text-ink)]">
                PDF {category.toLowerCase()} tools
              </h2>
            </div>
            <Link href="/tools" className="text-sm font-bold text-[var(--brand)] hover:underline">
              Browse all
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

      <section className="border-y border-[var(--border-subtle)] bg-[var(--bg-surface)] py-16">
        <div className="mx-auto max-w-7xl px-5 lg:px-8">
          <div className="mx-auto max-w-2xl text-center">
            <p className="text-xs font-extrabold uppercase tracking-[.18em] text-[var(--brand)]">
              Made for real life
            </p>
            <h2 className="mt-3 text-3xl font-black tracking-tight text-[var(--text-ink)]">
              Less fuss. More done.
            </h2>
            <p className="mt-3 text-[var(--text-muted)]">
              We keep the experience focused on what matters: getting your document task finished.
            </p>
          </div>

          <div className="mt-9 grid gap-5 md:grid-cols-3">
            {FEATURES.map(([title, body, FeatureIcon]) => (
              <div
                key={title}
                className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-page)] p-6"
              >
                <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-[var(--bg-subtle)] text-[var(--brand)]">
                  <FeatureIcon size={20} />
                </span>
                <h3 className="mt-4 font-bold text-[var(--text-ink)]">{title}</h3>
                <p className="mt-2 text-sm leading-6 text-[var(--text-muted)]">{body}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-5 py-16 lg:px-8">
        <div className="text-center">
          <p className="text-xs font-extrabold uppercase tracking-[.18em] text-[var(--brand)]">
            How it works
          </p>
          <h2 className="mt-3 text-3xl font-black text-[var(--text-ink)]">
            Three steps. Back to your day.
          </h2>
        </div>

        <div className="mt-8 grid gap-5 md:grid-cols-3">
          {STEPS.map(([number, title, body]) => (
            <div
              key={number}
              className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6"
            >
              <span className="text-sm font-black text-[var(--brand)]">{number}</span>
              <h3 className="mt-3 font-bold text-[var(--text-ink)]">{title}</h3>
              <p className="mt-2 text-sm leading-6 text-[var(--text-muted)]">{body}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-5 py-16 lg:px-8">
        <div className="rounded-[28px] bg-gradient-to-r from-[#4338ca] to-[#4f46e5] px-7 py-10 text-white shadow-sm md:flex md:items-center md:justify-between md:px-12">
          <div>
            <p className="text-xs font-extrabold uppercase tracking-[.18em] text-indigo-200">
              A clear plan
            </p>
            <h2 className="mt-2 text-3xl font-black">Useful tools. No surprises.</h2>
            <p className="mt-2 max-w-xl text-sm leading-6 text-indigo-100">
              Core PDF workflows are available for free. Paid plans are not offered until billing and account features are ready.
            </p>
          </div>
          <Link
            href="/pricing"
            className="mt-6 inline-flex shrink-0 items-center gap-2 rounded-full bg-white px-5 py-3 text-sm font-bold text-[#4338ca] hover:bg-indigo-50 md:mt-0"
          >
            View pricing <ArrowRight size={16} />
          </Link>
        </div>
      </section>

      <section className="mx-auto max-w-3xl px-5 pb-16 lg:px-8">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-xs font-extrabold uppercase tracking-[.18em] text-[var(--brand)]">
              Quick answers
            </p>
            <h2 className="mt-2 text-3xl font-black text-[var(--text-ink)]">
              A few things you might wonder
            </h2>
          </div>
          <Link href="/faq" className="text-sm font-bold text-[var(--brand)] hover:underline">
            Visit the help center
          </Link>
        </div>

        <div className="mt-5 divide-y divide-[var(--border-subtle)]">
          {FAQS.map(([question, answer]) => (
            <div key={question} className="py-4">
              <h3 className="font-bold text-[var(--text-ink)]">{question}</h3>
              <p className="mt-1.5 text-sm leading-6 text-[var(--text-muted)]">{answer}</p>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}