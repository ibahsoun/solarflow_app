import type { Config } from "tailwindcss";

// SolarFlow design tokens (from DESIGN.md). Font: IBM Plex Sans.
// Import the font once in your entry CSS, e.g.:
//   @import url('https://fonts.googleapis.com/css2?family=IBM+Plex+Sans:wght@400;500;600;700&family=IBM+Plex+Sans+Arabic:wght@400;500;600;700&display=swap');
// IBM Plex Sans Arabic is included for the Arabic/RTL locale.

const config: Config = {
  content: ["./index.html", "./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        surface: {
          DEFAULT: "#f7f9fb",
          dim: "#d8dadc",
          bright: "#f7f9fb",
          "container-lowest": "#ffffff",
          "container-low": "#f2f4f6",
          container: "#eceef0",
          "container-high": "#e6e8ea",
          "container-highest": "#e0e3e5",
          variant: "#e0e3e5",
        },
        "on-surface": {
          DEFAULT: "#191c1e",
          variant: "#40493d",
        },
        "inverse-surface": "#2d3133",
        "inverse-on-surface": "#eff1f3",
        outline: {
          DEFAULT: "#707a6c",
          variant: "#bfcaba",
        },
        // Solar green — primary actions, success, growth
        primary: {
          DEFAULT: "#0d631b",
          container: "#2e7d32",
          on: "#ffffff",
          "on-container": "#cbffc2",
          fixed: "#a3f69c",
          "fixed-dim": "#88d982",
        },
        "inverse-primary": "#88d982",
        // Sun yellow — active energy, warnings, callouts
        secondary: {
          DEFAULT: "#795900",
          container: "#fec330",
          on: "#ffffff",
          "on-container": "#6f5100",
          fixed: "#ffdfa0",
          "fixed-dim": "#f8bd2a",
        },
        // Deep navy/indigo — accents
        tertiary: {
          DEFAULT: "#434ca5",
          container: "#5c65c0",
          on: "#ffffff",
          "on-container": "#f1efff",
          fixed: "#e0e0ff",
          "fixed-dim": "#bdc2ff",
        },
        error: {
          DEFAULT: "#ba1a1a",
          container: "#ffdad6",
          on: "#ffffff",
          "on-container": "#93000a",
        },
        background: "#f7f9fb",
        // Dark sidebar column
        sidebar: {
          DEFAULT: "#191c1e",
          surface: "#2d3133",
        },
      },
      fontFamily: {
        sans: ['"IBM Plex Sans"', '"IBM Plex Sans Arabic"', "system-ui", "sans-serif"],
      },
      fontSize: {
        // [size, { lineHeight, letterSpacing, fontWeight }]
        "display-lg": ["48px", { lineHeight: "56px", letterSpacing: "-0.02em", fontWeight: "700" }],
        "headline-lg": ["32px", { lineHeight: "40px", letterSpacing: "-0.01em", fontWeight: "600" }],
        "headline-lg-mobile": ["24px", { lineHeight: "32px", fontWeight: "600" }],
        "headline-md": ["24px", { lineHeight: "32px", fontWeight: "600" }],
        "title-lg": ["20px", { lineHeight: "28px", fontWeight: "600" }],
        "body-lg": ["18px", { lineHeight: "28px", fontWeight: "400" }],
        "body-md": ["16px", { lineHeight: "24px", fontWeight: "400" }],
        "label-md": ["14px", { lineHeight: "20px", letterSpacing: "0.01em", fontWeight: "500" }],
        "label-sm": ["12px", { lineHeight: "16px", letterSpacing: "0.02em", fontWeight: "500" }],
      },
      borderRadius: {
        sm: "0.125rem",
        DEFAULT: "0.25rem", // 4px — inputs, buttons, cards
        md: "0.375rem",
        lg: "0.5rem", // 8px — large containers, modals
        xl: "0.75rem",
        full: "9999px",
      },
      spacing: {
        // 8px grid helpers (Tailwind's base scale is 4px; these are named tokens)
        "stack-xs": "4px",
        "stack-sm": "8px",
        "stack-md": "16px",
        "stack-lg": "24px",
        "stack-xl": "40px",
        gutter: "24px",
        "container-desktop": "32px",
        "container-mobile": "16px",
      },
      maxWidth: {
        content: "1440px",
      },
      width: {
        sidebar: "280px",
      },
      boxShadow: {
        // Flat-modern, soft ambient depth
        card: "0 1px 4px rgba(25, 28, 30, 0.05)",
        "card-hover": "0 2px 8px rgba(25, 28, 30, 0.08)",
        overlay: "0 4px 12px rgba(25, 28, 30, 0.10)", // dropdowns / modals
        "focus-primary": "0 0 0 2px rgba(13, 99, 27, 0.25)", // input focus glow
      },
    },
  },
  plugins: [],
};

export default config;
