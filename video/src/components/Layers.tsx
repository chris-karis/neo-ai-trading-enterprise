import React from "react";
import { AbsoluteFill, interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";
import { theme } from "../theme";

// 1. Five-layer stack: Background Mesh
export const BgMesh: React.FC<{ accent?: string }> = ({ accent = theme.colors.primary }) => {
  const frame = useCurrentFrame();
  const d1 = Math.sin(frame / 45) * 60;
  const d2 = Math.cos(frame / 60) * 50;
  return (
    <AbsoluteFill style={{ background: theme.colors.bg, overflow: "hidden" }}>
      {/* Subtle grid lines */}
      <div
        style={{
          position: "absolute",
          inset: 0,
          backgroundImage:
            "linear-gradient(to right, rgba(255,255,255,0.03) 1px, transparent 1px), linear-gradient(to bottom, rgba(255,255,255,0.03) 1px, transparent 1px)",
          backgroundSize: "60px 60px",
          opacity: 0.6,
        }}
      />
      {/* Mesh glow 1 */}
      <div
        style={{
          position: "absolute",
          width: 900,
          height: 900,
          borderRadius: "50%",
          top: -300,
          left: -200 + d1,
          filter: "blur(90px)",
          background: `radial-gradient(circle, ${accent}33, transparent 65%)`,
        }}
      />
      {/* Mesh glow 2 */}
      <div
        style={{
          position: "absolute",
          width: 800,
          height: 800,
          borderRadius: "50%",
          bottom: -250,
          right: -150 - d2,
          filter: "blur(100px)",
          background: `radial-gradient(circle, ${theme.colors.accentCyan}22, transparent 65%)`,
        }}
      />
    </AbsoluteFill>
  );
};

// 2. Color Grade
export const Grade: React.FC = () => (
  <AbsoluteFill style={{ pointerEvents: "none" }}>
    <AbsoluteFill
      style={{
        backgroundColor: theme.colors.primary,
        mixBlendMode: "soft-light",
        opacity: 0.14,
      }}
    />
    <AbsoluteFill
      style={{
        background:
          "linear-gradient(180deg, rgba(0,0,0,0.15) 0%, transparent 25%, transparent 75%, rgba(0,0,0,0.3) 100%)",
      }}
    />
  </AbsoluteFill>
);

// 3. Film Grain
export const Grain: React.FC = () => {
  const frame = useCurrentFrame();
  const noise = `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='180' height='180'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.85' numOctaves='2'/%3E%3C/filter%3E%3Crect width='180' height='180' filter='url(%23n)' opacity='0.5'/%3E%3C/svg%3E")`;
  return (
    <AbsoluteFill
      style={{
        pointerEvents: "none",
        backgroundImage: noise,
        backgroundSize: "180px",
        backgroundPosition: `${(frame * 9) % 180}px ${(frame * 15) % 180}px`,
        opacity: 0.05,
        mixBlendMode: "overlay",
      }}
    />
  );
};

// 4. Vignette
export const Vignette: React.FC = () => (
  <AbsoluteFill
    style={{
      pointerEvents: "none",
      background:
        "radial-gradient(ellipse at center, transparent 52%, rgba(0,0,0,0.45) 100%)",
    }}
  />
);

// 5. Kinetic Text Reveal
export const KineticTitle: React.FC<{
  title: string;
  kicker?: string;
  delay?: number;
}> = ({ title, kicker, delay = 0 }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const kickerP = spring({ frame: frame - delay, fps, config: theme.spring.snappy });

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
      {kicker && (
        <div
          style={{
            fontFamily: theme.fonts.mono,
            fontSize: 18,
            fontWeight: 800,
            letterSpacing: "0.15em",
            color: theme.colors.primary,
            textTransform: "uppercase",
            opacity: kickerP,
            transform: `translateY(${interpolate(kickerP, [0, 1], [15, 0])}px)`,
          }}
        >
          {kicker}
        </div>
      )}
      <div style={{ display: "flex", flexWrap: "wrap", gap: 16 }}>
        {title.split(" ").map((word, i) => {
          const wp = spring({
            frame: frame - delay - 4 - i * 3,
            fps,
            config: theme.spring.snappy,
          });
          return (
            <span
              key={i}
              style={{
                fontFamily: theme.fonts.display,
                fontSize: 64,
                fontWeight: 800,
                letterSpacing: "-0.03em",
                color: theme.colors.text,
                display: "inline-block",
                opacity: wp,
                transform: `translateY(${interpolate(wp, [0, 1], [35, 0])}px) scale(${interpolate(
                  wp,
                  [0, 1],
                  [0.92, 1]
                )})`,
              }}
            >
              {word}
            </span>
          );
        })}
      </div>
    </div>
  );
};
