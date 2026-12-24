import { ToolCard } from "@/components/ToolCard";
import { tools } from "@/lib/tools";
export const metadata = {
    title: "All PDF tools",
    description: "Browse all 25 AmanPilot PDF tools by category.",
    alternates: { canonical: "/tools" },
};

export default function ToolsPage() {
    const categories = [...new Set(tools.map((tool) => tool.category))];
    return (
        <div className="min-h-[65vh] bg-[var(--bg-page)]">
            <section className="border-b border-[var(--border-subtle)] bg-[radial-gradient(ellipse_at_80%_0%,rgba(6,182,212,.10),transparent_38%),linear-gradient(180deg,rgba(81,69,229,.06),transparent)]">
                <div className="mx-auto max-w-7xl px-5 py-14 lg:px-8 lg:py-16">
                    <p className="text-xs font-extrabold uppercase tracking-[.18em] text-brand">
                        The AmanPilot toolkit
                    </p>
                    <div className="mt-3 flex flex-wrap items-end justify-between gap-5">
                        <div>
                            <h1 className="text-4xl font-extrabold tracking-tight text-ink sm:text-5xl">
                                All PDF tools
                            </h1>
                            <p className="mt-4 max-w-2xl text-base leading-7 text-body dark:text-slate-300">
                                Pick a task and we’ll take it from there. Available tools are ready to use; upcoming tools are clearly marked.
                            </p>
                        </div>
                        <span className="rounded-full border border-indigo-100 bg-white/80 px-4 py-2 text-sm font-bold text-brand shadow-sm dark:border-slate-700 dark:bg-slate-900">
                            {tools.length} tools · {categories.length} categories
                        </span>
                    </div>
                    <nav aria-label="Tool categories" className="mt-7 flex flex-wrap gap-2">
                        {categories.map((category) => (
                            <a
                                key={category}
                                href={`#${category.toLowerCase()}`}
                                className="rounded-full border border-slate-200 bg-white/80 px-4 py-2 text-sm font-semibold text-slate-700 transition hover:border-brand/40 hover:text-brand dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
                            >
                                {category}
                            </a>
                        ))}
                    </nav>
                </div>
            </section>

            <div className="mx-auto max-w-7xl space-y-12 px-5 py-12 lg:px-8 lg:py-16">
                {categories.map((category) => (
                    <section key={category} id={category.toLowerCase()} className="scroll-mt-28">
                        <div className="mb-5 flex items-center justify-between gap-4">
                            <div>
                                <h2 className="font-heading text-2xl font-extrabold text-ink">
                                    {category}
                                </h2>
                                <p className="mt-1 text-sm text-muted">
                                    {tools.filter((tool) => tool.category === category).length} tools
                                </p>
                            </div>
                            <span className="h-px flex-1 bg-[var(--border-subtle)]" />
                        </div>
                        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                            {tools
                                .filter((tool) => tool.category === category)
                                .map((tool) => (
                                    <ToolCard key={tool.slug} tool={tool} />
                                ))}
                        </div>
                    </section>
                ))}
            </div>
        </div>
    );
}
