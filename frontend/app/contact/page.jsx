import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { Mail } from "lucide-react";
export const metadata = { title: "Contact", description: "Contact the PaperPilot team.", alternates: { canonical: "/contact" } };
export default function ContactPage() {
    return _jsxs("div", { className: "mx-auto max-w-2xl px-5 py-16", children: [_jsx("p", { className: "text-xs font-extrabold uppercase tracking-[.18em] text-brand", children: "Contact" }), _jsx("h1", { className: "mt-3 text-4xl font-black text-ink dark:text-white", children: "We\u2019d like to hear from you." }), _jsx("p", { className: "mt-4 leading-7 text-muted dark:text-slate-400", children: "For product feedback or support, email us. Please don\u2019t send confidential documents or passwords by email." }), _jsxs("a", { href: "mailto:support@paperpilot.example", className: "mt-7 inline-flex items-center gap-2 rounded-full bg-brand px-5 py-3 text-sm font-bold text-white", children: [_jsx(Mail, { size: 17 }), " support@paperpilot.example"] }), _jsx("p", { className: "mt-4 text-xs text-muted dark:text-slate-500", children: "Replace this example address with your monitored support inbox before launch." })] });
}
