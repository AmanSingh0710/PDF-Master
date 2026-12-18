
import "./globals.css";
import { Header } from "@/components/Header";
import { Footer } from "@/components/Footer";
import Script from "next/script";

export const metadata = {
    metadataBase: new URL(
        process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000"
    ),

    title: {
        default: "PaperPilot — PDF tools, made simple",
        template: "%s | PaperPilot"
    },

    description:
        "Merge, split, rotate, watermark and convert your files with PaperPilot's simple online PDF tools.",

    alternates: {
        canonical: "/"
    },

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
    return (
        <html lang="en">
            <head>
                <meta
                    name="google-adsense-account"
                    content="ca-pub-5778194613505778"
                />

                <Script
                    id="google-tag-manager"
                    strategy="afterInteractive"
                    src="https://www.googletagmanager.com/gtm.js?id=GTM-N65GW6GB"
                />
            </head>

            <body className="min-h-screen antialiased">
                <Header />
                <main>{children}</main>
                <Footer />
            </body>
        </html>
    );
}
