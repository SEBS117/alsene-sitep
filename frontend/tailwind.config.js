/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ["./index.html", "./src/**/*.{jsx,js}"],
  theme: {
    extend: {
      colors: {
        brand: {
          primary: "#1076F4",
          secondary: "#1EBB9E",
          dark: "#101732",
        },
        triage: {
          red: "#EF3434",
          redbg: "#FEE4E4",
          yellow: "#F4C212",
          yellowbg: "#FFF8D9",
          green: "#22C55E",
          greenbg: "#E0FCEB",
        },
        neutral: {
          900: "#1A1F29",
          700: "#4A556B",
          500: "#8E9BB0",
          200: "#E8ECF1",
          100: "#F6F7F9",
        },
      },
      fontFamily: {
        sans: ["Inter", "sans-serif"],
      },
      boxShadow: {
        card: "0 1px 3px rgba(0,0,0,0.08), 0 1px 2px rgba(0,0,0,0.04)",
        "card-hover": "0 4px 12px rgba(0,0,0,0.10)",
      },
    },
  },
  plugins: [],
};
