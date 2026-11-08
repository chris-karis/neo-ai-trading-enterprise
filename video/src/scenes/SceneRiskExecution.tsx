import React from "react";
import { AbsoluteFill, Img, interpolate, spring, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import { theme } from "../theme";
import { BgMesh, KineticTitle } from "../components/Layers";

export const SceneRiskExecution: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps, durationInFrames } = useVideoConfig();

  const img1P = spring({ frame: frame - 10, fps, config: theme.spring.smooth });
  const img2P = spring({ frame: frame - 22, fps, config: theme.spring.smooth });

  const exitO = interpolate(frame, [durationInFrames - 10, durationInFrames], [1, 0], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  return (
    <AbsoluteFill style={{ opacity: exitO }}>
      <BgMesh accent={theme.colors.accentRose} />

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
          kicker="CAPITAL PRESERVATION & HARD CIRCUIT BREAKERS"
          title="Fractional Kelly, Monte Carlo & PostgreSQL 18"
          delay={2}
        />

        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 32, marginTop: 10 }}>
          {/* Card 1: Vectorized Monte Carlo simulation */}
          <div
            style={{
              opacity: img1P,
              transform: `translateX(${interpolate(img1P, [0, 1], [-40, 0])}px)`,
              borderRadius: 16,
              overflow: "hidden",
              border: "1px solid rgba(255, 255, 255, 0.16)",
              boxShadow: "0 25px 60px -15px rgba(0, 0, 0, 0.85)",
              height: 520,
              background: "#080B10",
            }}
          >
            <Img
              src={staticFile("images/neo_monte_carlo_var.png")}
              style={{ width: "100%", height: "100%", objectFit: "cover" }}
            />
          </div>

          {/* Card 2: Dual Engine PostgreSQL 18 + Broker Bridge */}
          <div
            style={{
              opacity: img2P,
              transform: `translateX(${interpolate(img2P, [0, 1], [40, 0])}px)`,
              borderRadius: 16,
              overflow: "hidden",
              border: "1px solid rgba(255, 255, 255, 0.16)",
              boxShadow: "0 25px 60px -15px rgba(0, 0, 0, 0.85)",
              height: 520,
              background: "#080B10",
            }}
          >
            <Img
              src={staticFile("images/neo_live_quanthub_broker_db.png")}
              style={{ width: "100%", height: "100%", objectFit: "cover" }}
            />
          </div>
        </div>
      </div>
    </AbsoluteFill>
  );
};
