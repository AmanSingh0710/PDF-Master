"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { FileStack, Menu, Moon, Sun, UserRound, X } from "lucide-react";
import { API_URL } from "@/lib/api";

const NAV_LINKS = [
    { label: "Home", href: "/" },
    { label: "All PDF Tools", href: "/tools" },
    { label: "About", href: "/about" },
    { label: "Pricing", href: "/pricing" },
    { label: "Contact", href: "/contact" },
];

function isCurrentPage(href, pathname) {
    return href === "/"
        ? pathname === "/"
        : pathname === href || pathname.startsWith(`${href}/`);
}

export function Header() {
    const [open, setOpen] = useState(false);
    const [dark, setDark] = useState(false);
    const [user, setUser] = useState(null);
    const pathname = usePathname();

    useEffect(() => {
        let active = true;
        fetch(`${API_URL}/api/auth/me`, { credentials: "include" })
            .then(async (response) => {
                if (response.status === 401) return null;
                if (!response.ok) {
                    throw new Error(`Account status request failed (${response.status}).`);
                }
                const payload = await response.json();
                return payload.user ?? null;
            })
            .then((currentUser) => {
                if (active) setUser(currentUser);
            })
            .catch((error) => {
                if (active) {
                    console.error("Could not load the current account for navigation:", error);
                    setUser(null);
                }
            });
        return () => {
            active = false;
        };
    }, [pathname]);

    function toggleTheme() {
        const next = !dark;
        setDark(next);
        document.documentElement.classList.toggle("dark", next);
    }

    return (
        <header className="sticky top-0 z-30 border-b border-slate-200/70 bg-white/90 shadow-[0_4px_24px_rgba(15,23,42,.035)] backdrop-blur-xl transition-colors dark:border-slate-800/80 dark:bg-slate-950/90">
            <div className="mx-auto flex h-[72px] max-w-7xl items-center justify-between gap-4 px-5 lg:px-8">
                {/* Brand Logo */}
                <Link
                    href="/"
                    className="group flex shrink-0 items-center gap-2.5 focus:outline-none"
                    aria-label="AmanPilot home"
                >
                    <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-brand to-brand-dark text-white shadow-md shadow-brand/25 transition-transform duration-200 group-hover:scale-105">
                        <FileStack size={20} strokeWidth={2.2} />
                    </span>
                    <span className="text-[20px] font-extrabold tracking-tight text-ink dark:text-white">
                        Aman
                        <span className="bg-gradient-to-r from-brand to-indigo-500 bg-clip-text text-transparent">
                            Pilot
                        </span>
                    </span>
                </Link>

                {/* Desktop Navigation */}
                <nav
                    aria-label="Primary navigation"
                    className="hidden items-center gap-0.5 xl:flex"
                >
                    {NAV_LINKS.map((item) => (
                        <Link
                            key={item.href}
                            href={item.href}
                            aria-current={isCurrentPage(item.href, pathname) ? "page" : undefined}
                            className={`rounded-full px-3 py-2 text-[13px] font-semibold transition-colors hover:bg-indigo-50 hover:text-brand dark:hover:bg-slate-800/70 dark:hover:text-white ${
                                isCurrentPage(item.href, pathname)
                                    ? "bg-indigo-50 text-brand dark:bg-slate-800 dark:text-white"
                                    : "text-slate-600 dark:text-slate-300"
                            }`}
                        >
                            {item.label}
                        </Link>
                    ))}
                </nav>

                {/* Desktop Actions */}
                <div className="hidden items-center gap-2 xl:flex">
                    <button
                        type="button"
                        onClick={toggleTheme}
                        className="flex h-10 w-10 items-center justify-center rounded-full border border-slate-200/80 bg-slate-50/70 text-slate-600 transition hover:border-brand/40 hover:bg-brand/10 hover:text-brand dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300 dark:hover:border-brand/50 dark:hover:text-white"
                        aria-label="Toggle dark mode"
                    >
                        {dark ? <Sun size={18} /> : <Moon size={18} />}
                    </button>

                    <Link
                        href="/login"
                        className="inline-flex items-center gap-2 rounded-full px-4 py-2.5 text-sm font-bold text-slate-700 transition hover:bg-slate-100 hover:text-ink dark:text-slate-200 dark:hover:bg-slate-800 dark:hover:text-white"
                    >
                        {user ? <><UserRound size={16} /> Profile</> : "Log in"}
                    </Link>

                    <Link
                        href={user ? "/dashboard" : "/register"}
                        className="rounded-full bg-gradient-to-r from-brand to-indigo-600 px-5 py-2.5 text-sm font-bold text-white shadow-md shadow-brand/25 transition hover:-translate-y-0.5 hover:shadow-lg hover:shadow-brand/30 active:translate-y-0"
                    >
                        {user ? "Dashboard" : "Create account"}
                    </Link>
                </div>

                {/* Mobile Controls */}
                <div className="flex items-center gap-1.5 xl:hidden">
                    <button
                        type="button"
                        onClick={toggleTheme}
                        className="flex h-10 w-10 items-center justify-center rounded-xl text-slate-600 transition hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
                        aria-label="Toggle dark mode"
                    >
                        {dark ? <Sun size={18} /> : <Moon size={18} />}
                    </button>

                    <button
                        type="button"
                        className="flex h-10 w-10 items-center justify-center rounded-xl text-ink transition hover:bg-slate-100 dark:text-white dark:hover:bg-slate-800"
                        onClick={() => setOpen(!open)}
                        aria-label="Toggle menu"
                        aria-expanded={open}
                    >
                        {open ? <X size={21} /> : <Menu size={21} />}
                    </button>
                </div>
            </div>

            {/* Mobile Drawer */}
            {open && (
                <nav
                    aria-label="Mobile navigation"
                    className="border-t border-slate-200/70 bg-white/95 px-5 py-4 backdrop-blur-xl xl:hidden dark:border-slate-800 dark:bg-slate-950/95"
                >
                    <div className="mx-auto flex max-w-7xl flex-col gap-1.5">
                        {NAV_LINKS.map((item) => (
                            <Link
                                key={item.href}
                                href={item.href}
                                onClick={() => setOpen(false)}
                                aria-current={isCurrentPage(item.href, pathname) ? "page" : undefined}
                                className={`rounded-xl px-3.5 py-3 text-sm font-semibold transition hover:bg-indigo-50 hover:text-brand dark:hover:bg-slate-800/80 dark:hover:text-white ${
                                    isCurrentPage(item.href, pathname)
                                        ? "bg-indigo-50 text-brand dark:bg-slate-800 dark:text-white"
                                        : "text-slate-700 dark:text-slate-200"
                                }`}
                            >
                                {item.label}
                            </Link>
                        ))}

                        <div className="mt-2 grid grid-cols-2 gap-2.5 border-t border-slate-100 pt-3 dark:border-slate-800">
                            <Link
                                href={user ? "/dashboard" : "/login"}
                                onClick={() => setOpen(false)}
                                className="flex items-center justify-center rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-bold text-slate-700 transition hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
                            >
                                {user ? "Profile" : "Log in"}
                            </Link>

                            <Link
                                href={user ? "/dashboard" : "/register"}
                                onClick={() => setOpen(false)}
                                className="flex items-center justify-center rounded-xl bg-gradient-to-r from-brand to-indigo-600 px-4 py-2.5 text-sm font-bold text-white shadow-sm shadow-brand/20 transition hover:opacity-95"
                            >
                                {user ? "Dashboard" : "Create account"}
                            </Link>
                        </div>
                    </div>
                </nav>
            )}
        </header>
    );
}