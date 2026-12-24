import { notFound } from "next/navigation";
import Link from "next/link";
import { ArrowLeft, ShieldCheck, Sparkles } from "lucide-react";
import { ToolRunner } from "@/components/ToolRunner";
import { getTool, tools } from "@/lib/tools";
export function generateStaticParams() {
    return tools.map((tool) => ({ slug: tool.slug }));
}

export async function generateMetadata({ params }) {
    const { slug } = await params;
    const tool = getTool(slug);
    return tool ? {
        title: tool.name,
        description: `${tool.description} AmanPilot processes files privately.`,
        alternates: { canonical: `/tools/${slug}` },
    } : {};
}

export default async function ToolPage({ params }) {
    const { slug } = await params;
    const tool = getTool(slug);
    if (!tool)
        notFound();
    const Icon = tool.icon;
    return (
        <div className="min-h-[70vh] bg-[var(--bg-page)]">
            <section className="border-b border-[var(--border-subtle)] bg-[radial-gradient(ellipse_at_50%_0%,rgba(81,69,229,.12),transparent_55%),linear-gradient(180deg,rgba(255,255,255,.62),transparent)] dark:bg-[radial-gradient(ellipse_at_50%_0%,rgba(81,69,229,.15),transparent_55%)]">
                <div className="mx-auto max-w-5xl px-5 pb-10 pt-8 lg:px-8 lg:pb-12">
                    <Link
                        href="/tools"
                        className="inline-flex items-center gap-2 rounded-full px-3 py-2 text-sm font-semibold text-muted transition hover:bg-white hover:text-brand dark:hover:bg-slate-900"
                    >
                        <ArrowLeft size={16} /> All PDF tools
                    </Link>
                    <div className="mx-auto mt-7 max-w-3xl text-center">
                        <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-indigo-50 to-cyan-50 text-brand shadow-sm dark:from-slate-800 dark:to-slate-800">
                            <Icon size={25} strokeWidth={1.8} />
                        </span>
                        <p className="mt-4 inline-flex items-center gap-1.5 rounded-full bg-white/80 px-3 py-1 text-[11px] font-bold uppercase tracking-[.12em] text-brand dark:bg-slate-900">
                            <Sparkles size={12} /> {tool.category}
                        </p>
                        <h1 className="mt-3 font-heading text-3xl font-extrabold tracking-tight text-ink sm:text-4xl">
                            {tool.name}
                        </h1>
                        <p className="mx-auto mt-3 max-w-xl text-base leading-7 text-body dark:text-slate-300">
                            {tool.description}
                        </p>
                    </div>
                </div>
            </section>
            <div className="mx-auto max-w-4xl px-5 py-8 lg:px-8 lg:py-12">
                <ToolRunner
                    tool={{
                        slug: tool.slug,
                        name: tool.name,
                        description: tool.description,
                        enabled: tool.enabled,
                        accepts: tool.accepts,
                    }}
                />
                <p className="mt-5 flex items-center justify-center gap-2 text-xs text-muted">
                    <ShieldCheck size={15} className="text-success" />
                    Uploaded files are processed by the API and returned directly; no public file links are created.
                </p>
            </div>
        </div>
    );
}
