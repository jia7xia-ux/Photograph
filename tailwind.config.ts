import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./app/**/*.{ts,tsx}", "./components/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        rose: { DEFAULT: "#C9977A", light: "#F5ECE4", mid: "#E8C9B5" },
        ink: { DEFAULT: "#1A1410", mid: "#6B5040", muted: "#9C7A65" },
        cream: "#F7F3EE",
        sand: "#EFE6DD",
        line: "#E6DCD2",
      },
      fontFamily: {
        serif: ["var(--font-serif)", "Georgia", "serif"],
        sans: ["var(--font-sans)", "system-ui", "sans-serif"],
      },
      letterSpacing: { brand: "0.32em" },
      boxShadow: { soft: "0 1px 2px rgba(26,20,16,.04), 0 8px 24px -12px rgba(107,80,64,.18)" },
    },
  },
  plugins: [],
};

export default config;
