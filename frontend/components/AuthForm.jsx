"use client";
import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import Link from "next/link";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { LoaderCircle } from "lucide-react";
import { API_URL } from "@/lib/api";

export function AuthForm({ mode }) {
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState("");
    const router = useRouter();

    async function submit(event) {
        event.preventDefault();
        setBusy(true);
        setError("");

        const form = new FormData(event.currentTarget);
        const body = Object.fromEntries(form.entries());

        try {
            const response = await fetch(`${API_URL}/api/auth/${mode}`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                credentials: "include",
                body: JSON.stringify(body),
            });
            const payload = await response.json().catch(() => null);

            if (!response.ok) {
                throw new Error(payload?.error ?? "We couldn't sign you in. Please try again.");
            }

            router.push("/dashboard");
            router.refresh();
        } catch (caught) {
            setError(caught instanceof Error ? caught.message : "The request failed. Check your connection.");
        } finally {
            setBusy(false);
        }
    }

    return _jsxs("form", {
        onSubmit: submit,
        className: "mt-7 space-y-4",
        children: [
            mode === "register" && _jsxs("label", {
                className: "block text-sm font-semibold text-ink dark:text-slate-200",
                children: [
                    "Name",
                    _jsx("input", {
                        required: true,
                        name: "name",
                        maxLength: 80,
                        autoComplete: "name",
                        className: "mt-2 w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm text-ink outline-none transition placeholder:text-slate-400 focus:border-brand focus:ring-4 focus:ring-brand/10 dark:border-slate-700 dark:bg-slate-950 dark:text-white",
                    }),
                ],
            }),
            _jsxs("label", {
                className: "block text-sm font-semibold text-ink dark:text-slate-200",
                children: [
                    "Email address",
                    _jsx("input", {
                        required: true,
                        type: "email",
                        name: "email",
                        maxLength: 254,
                        autoComplete: "email",
                        className: "mt-2 w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm text-ink outline-none transition placeholder:text-slate-400 focus:border-brand focus:ring-4 focus:ring-brand/10 dark:border-slate-700 dark:bg-slate-950 dark:text-white",
                    }),
                ],
            }),
            _jsxs("label", {
                className: "block text-sm font-semibold text-ink dark:text-slate-200",
                children: [
                    "Password",
                    _jsx("input", {
                        required: true,
                        type: "password",
                        name: "password",
                        minLength: 10,
                        maxLength: 128,
                        autoComplete: mode === "login" ? "current-password" : "new-password",
                        className: "mt-2 w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm text-ink outline-none transition placeholder:text-slate-400 focus:border-brand focus:ring-4 focus:ring-brand/10 dark:border-slate-700 dark:bg-slate-950 dark:text-white",
                    }),
                    mode === "register" && _jsx("span", {
                        className: "mt-1 block text-xs font-normal text-muted",
                        children: "Use at least 10 characters.",
                    }),
                ],
            }),
            error && _jsx("p", {
                role: "alert",
                className: "rounded-xl border border-red-100 bg-red-50 px-4 py-3 text-sm text-error dark:border-red-900 dark:bg-red-950/40 dark:text-red-300",
                children: error,
            }),
            _jsxs("button", {
                disabled: busy,
                className: "flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-brand to-indigo-600 px-5 py-3.5 text-sm font-bold text-white shadow-md shadow-brand/20 transition hover:-translate-y-0.5 hover:shadow-lg disabled:cursor-not-allowed disabled:opacity-60",
                children: [
                    busy && _jsx(LoaderCircle, { size: 16, className: "animate-spin" }),
                    mode === "login" ? "Log in" : "Create account",
                ],
            }),
            _jsxs("p", {
                className: "text-center text-sm text-muted dark:text-slate-400",
                children: [
                    mode === "login" ? "New to AmanPilot?" : "Already have an account?",
                    " ",
                    _jsx(Link, {
                        className: "font-bold text-brand",
                        href: mode === "login" ? "/register" : "/login",
                        children: mode === "login" ? "Create an account" : "Log in",
                    }),
                ],
            }),
        ],
    });
}