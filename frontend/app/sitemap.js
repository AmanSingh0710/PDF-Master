import { tools } from "@/lib/tools";
export default function sitemap() {
    const base = process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000";
    const pages = ["", "/tools", "/pricing", "/about", "/contact", "/faq", "/privacy", "/terms"];
    return [
        ...pages.map((page) => ({ url: `${base}${page}`, lastModified: new Date(), changeFrequency: "monthly", priority: page ? 0.7 : 1 })),
        ...tools.map((tool) => ({ url: `${base}/tools/${tool.slug}`, lastModified: new Date(), changeFrequency: "monthly", priority: 0.6 })),
    ];
}
