import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import "./globals.css";
import { Header } from "@/components/Header";
import { Footer } from "@/components/Footer";
export const metadata = {
    metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000"),
    title: { default: "PaperPilot — PDF tools, made simple", template: "%s | PaperPilot" },
    description: "Merge, split, rotate, watermark and convert your files with PaperPilot's simple online PDF tools.",
    alternates: { canonical: "/" },
    verification: {
        google: "H36ZkaZZg9_TghcHCtdFqhdbMhRUSnU3n9vOJuRgZwM"
    },
    openGraph: {
        title: "PaperPilot — PDF tools, made simple",
        description: "A calmer way to get everyday PDF tasks done.",
        siteName: "PaperPilot",
        type: "website",
    },
};
export default function RootLayout({ children }) {
    return _jsx("html", { lang: "en", children: _jsxs("body", { className: "min-h-screen antialiased", children: [_jsx(Header, {}), _jsx("main", { children: children }), _jsx(Footer, {})] }) });
}
