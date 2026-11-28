import type { Config } from "tailwindcss";

const config: Config = {
  darkMode: "class",
  content: [
    "./src/pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/features/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        arena: {
          bg: "#0B1020",
          card: "#151C33",
          border: "#263259",
          primary: "#6366F1",
          accent: "#22D3EE",
          gold: "#FBBF24",
          emerald: "#10B981",
          danger: "#F43F5E",
        },
      },
      boxShadow: {
        game: "0 6px 0 0 rgba(0, 0, 0, 0.35)",
        "game-sm": "0 4px 0 0 rgba(0, 0, 0, 0.3)",
      },
    },
  },
  plugins: [],
};

export default config;
