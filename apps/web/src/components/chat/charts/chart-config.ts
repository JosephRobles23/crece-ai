import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  BarElement,
  LineElement,
  PointElement,
  ArcElement,
  RadialLinearScale,
  Filler,
  Tooltip,
  Legend,
} from "chart.js";

ChartJS.register(
  CategoryScale,
  LinearScale,
  BarElement,
  LineElement,
  PointElement,
  ArcElement,
  RadialLinearScale,
  Filler,
  Tooltip,
  Legend,
);

function getCssVar(name: string): string {
  if (typeof window === "undefined") return "#333";
  return getComputedStyle(document.documentElement).getPropertyValue(name).trim() || "#333";
}

export function getThemeColors() {
  return {
    olive: getCssVar("--olive"),
    lime: getCssVar("--lime"),
    terracotta: getCssVar("--terracotta"),
    gold: getCssVar("--gold"),
    ivory: getCssVar("--ivory"),
    border: getCssVar("--border"),
    muted: getCssVar("--muted-foreground"),
    foreground: getCssVar("--foreground"),
  };
}

export const CHART_PALETTE = [
  () => getCssVar("--lime"),
  () => getCssVar("--olive"),
  () => getCssVar("--gold"),
  () => getCssVar("--terracotta"),
  () => "#702D1E",
  () => getCssVar("--muted-foreground"),
];

export function resolvedPalette(count: number): string[] {
  return Array.from({ length: count }, (_, i) => CHART_PALETTE[i % CHART_PALETTE.length]());
}

export const BASE_OPTIONS = {
  responsive: true,
  maintainAspectRatio: false,
  plugins: {
    legend: { display: false },
    tooltip: {
      backgroundColor: "rgba(13, 46, 26, 0.92)",
      titleFont: { family: "IBM Plex Sans, sans-serif", size: 12 },
      bodyFont: { family: "IBM Plex Sans, sans-serif", size: 11 },
      cornerRadius: 8,
      padding: 10,
    },
  },
  animation: { duration: 500 },
} as const;
