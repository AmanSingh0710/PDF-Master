const config = {
    content: ["./app/**/*.{js,jsx}", "./components/**/*.{js,jsx}"],
    theme: {
        extend: {
            colors: {
                ink: "var(--text-ink)",
                body: "var(--text-body)",
                muted: "var(--text-muted)",
                brand: "#5145e5",
                "brand-dark": "#3730a3",
                secondary: "#06b6d4",
                mist: "#f5f7ff",
                border: "#e8edf5",
                success: "#16a34a",
                error: "#dc2626",
            },
            boxShadow: {
                card: "0 18px 55px rgba(30, 41, 90, .08)",
                lift: "0 24px 60px rgba(55, 48, 163, .14)",
            },
            fontFamily: {
                sans: ["Inter", "ui-sans-serif", "system-ui", "sans-serif"],
                heading: ["Plus Jakarta Sans", "Inter", "ui-sans-serif", "sans-serif"],
            },
        },
    },
    plugins: [],
};
export default config;
