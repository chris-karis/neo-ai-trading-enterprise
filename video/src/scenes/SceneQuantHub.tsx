import React from "react";
import { AbsoluteFill, Img, interpolate, spring, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import { theme } from "../theme";
import { BgMesh, KineticTitle } from "../components/Layers";

export const SceneQuantHub: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps, durationInFrames } = useVideoConfig();

  const img1P = spring({ frame: frame - 8, fps, config: theme.spring.smooth });
  const img2P = spring({ frame: frame - 18, fps, config: theme.spring.smooth });

  // Staggered pill badges
  const pills = [
    "Crypto Majors",
    "Forex G10",
    "Precious Metals",
    "Energy & Crude",
    "Global Indices",
    "China A-Shares",
    "Deriv Synthetics (24/7)",
  ];

  const exitO = interpolate(frame, [durationInFrames - 10, durationInFrames], [1, 0], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  return (
    <AbsoluteFill style={{ opacity: exitO }}>
      <BgMesh accent={theme.colors.accentEmerald} />

      <div
        style={{
          position: "absolute",
          top: 70,
          left: 100,
          right: 100,
          display: "flex",
          flexDirection: "column",
          gap: 24,
        }}
      >
        <KineticTitle
          kicker="INSTITUTIONAL QUANT HUB"
          title="12-Asset Alpha Scanner & Walk-Forward Lab"
          delay={2}
        />

        {/* Asset Tags Carousel */}
        <div style={{ display: "flex", gap: 12, flexWrap: "wrap" }}>
          {pills.map((pill, i) => {
            const p = spring({ frame: frame - 8 - i * 3, fps, config: theme.spring.snappy });
            return (
              <span
                key={i}
                style={{
                  fontFamily: theme.fonts.mono,
                  fontSize: 13,
                  fontWeight: 700,
                  padding: "6px 16px",
                  borderRadius: 20,
                  background: "rgba(0, 245, 160, 0.12)",
                  border: `1px solid ${theme.colors.accentEmerald}`,
                  color: theme.colors.accentEmerald,
                  opacity: p,
                  transform: `scale(${interpolate(p, [0, 1], [0.8, 1])})`,
                }}
              >
                {pill}
              </span>
            );
          })}
        </div>

        {/* 2-Card Showcase: Alpha Scanner & Walk-Forward Backtester */}
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 32, marginTop: 10 }}>
          <div
            style={{
              opacity: img1P,
              transform: `translateY(${interpolate(img1P, [0, 1], [40, 0])}px)`,
              borderRadius: 16,
              overflow: "hidden",
              border: "1px solid rgba(255, 255, 255, 0.16)",
              boxShadow: `0 25px 60px -15px rgba(0, 0, 0, 0.85), 0 0 35px -10px ${theme.colors.glowEmerald}`,
              height: 520,
              background: "#080B10",
            }}
          >
            <Img
              src={staticFile("images/neo_live_quanthub_alpha.png")}
              style={{ width: "100%", height: "100%", objectFit: "cover" }}
            />
          </div>

          <div
            style={{
              opacity: img2P,
              transform: `translateY(${interpolate(img2P, [0, 1], [40, 0])}px)`,
              borderRadius: 16,
              overflow: "hidden",
              border: "1px solid rgba(255, 255, 255, 0.16)",
              boxShadow: `0 25px 60px -15px rgba(0, 0, 0, 0.85), 0 0 35px -10px ${theme.colors.glowCyan}`,
              height: 520,
              background: "#080B10",
            }}
          >
            <Img
              src={staticFile("images/neo_live_quanthub_backtest.png")}
              style={{ width: "100%", height: "100%", objectFit: "cover" }}
            />
          </div>
        </div>
      </div>
    </AbsoluteFill>
  );
};
