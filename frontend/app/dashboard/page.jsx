"use client";
import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { LoaderCircle, LogOut, UserRound } from "lucide-react";
import { API_URL } from "@/lib/api";
export default function DashboardPage() {
    const [user, setUser] = useState(null);
    const [error, setError] = useState("");
    const [loading, setLoading] = useState(true);
    const router = useRouter();
    useEffect(() => {
        fetch(`${API_URL}/api/auth/me`, { credentials: "include" })
            .then(async (response) => {
            if (!response.ok)
                throw new Error("Please log in to view your account.");
            const payload = await response.json();
            setUser(payload.user);
        })
            .catch((caught) => setError(caught instanceof Error ? caught.message : "Couldn't load your account."))
            .finally(() => setLoading(false));
    }, []);
    async function logout() {
        await fetch(`${API_URL}/api/auth/logout`, { method: "POST", credentials: "include" });
        router.push("/");
        router.refresh();
    }
    return _jsxs("div", { className: "mx-auto max-w-4xl px-5 py-14", children: [_jsx("p", { className: "text-xs font-extrabold uppercase tracking-[.18em] text-brand", children: "Your account" }), _jsx("h1", { className: "mt-2 text-3xl font-black text-ink dark:text-white", children: "Dashboard" }), _jsx("div", { className: "mt-7 rounded-3xl border border-slate-200 bg-white p-7 shadow-card dark:border-slate-800 dark:bg-slate-900", children: loading ? _jsxs("div", { className: "flex items-center gap-2 text-sm text-muted", children: [_jsx(LoaderCircle, { className: "animate-spin", size: 18 }), " Loading account\u2026"] }) : error ? _jsxs("div", { children: [_jsx("p", { role: "alert", className: "text-sm text-rose-600", children: error }), _jsx(Link, { className: "mt-4 inline-block font-bold text-brand", href: "/login", children: "Log in" })] }) : user && _jsxs("div", { className: "flex flex-col justify-between gap-6 sm:flex-row sm:items-center", children: [_jsxs("div", { className: "flex items-center gap-4", children: [_jsx("span", { className: "flex h-12 w-12 items-center justify-center rounded-full bg-violet-50 text-brand dark:bg-slate-800", children: _jsx(UserRound, {}) }), _jsxs("div", { children: [_jsx("h2", { className: "font-bold text-ink dark:text-white", children: user.name }), _jsx("p", { className: "text-sm text-muted dark:text-slate-400", children: user.email }), _jsxs("p", { className: "mt-2 text-xs font-bold uppercase tracking-wider text-brand", children: [user.plan, " plan"] })] })] }), _jsxs("button", { onClick: logout, className: "inline-flex items-center gap-2 self-start rounded-full border border-slate-200 px-4 py-2.5 text-sm font-bold text-ink dark:border-slate-700 dark:text-white", children: [_jsx(LogOut, { size: 16 }), " Log out"] })] }) }), _jsxs("div", { className: "mt-6 rounded-2xl bg-mist p-6 dark:bg-slate-900/70", children: [_jsx("h2", { className: "font-bold text-ink dark:text-white", children: "Your processing history" }), _jsx("p", { className: "mt-2 text-sm leading-6 text-muted dark:text-slate-400", children: "History is not stored in this early release. Files are processed in memory and returned directly to your browser." })] })] });
}
