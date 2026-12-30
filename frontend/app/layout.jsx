
import "./globals.css";
import { Header } from "@/components/Header";
import { Footer } from "@/components/Footer";
import Script from "next/script";

export const metadata = {
    metadataBase: new URL(
        process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000"
    ),

    title: {
        default: "AmanPilot — Your PDF Tools, Made Simple.",
        template: "%s | AmanPilot"
    },

    description:
        "Your PDF Tools, Made Simple. Merge, split, rotate, watermark and convert files with AmanPilot's simple online PDF tools.",

    alternates: {
        canonical: "/"
    },

    verification: {
        google: "H36ZkaZZg9_TghcHCtdFqhdbMhRUSnU3n9vOJuRgZwM"
    },

    openGraph: {
        title: "AmanPilot — Your PDF Tools, Made Simple.",
        description:
            "Your PDF Tools, Made Simple. Fast, private online tools to merge, split, rotate, watermark and convert PDFs.",
        siteName: "AmanPilot",
        type: "website",
    },

    twitter: {
        card: "summary",
        title: "AmanPilot — Your PDF Tools, Made Simple.",
        description:
            "Your PDF Tools, Made Simple. Fast, private online tools to merge, split, rotate, watermark and convert PDFs.",
    },

    icons: {
        icon: "/icon.svg",
        apple: "/icon.svg",
    },
};

export default function RootLayout({ children }) {
    return (
        <html lang="en">
            <head>
                <link rel="preconnect" href="https://fonts.googleapis.com" />
                <link
                    rel="preconnect"
                    href="https://fonts.gstatic.com"
                    crossOrigin="anonymous"
                />
                <link
                    href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&family=Plus+Jakarta+Sans:wght@500;600;700;800&display=swap"
                    rel="stylesheet"
                />
                <meta
                    name="google-adsense-account"
                    content="ca-pub-5778194613505778"
                />
                <meta 
                    name="monetag"
                    content="c4551add5586c2ea46b75f2bb0977d16"
                />

                <Script
                    id="google-tag-manager"
                    strategy="afterInteractive"
                    src="https://www.googletagmanager.com/gtm.js?id=GTM-N65GW6GB"
                />
                <script src="https://quge5.com/88/tag.min.js" data-zone="329618" async data-cfasync="false"/>
            </head>

            <body className="min-h-screen antialiased">
                <Header />
                <main>{children}</main>
                <Footer />
            </body>
        </html>
    );
}
