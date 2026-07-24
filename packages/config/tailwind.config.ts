import type { Config } from "tailwindcss";

const config: Partial<Config> = {
  theme: {
    extend: {
      colors: {
        olive: {
          DEFAULT: "#3F4633",
          mid: "#637051",
          light: "#8A9181",
        },
        lime: {
          DEFAULT: "#E7FE7B",
        },
        ivory: {
          DEFAULT: "#FBFAF7",
        },
        terracotta: {
          DEFAULT: "#A35543",
          bg: "#FBEEE9",
        },
        gold: {
          DEFAULT: "#8A7B1E",
          bg: "#FFFCD4",
        },
        success: {
          DEFAULT: "#5E7A3E",
          bg: "#EEF3EC",
        },
        muted: {
          DEFAULT: "#D7E0D8",
          light: "#C3CBB6",
        },
      },
      fontFamily: {
        serif: ["Fraunces", "ui-serif", "Georgia", "serif"],
        sans: ["IBM Plex Sans", "system-ui", "sans-serif"],
        logo: ["Caveat", "cursive"],
      },
      borderRadius: {
        card: "16px",
        nav: "12px",
        pill: "999px",
      },
    },
  },
};

export default config;
