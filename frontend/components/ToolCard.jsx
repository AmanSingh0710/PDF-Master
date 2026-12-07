import Link from "next/link";
import { ArrowUpRight } from "lucide-react";

export function ToolCard({ tool }) {
    const Icon = tool.icon;

    return (
        <Link
            href={`/tools/${tool.slug}`}
            className="drop-glow group relative rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900"
        >
            <div className="flex items-start justify-between">
                <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-violet-50 text-brand group-hover:bg-brand group-hover:text-white dark:bg-slate-800">
                    <Icon size={20} />
                </span>

                {!tool.enabled && (
                    <span className="rounded-full bg-slate-100 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wide text-slate-500 dark:bg-slate-800 dark:text-slate-400">
                        Coming soon
                    </span>
                )}

                {tool.enabled && (
                    <ArrowUpRight
                        size={17}
                        className="text-slate-300 group-hover:text-brand"
                    />
                )}
            </div>

            <h3 className="mt-4 font-bold text-ink dark:text-white">
                {tool.name}
            </h3>

            <p className="mt-1.5 text-sm leading-5 text-muted dark:text-slate-400">
                {tool.description}
            </p>
        </Link>
    );
}