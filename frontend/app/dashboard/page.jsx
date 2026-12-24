"use client";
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
    return (
        <div className="mx-auto max-w-5xl px-5 py-14 lg:px-8 lg:py-16">
            <p className="text-xs font-extrabold uppercase tracking-[.18em] text-brand">
                Your account
            </p>
            <h1 className="mt-2 font-heading text-3xl font-extrabold text-ink dark:text-white">
                Dashboard
            </h1>
            <section className="mt-7 rounded-3xl border border-slate-200/80 bg-white p-6 shadow-card sm:p-8 dark:border-slate-800 dark:bg-slate-900">
                {loading ? (
                    <div className="flex items-center gap-3 text-sm text-muted" role="status">
                        <LoaderCircle className="animate-spin text-brand" size={18} />
                        Loading account…
                    </div>
                ) : error ? (
                    <div>
                        <p role="alert" className="text-sm text-error">{error}</p>
                        <Link className="mt-4 inline-block font-bold text-brand" href="/login">
                            Log in
                        </Link>
                    </div>
                ) : user && (
                    <div className="flex flex-col justify-between gap-6 sm:flex-row sm:items-center">
                        <div className="flex items-center gap-4">
                            <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-indigo-50 text-brand dark:bg-slate-800">
                                <UserRound />
                            </span>
                            <div>
                                <h2 className="font-heading font-bold text-ink dark:text-white">{user.name}</h2>
                                <p className="text-sm text-muted">{user.email}</p>
                                <p className="mt-2 text-xs font-bold uppercase tracking-wider text-brand">
                                    {user.plan} plan
                                </p>
                            </div>
                        </div>
                        <button
                            onClick={logout}
                            className="inline-flex items-center gap-2 self-start rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-bold text-ink transition hover:bg-slate-50 dark:border-slate-700 dark:text-white dark:hover:bg-slate-800"
                        >
                            <LogOut size={16} /> Log out
                        </button>
                    </div>
                )}
            </section>
            <section className="mt-6 rounded-2xl border border-indigo-100 bg-gradient-to-br from-indigo-50/80 to-cyan-50/60 p-6 dark:border-slate-800 dark:from-slate-900 dark:to-slate-900">
                <h2 className="font-heading font-bold text-ink dark:text-white">
                    Your processing history
                </h2>
                <p className="mt-2 text-sm leading-6 text-body dark:text-slate-300">
                    History is not stored in this early release. Files are processed in memory and returned directly to your browser.
                </p>
            </section>
        </div>
    );
}
