import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
export const metadata = { title: "Frequently asked questions", alternates: { canonical: "/faq" } };
const questions = [
    ["Are these PDF conversions real?", "Available operations are performed by the backend and return generated files. Tools marked Coming soon do not accept or process uploads."],
    ["Are my files stored?", "The current processing API keeps uploads in memory for the request and responds with the result. It does not create public file URLs or save file contents to a database."],
    ["What is the upload limit?", "The default maximum is 25 MB per file, configurable on the backend."],
    ["Can I use the tools without an account?", "Yes. The supported PDF tools do not require registration."],
    ["Are premium plans or payments available?", "No. Billing is not enabled and no payments are collected."],
];
export default function FaqPage() {
    return _jsxs("div", { className: "mx-auto max-w-3xl px-5 py-16", children: [_jsx("p", { className: "text-xs font-extrabold uppercase tracking-[.18em] text-brand", children: "Help center" }), _jsx("h1", { className: "mt-3 text-4xl font-black text-ink dark:text-white", children: "Frequently asked questions" }), _jsx("div", { className: "mt-8 divide-y divide-slate-200 dark:divide-slate-800", children: questions.map(([question, answer]) => _jsxs("section", { className: "py-5", children: [_jsx("h2", { className: "font-bold text-ink dark:text-white", children: question }), _jsx("p", { className: "mt-2 text-sm leading-6 text-muted dark:text-slate-400", children: answer })] }, question)) })] });
}
