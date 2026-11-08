import { Easing } from "remotion";

export const theme = {
  colors: {
    bg: "#05070A",
    bgAlt: "#0A0D14",
    cardBg: "rgba(13, 17, 23, 0.85)",
    cardBorder: "rgba(255, 255, 255, 0.12)",
    primary: "#FF4F00", // International Orange / Neo Hero Color
    accentCyan: "#38BDF8", // Quantitative Cyan
    accentEmerald: "#00F5A0", // Profit Emerald
    accentRose: "#FF3366", // Drawdown Rose
    text: "#FFFFFF",
    textDim: "#94A3B8",
    glowOrange: "rgba(255, 79, 0, 0.45)",
    glowEmerald: "rgba(0, 245, 160, 0.35)",
    glowCyan: "rgba(56, 189, 248, 0.35)",
  },
  fonts: {
    display: '"Inter", "Helvetica Neue", -apple-system, sans-serif',
    body: '"Inter", "Helvetica Neue", -apple-system, sans-serif',
    mono: '"JetBrains Mono", "Courier New", monospace',
  },
  ease: {
    out: Easing.bezier(0.16, 1, 0.3, 1), // easeOutExpo
    inOut: Easing.bezier(0.83, 0, 0.17, 1), // easeInOutQuint
    in: Easing.bezier(0.7, 0, 0.84, 0),
  },
  spring: {
    snappy: { damping: 14, stiffness: 160, mass: 0.6 },
    smooth: { damping: 20, stiffness: 90, mass: 1 },
    bouncy: { damping: 11, stiffness: 170, mass: 0.7 },
  },
} as const;
