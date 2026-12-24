export default function manifest() {
    return {
        name: "AmanPilot",
        short_name: "AmanPilot",
        description: "Your PDF Tools, Made Simple.",
        start_url: "/",
        display: "standalone",
        background_color: "#ffffff",
        theme_color: "#4f46e5",
        icons: [
            {
                src: "/icon.svg",
                sizes: "any",
                type: "image/svg+xml",
            },
        ],
    };
}
