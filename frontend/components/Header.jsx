"use client";

import Link from "next/link";
import { useState } from "react";
import { FileStack, Menu, Moon, Sun, X } from "lucide-react";

const NAV_LINKS = [
    { label: "All tools", href: "/tools" },
    { label: "Pricing", href: "/pricing" },
    { label: "About", href: "/about" },
];

export function Header() {
    const [open, setOpen] = useState(false);
    const [dark, setDark] = useState(false);

    function toggleTheme() {
        const next = !dark;
        setDark(next);
        document.documentElement.classList.toggle("dark", next);
    }

    return (
        <header className="sticky top-0 z-30 border-b border-slate-200/70 bg-white/85 backdrop-blur-xl transition-colors dark:border-slate-800/80 dark:bg-slate-950/85">
            <div className="mx-auto flex h-[76px] max-w-7xl items-center justify-between px-5 lg:px-8">
                {/* Brand Logo */}
                <Link
                    href="/"
                    className="group flex items-center gap-2.5 focus:outline-none"
                    aria-label="PaperPilot home"
                >
                    <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-brand to-brand-dark text-white shadow-md shadow-brand/25 transition-transform duration-200 group-hover:scale-105">
                        <FileStack size={20} />
                    </span>
                    <span className="text-[20px] font-extrabold tracking-tight text-ink dark:text-white">
                        Aman
                        <span className="bg-gradient-to-r from-brand to-indigo-500 bg-clip-text text-transparent">
                            pilot
                        </span>
                    </span>
                </Link>

                {/* Desktop Navigation */}
                <nav
                    aria-label="Primary navigation"
                    className="hidden items-center gap-2 md:flex"
                >
                    {NAV_LINKS.map((item) => (
                        <Link
                            key={item.href}
                            href={item.href}
                            className="rounded-full px-4 py-2 text-sm font-semibold text-slate-600 transition-colors hover:bg-slate-100/80 hover:text-brand dark:text-slate-300 dark:hover:bg-slate-800/70 dark:hover:text-white"
                        >
                            {item.label}
                        </Link>
                    ))}
                </nav>

                {/* Desktop Actions */}
                <div className="hidden items-center gap-2.5 md:flex">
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
                        className="rounded-full px-4 py-2.5 text-sm font-bold text-slate-700 transition hover:bg-slate-100 hover:text-ink dark:text-slate-200 dark:hover:bg-slate-800 dark:hover:text-white"
                    >
                        Log in
                    </Link>

                    <Link
                        href="/register"
                        className="rounded-full bg-gradient-to-r from-brand to-brand-dark px-5 py-2.5 text-sm font-bold text-white shadow-md shadow-brand/25 transition hover:opacity-95 hover:shadow-lg hover:shadow-brand/30 active:scale-[0.99]"
                    >
                        Create account
                    </Link>
                </div>

                {/* Mobile Controls */}
                <div className="flex items-center gap-1.5 md:hidden">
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
                    className="border-t border-slate-200/70 bg-white/95 px-5 py-4 backdrop-blur-xl md:hidden dark:border-slate-800 dark:bg-slate-950/95"
                >
                    <div className="mx-auto flex max-w-7xl flex-col gap-1.5">
                        {NAV_LINKS.map((item) => (
                            <Link
                                key={item.href}
                                href={item.href}
                                onClick={() => setOpen(false)}
                                className="rounded-xl px-3.5 py-3 text-sm font-semibold text-slate-700 transition hover:bg-slate-100 hover:text-brand dark:text-slate-200 dark:hover:bg-slate-800/80 dark:hover:text-white"
                            >
                                {item.label}
                            </Link>
                        ))}

                        <div className="mt-2 grid grid-cols-2 gap-2.5 border-t border-slate-100 pt-3 dark:border-slate-800">
                            <Link
                                href="/login"
                                onClick={() => setOpen(false)}
                                className="flex items-center justify-center rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-bold text-slate-700 transition hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
                            >
                                Log in
                            </Link>

                            <Link
                                href="/register"
                                onClick={() => setOpen(false)}
                                className="flex items-center justify-center rounded-xl bg-gradient-to-r from-brand to-brand-dark px-4 py-2.5 text-sm font-bold text-white shadow-sm shadow-brand/20 transition hover:opacity-95"
                            >
                                Create account
                            </Link>
                        </div>
                    </div>
                </nav>
            )}
        </header>
    );
}