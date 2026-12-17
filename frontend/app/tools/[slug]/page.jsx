import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { notFound } from "next/navigation";
import Link from "next/link";
import { ArrowLeft, ShieldCheck } from "lucide-react";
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
        description: `${tool.description} PaperPilot processes files privately.`,
        alternates: { canonical: `/tools/${slug}` },
    } : {};
}
export default async function ToolPage({ params }) {
    const { slug } = await params;
    const tool = getTool(slug);
    if (!tool)
        notFound();
    const Icon = tool.icon;
    return _jsxs("div", { className: "mx-auto max-w-5xl px-5 py-10 lg:px-8", children: [_jsxs(Link, { href: "/tools", className: "inline-flex items-center gap-2 text-sm font-semibold text-muted hover:text-brand", children: [_jsx(ArrowLeft, { size: 16 }), " All tools"] }), _jsxs("div", { className: "mx-auto mt-8 max-w-3xl", children: [_jsxs("div", { className: "text-center", children: [_jsx("span", { className: "mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-violet-50 text-brand dark:bg-slate-800", children: _jsx(Icon, { size: 25 }) }), _jsx("h1", { className: "mt-4 text-3xl font-black tracking-tight text-ink dark:text-white", children: tool.name }), _jsx("p", { className: "mx-auto mt-2 max-w-xl text-muted dark:text-slate-400", children: tool.description })] }), _jsx("div", { className: "mt-8", children: _jsx(ToolRunner, { tool: { slug: tool.slug, name: tool.name, description: tool.description, enabled: tool.enabled, accepts: tool.accepts } }) }), _jsxs("p", { className: "mt-5 flex justify-center gap-2 text-xs text-muted dark:text-slate-500", children: [_jsx(ShieldCheck, { size: 15, className: "text-emerald-500" }), " Uploaded files are processed by the API and returned directly; no public file links are created."] })] })] });
}
