import Link from "next/link";
import { ArrowUpRight } from "lucide-react";

export function ToolCard({ tool }) {
    const Icon = tool.icon;

    return (
        <Link
            href={`/tools/${tool.slug}`}
            className="drop-glow group relative flex min-h-48 flex-col rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm transition-all duration-200 hover:border-brand/30 hover:shadow-lift dark:border-slate-800 dark:bg-slate-900"
        >
            <div className="flex items-start justify-between gap-3">
                <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-indigo-50 to-cyan-50 text-brand transition duration-200 group-hover:scale-105 group-hover:from-brand group-hover:to-indigo-600 group-hover:text-white dark:from-slate-800 dark:to-slate-800">
                    <Icon size={21} strokeWidth={1.9} />
                </span>

                <span className="rounded-full border border-indigo-100 bg-indigo-50/80 px-2.5 py-1 text-[10px] font-bold uppercase tracking-[.08em] text-indigo-700 dark:border-indigo-900 dark:bg-indigo-950/50 dark:text-indigo-300">
                    {tool.category}
                </span>
            </div>

            <div className="mt-4 flex items-start justify-between gap-3">
                <div>
                    <h3 className="font-heading text-base font-bold text-ink dark:text-white">
                        {tool.name}
                    </h3>
                    {!tool.enabled && (
                        <span className="mt-2 inline-flex rounded-full bg-slate-100 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wide text-slate-500 dark:bg-slate-800 dark:text-slate-400">
                            Coming soon
                        </span>
                    )}
                </div>
                {tool.enabled && (
                    <ArrowUpRight
                        size={17}
                        className="mt-0.5 shrink-0 text-slate-300 transition duration-200 group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-brand"
                    />
                )}
            </div>

            <p className="mt-2 text-sm leading-6 text-muted dark:text-slate-400">
                {tool.description}
            </p>
        </Link>
    );
}