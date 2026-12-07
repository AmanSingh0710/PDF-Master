import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { AuthForm } from "@/components/AuthForm";
export const metadata = { title: "Create an account", robots: { index: false } };
export default function RegisterPage() {
    return _jsx("div", { className: "mx-auto max-w-md px-5 py-16", children: _jsxs("div", { className: "rounded-3xl border border-slate-200 bg-white p-7 shadow-card dark:border-slate-800 dark:bg-slate-900 sm:p-9", children: [_jsx("p", { className: "text-xs font-extrabold uppercase tracking-[.18em] text-brand", children: "A simpler workflow" }), _jsx("h1", { className: "mt-2 text-3xl font-black text-ink dark:text-white", children: "Create your account" }), _jsx("p", { className: "mt-2 text-sm text-muted dark:text-slate-400", children: "Account features are in early development. PDF tools remain available without signing up." }), _jsx(AuthForm, { mode: "register" })] }) });
}
