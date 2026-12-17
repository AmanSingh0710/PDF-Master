import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { ToolCard } from "@/components/ToolCard";
import { tools } from "@/lib/tools";
export const metadata = { title: "All PDF tools", description: "Browse the PaperPilot collection of PDF tools.", alternates: { canonical: "/tools" } };
export default function ToolsPage() {
    const categories = [...new Set(tools.map((tool) => tool.category))];
    return _jsxs("div", { className: "mx-auto max-w-7xl px-5 py-14 lg:px-8", children: [_jsx("p", { className: "text-xs font-extrabold uppercase tracking-[.18em] text-brand", children: "The toolkit" }), _jsx("h1", { className: "mt-2 text-4xl font-black tracking-tight text-ink dark:text-white", children: "All PDF tools" }), _jsx("p", { className: "mt-3 max-w-2xl text-muted dark:text-slate-400", children: "Pick a task and we\u2019ll take it from there. Available tools are ready to use; upcoming tools are clearly marked." }), _jsx("div", { className: "mt-10 space-y-11", children: categories.map((category) => _jsxs("section", { children: [_jsx("h2", { className: "mb-4 text-xl font-extrabold text-ink dark:text-white", children: category }), _jsx("div", { className: "grid gap-4 sm:grid-cols-2 lg:grid-cols-3", children: tools.filter((tool) => tool.category === category).map((tool) => _jsx(ToolCard, { tool: tool }, tool.slug)) })] }, category)) })] });
}
