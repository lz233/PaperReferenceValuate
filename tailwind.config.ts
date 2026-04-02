import type { Config } from "tailwindcss";

const config: Config = {
    content: [
        "./pages/**/*.{js,ts,jsx,tsx,mdx}",
        "./components/**/*.{js,ts,jsx,tsx,mdx}",
        "./app/**/*.{js,ts,jsx,tsx,mdx}",
    ],
    theme: {
        extend: {
            colors: {
                // Primary
                primary: "var(--md-primary)",
                "primary-variant": "var(--md-primary-variant)",
                "on-primary": "var(--md-on-primary)",
                "primary-container": "var(--md-primary-container)",
                "on-primary-container": "var(--md-on-primary-container)",

                // Secondary
                secondary: "var(--md-secondary)",
                "secondary-variant": "var(--md-secondary-variant)",
                "on-secondary": "var(--md-on-secondary)",
                "secondary-container": "var(--md-secondary-container)",
                "on-secondary-container": "var(--md-on-secondary-container)",

                // Tertiary
                tertiary: "var(--md-tertiary)",
                "on-tertiary": "var(--md-on-tertiary)",
                "tertiary-container": "var(--md-tertiary-container)",
                "on-tertiary-container": "var(--md-on-tertiary-container)",

                // Error
                error: "var(--md-error)",
                "on-error": "var(--md-on-error)",
                "error-container": "var(--md-error-container)",
                "on-error-container": "var(--md-on-error-container)",

                // Surface
                surface: "var(--md-surface)",
                "on-surface": "var(--md-on-surface)",
                "surface-variant": "var(--md-surface-variant)",
                "on-surface-variant": "var(--md-on-surface-variant)",

                // Outline
                outline: "var(--md-outline)",
                "outline-variant": "var(--md-outline-variant)",

                // Inverse
                "inverse-surface": "var(--md-inverse-surface)",
                "inverse-on-surface": "var(--md-inverse-on-surface)",
                "inverse-primary": "var(--md-inverse-primary)",

                // Surface containers
                "surface-dim": "var(--md-surface-dim)",
                "surface-bright": "var(--md-surface-bright)",
                "surface-container-lowest": "var(--md-surface-container-lowest)",
                "surface-container-low": "var(--md-surface-container-low)",
                "surface-container": "var(--md-surface-container)",
                "surface-container-high": "var(--md-surface-container-high)",
                "surface-container-highest": "var(--md-surface-container-highest)",

                // Scrim
                scrim: "var(--md-scrim)",
            },
        },
    },
    darkMode: 'class',
    plugins: [],
};

export default config;
