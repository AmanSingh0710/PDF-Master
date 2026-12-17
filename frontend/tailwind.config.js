const config = {
    content: ["./app/**/*.{js,jsx}", "./components/**/*.{js,jsx}"],
    theme: {
        extend: {
            colors: {
                ink: "#17233b",
                muted: "#69778e",
                brand: "#5858dc",
                "brand-dark": "#4242bd",
                mist: "#f5f7fc",
            },
            boxShadow: {
                card: "0 16px 50px rgba(32, 46, 91, .08)",
            },
        },
    },
    plugins: [],
};
export default config;
