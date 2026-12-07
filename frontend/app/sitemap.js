import { tools } from "@/lib/tools";
export default function sitemap() {
     const base = "https://frontend-rust-two-51.vercel.app";
    const pages = ["", "/tools", "/pricing", "/about", "/contact", "/faq", "/privacy", "/terms"];
    return [
        ...pages.map((page) => ({ url: `${base}${page}`, lastModified: new Date(), changeFrequency: "monthly", priority: page ? 0.7 : 1 })),
        ...tools.map((tool) => ({ url: `${base}/tools/${tool.slug}`, lastModified: new Date(), changeFrequency: "monthly", priority: 0.6 })),
    ];
}
