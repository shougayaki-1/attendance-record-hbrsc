import type { Config } from "tailwindcss";

const config: Config = {
    darkMode: "class",
    content: [
        "./src/pages/**/*.{js,ts,jsx,tsx,mdx}",
        "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
        "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
    ],
    theme: {
        extend: {
            colors: {
                // Brand Colors
                primary: {
                    DEFAULT: "#2255CC", // Brand Blue
                    light: "#EEF2FF",   // Alpha 10%
                    hover: "#1A44A5",   // Darker for hover
                    foreground: "#FFFFFF",
                },
                // Backgrounds
                background: "#F8F9FA",
                surface: "#FFFFFF",
                // Text
                text: {
                    main: "#2C3E50",
                    sub: "#636E72",
                },
                // Shadcn UI Default Variables (互換性維持)
                border: "hsl(var(--border))",
                input: "hsl(var(--input))",
                ring: "hsl(var(--ring))",
                foreground: "hsl(var(--foreground))",
                secondary: {
                    DEFAULT: "hsl(var(--secondary))",
                    foreground: "hsl(var(--secondary-foreground))",
                },
                destructive: {
                    DEFAULT: "hsl(var(--destructive))",
                    foreground: "hsl(var(--destructive-foreground))",
                },
                muted: {
                    DEFAULT: "hsl(var(--muted))",
                    foreground: "hsl(var(--muted-foreground))",
                },
                accent: {
                    DEFAULT: "hsl(var(--accent))",
                    foreground: "hsl(var(--accent-foreground))",
                },
                popover: {
                    DEFAULT: "hsl(var(--popover))",
                    foreground: "hsl(var(--popover-foreground))",
                },
                card: {
                    DEFAULT: "hsl(var(--card))",
                    foreground: "hsl(var(--card-foreground))",
                },
            },
            fontFamily: {
                sans: ["var(--font-inter)", "var(--font-noto-sans-jp)", "sans-serif"],
                display: ["var(--font-poppins)", "sans-serif"], // 数字や英語見出し用
            },
            borderRadius: {
                lg: "var(--radius)",
                md: "calc(var(--radius) - 2px)",
                sm: "calc(var(--radius) - 4px)",
                xl: "12px", // 新デザイン用
                "2xl": "16px",
            },
            boxShadow: {
                soft: "0 4px 20px rgba(0, 0, 0, 0.05)", // Soft Shadow
                card: "0 2px 8px rgba(0, 0, 0, 0.04)",
            },
        },
    },
    plugins: [require("tailwindcss-animate")],
};
export default config;