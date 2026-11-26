import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./index.html", "./src/**/*.{ts,tsx}"],
  darkMode: "class",
  theme: {
    extend: {
      colors: {
        "inverse-surface": "#dee3e5",
        "surface-variant": "#303638",
        "surface-container-low": "#171d1e",
        "outline-variant": "#3d494d",
        "on-primary-fixed-variant": "#244c54",
        "on-primary-container": "#0c3940",
        "primary-fixed": "#c0eaf3",
        "secondary-container": "#214c58",
        "on-surface-variant": "#bcc9cd",
        error: "#ffb4ab",
        "on-tertiary": "#07363d",
        "inverse-on-surface": "#2b3133",
        "primary-fixed-dim": "#a5cdd7",
        "on-tertiary-fixed-variant": "#244c54",
        "on-error-container": "#ffdad6",
        "surface-container-lowest": "#090f11",
        "surface-container-high": "#252b2d",
        "primary-container": "#7aa2ab",
        "secondary-fixed": "#bfe9f8",
        secondary: "#a3cddc",
        "tertiary-container": "#1b2427",
        surface: "#0e1416",
        "surface-dim": "#0e1416",
        "surface-container": "#1b2122",
        tertiary: "#a5cdd7",
        "inverse-primary": "#3d646d",
        "surface-container-highest": "#303638",
        "on-secondary-fixed-variant": "#214c58",
        "on-background": "#dee3e5",
        "on-tertiary-fixed": "#001f25",
        "on-primary": "#07363d",
        "surface-tint": "#a5cdd7",
        "on-secondary-fixed": "#001f27",
        "tertiary-fixed-dim": "#a5cdd7",
        "surface-bright": "#343a3c",
        "on-tertiary-container": "#bfe9f8",
        "error-container": "#93000a",
        "tertiary-fixed": "#c0eaf3",
        "on-surface": "#dee3e5",
        "on-primary-fixed": "#001f25",
        primary: "#a5cdd7",
        "on-secondary": "#033541",
        "on-secondary-container": "#92bcca",
        "secondary-fixed-dim": "#a3cddc",
        "on-error": "#690005",
        outline: "#869397",
        background: "#0e1416"
      },
      boxShadow: {
        // tarjetas con borde luminoso (inicio.html del diseño)
        card: "0 12px 32px -4px rgba(0,0,0,0.7), 0 0 0 1px rgba(163,205,220,0.25)",
        "card-hover": "0 16px 36px -4px rgba(0,0,0,0.8), 0 0 0 1px rgba(163,205,220,0.45)",
        glow: "0 0 15px rgba(163,205,220,0.25)",
        "glow-strong": "0 0 20px rgba(122,162,171,0.45)",
        outline: "0 0 0 1px rgba(163,205,220,0.3)",
      },
      borderRadius: {
        DEFAULT: "0.25rem",
        lg: "0.5rem",
        xl: "0.75rem",
        full: "9999px"
      },
      spacing: {
        "space-xl": "2.5rem",
        "space-md": "1rem",
        "space-sm": "0.5rem",
        "space-xs": "0.25rem",
        gutter: "1.25rem",
        "gutter-desktop": "1.75rem",
        "margin-desktop": "3rem",
        "margin-tablet": "2rem",
        "space-2xl": "4rem",
        margin: "1rem",
        "space-lg": "1.5rem"
      },
      fontFamily: {
        jakarta: ["Plus Jakarta Sans", "system-ui", "sans-serif"],
        inter: ["Inter", "system-ui", "sans-serif"],
        "headline-xl": ["Playfair Display"],
        "body-md": ["Manrope"],
        "label-gold-tag": ["Manrope"],
        "body-sm": ["Manrope"],
        "headline-lg": ["Playfair Display"],
        "label-md": ["Manrope"],
        "headline-md": ["Playfair Display"],
        "headline-lg-mobile": ["Playfair Display"],
        "headline-xl-mobile": ["Playfair Display"],
        "headline-sm": ["Playfair Display"],
        "numeric-metric": ["Playfair Display"],
        "body-lg": ["Manrope"]
      },
      fontSize: {
        "headline-xl": ["40px", { lineHeight: "48px", letterSpacing: "-0.01em", fontWeight: "700" }],
        "body-md": ["14px", { lineHeight: "22px", fontWeight: "400" }],
        "label-gold-tag": ["11px", { lineHeight: "14px", letterSpacing: "0.12em", fontWeight: "700" }],
        "body-sm": ["12px", { lineHeight: "18px", fontWeight: "400" }],
        "headline-lg": ["32px", { lineHeight: "38px", fontWeight: "600" }],
        "label-md": ["13px", { lineHeight: "16px", letterSpacing: "0.02em", fontWeight: "600" }],
        "headline-md": ["24px", { lineHeight: "30px", fontWeight: "600" }],
        "headline-lg-mobile": ["24px", { lineHeight: "30px", fontWeight: "600" }],
        "headline-xl-mobile": ["28px", { lineHeight: "34px", letterSpacing: "-0.01em", fontWeight: "700" }],
        "headline-sm": ["20px", { lineHeight: "26px", fontWeight: "500" }],
        "numeric-metric": ["36px", { lineHeight: "40px", fontWeight: "700" }],
        "body-lg": ["16px", { lineHeight: "24px", fontWeight: "400" }]
      }
    }
  }
};

export default config;
