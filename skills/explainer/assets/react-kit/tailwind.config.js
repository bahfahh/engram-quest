import animate from "tailwindcss-animate";

// The build script adds `content` (the page folder and this kit), so it is not listed here.
/** @type {import('tailwindcss').Config} */
export default {
  darkMode: ["class"],
  theme: {
    extend: {
      // House tokens, defined in src/kit/theme.css. The popover in src/components/ui was
      // rewritten to use these names (bg-panel, text-muted ...) instead of shadcn's own set.
      colors: {
        bg: "rgb(var(--bg) / <alpha-value>)",
        panel: "rgb(var(--panel) / <alpha-value>)",
        sunk: "rgb(var(--sunk) / <alpha-value>)",
        ink: "rgb(var(--ink) / <alpha-value>)",
        muted: "rgb(var(--muted) / <alpha-value>)",
        line: "rgb(var(--line) / <alpha-value>)",
        accent: "rgb(var(--accent) / <alpha-value>)",
        "accent-ink": "rgb(var(--accent-ink) / <alpha-value>)",
        good: "rgb(var(--good) / <alpha-value>)",
        bad: "rgb(var(--bad) / <alpha-value>)",
        warn: "rgb(var(--warn) / <alpha-value>)",
      },
      borderColor: { DEFAULT: "rgb(var(--line) / <alpha-value>)" },
      fontFamily: {
        // the same stack as the lesson and quest house styles
        sans: ["-apple-system", "BlinkMacSystemFont", '"PingFang TC"', '"Noto Sans TC"', '"Microsoft JhengHei"', "system-ui", "sans-serif"],
        mono: ['"Cascadia Mono"', "ui-monospace", "SFMono-Regular", "Consolas", "monospace"],
      },
    },
  },
  plugins: [animate],
};
