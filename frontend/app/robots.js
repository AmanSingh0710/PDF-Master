export default function robots() {
    const base = "https://frontend-rust-two-51.vercel.app";
    return { rules: { userAgent: "*", allow: "/" }, sitemap: `${base}/sitemap.xml` };
}
