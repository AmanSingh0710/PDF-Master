import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import Link from "next/link";
import { FileStack } from "lucide-react";

export function Footer() {
    return (
        _jsxs("footer", {
            className: "border-t border-slate-200/80 bg-white dark:border-slate-800 dark:bg-slate-950",
            children: [
                _jsxs("div", {
                    className: "mx-auto grid max-w-7xl gap-10 px-5 py-14 md:grid-cols-[1.5fr_1fr_1fr] lg:px-8 lg:py-16",
                    children: [
                        _jsxs("div", {
                            children: [
                                _jsxs(Link, {
                                    href: "/",
                                    className: "inline-flex items-center gap-2 font-heading text-lg font-extrabold text-ink dark:text-white",
                                    children: [
                                        _jsx("span", {
                                            className: "flex h-9 w-9 items-center justify-center rounded-xl bg-brand text-white",
                                            children: _jsx(FileStack, { size: 18 }),
                                        }),
                                        "Aman",
                                        _jsx("span", {
                                            className: "-ml-2 text-brand",
                                            children: "Pilot",
                                        }),
                                    ],
                                }),
                                _jsx("p", {
                                    className: "mt-4 max-w-sm text-sm leading-6 text-muted dark:text-slate-400",
                                    children: "Your PDF Tools, Made Simple. Straightforward tools for the everyday document tasks on your list.",
                                }),
                            ],
                        }),
                        _jsxs("div", {
                            children: [
                                _jsx("h3", {
                                    className: "text-sm font-bold text-ink dark:text-white",
                                    children: "Explore",
                                }),
                                _jsxs("div", {
                                    className: "mt-4 flex flex-col gap-3 text-sm text-muted dark:text-slate-400",
                                    children: [
                                        _jsx(Link, { href: "/", children: "Home" }),
                                        _jsx(Link, { href: "/tools", children: "All PDF tools" }),
                                        _jsx(Link, { href: "/pricing", children: "Pricing" }),
                                        _jsx(Link, { href: "/faq", children: "FAQ" }),
                                        _jsx(Link, { href: "/contact", children: "Contact" }),
                                    ],
                                }),
                            ],
                        }),
                        _jsxs("div", {
                            children: [
                                _jsx("h3", {
                                    className: "text-sm font-bold text-ink dark:text-white",
                                    children: "Company",
                                }),
                                _jsxs("div", {
                                    className: "mt-4 flex flex-col gap-3 text-sm text-muted dark:text-slate-400",
                                    children: [
                                        _jsx(Link, { href: "/about", children: "About us" }),
                                        _jsx(Link, { href: "/privacy", children: "Privacy policy" }),
                                        _jsx(Link, { href: "/terms", children: "Terms of service" }),
                                    ],
                                }),
                            ],
                        }),
                    ],
                }),
                _jsxs("div", {
                    className: "border-t border-slate-100 px-5 py-5 text-center text-xs text-muted dark:border-slate-800 dark:text-slate-500",
                    children: [
                        "\u00A9 ",
                        new Date().getFullYear(),
                        " AmanPilot. Your PDF Tools, Made Simple.",
                    ],
                }),
            ],
        })
    );
}