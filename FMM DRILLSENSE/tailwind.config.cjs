/** @type {import('tailwindcss').Config} */
module.exports = {
  darkMode: ["class"],
  content: ["./index.html", "./src/**/*.{ts,tsx,js,jsx}"],
  theme: {
    extend: {
      fontFamily: { inter: ["var(--font-inter)"], mono: ["var(--font-mono)"] },
      borderRadius: { lg: "var(--radius)", md: "calc(var(--radius) - 2px)", sm: "calc(var(--radius) - 4px)" },
      boxShadow: {
        panel: "0 1px 2px rgba(11, 60, 93, 0.04), 0 10px 28px -16px rgba(11, 60, 93, 0.18)",
        lift: "0 1px 2px rgba(11, 60, 93, 0.06), 0 18px 36px -18px rgba(11, 60, 93, 0.30)",
        glow: "0 0 0 1px rgba(43, 212, 245, 0.35), 0 0 24px -4px rgba(43, 212, 245, 0.45)",
      },
      colors: {
        gray: { 50: "#F4F8FB", 100: "#EAF1F6", 200: "#D6E3EC", 300: "#B7CCDA", 400: "#8AA5B8", 500: "#5F7F95", 600: "#46657B", 700: "#314C61", 800: "#1D3649", 900: "#0E2436" },
        slate: { 50: "#F4F8FB", 100: "#EAF1F6", 200: "#D6E3EC", 300: "#B7CCDA", 400: "#8AA5B8", 500: "#5F7F95", 600: "#46657B", 700: "#314C61", 800: "#1D3649", 900: "#0E2436" },
        canvas: "hsl(var(--canvas))",
        sea: { deep: "#0B3C5D", ink: "#061A2E", glow: "#2BD4F5" },
        background: "hsl(var(--background))", foreground: "hsl(var(--foreground))",
        card: { DEFAULT: "hsl(var(--card))", foreground: "hsl(var(--card-foreground))" },
        popover: { DEFAULT: "hsl(var(--popover))", foreground: "hsl(var(--popover-foreground))" },
        primary: { DEFAULT: "hsl(var(--primary))", foreground: "hsl(var(--primary-foreground))", hover: "hsl(var(--primary-hover))" },
        secondary: { DEFAULT: "hsl(var(--secondary))", foreground: "hsl(var(--secondary-foreground))" },
        muted: { DEFAULT: "hsl(var(--muted))", foreground: "hsl(var(--muted-foreground))" },
        accent: { DEFAULT: "hsl(var(--accent))", foreground: "hsl(var(--accent-foreground))" },
        destructive: { DEFAULT: "hsl(var(--destructive))", foreground: "hsl(var(--destructive-foreground))" },
        success: "hsl(var(--success))", warning: "hsl(var(--warning))", critical: "hsl(var(--critical))",
        border: "hsl(var(--border))", input: "hsl(var(--input))", ring: "hsl(var(--ring))",
        chart: { "1": "hsl(var(--chart-1))", "2": "hsl(var(--chart-2))", "3": "hsl(var(--chart-3))", "4": "hsl(var(--chart-4))", "5": "hsl(var(--chart-5))" },
        sidebar: { DEFAULT: "hsl(var(--sidebar-background))", foreground: "hsl(var(--sidebar-foreground))", primary: "hsl(var(--sidebar-primary))", "primary-foreground": "hsl(var(--sidebar-primary-foreground))", accent: "hsl(var(--sidebar-accent))", "accent-foreground": "hsl(var(--sidebar-accent-foreground))", border: "hsl(var(--sidebar-border))", ring: "hsl(var(--sidebar-ring))" }
      },
      keyframes: { "accordion-down": { from: { height: "0" }, to: { height: "var(--radix-accordion-content-height)" } }, "accordion-up": { from: { height: "var(--radix-accordion-content-height)" }, to: { height: "0" } } },
      animation: { "accordion-down": "accordion-down 0.2s ease-out", "accordion-up": "accordion-up 0.2s ease-out" }
    }
  },
  plugins: [require("tailwindcss-animate")]
};
