import React from "react";
import { AbsoluteFill, Img, interpolate, spring, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import { theme } from "../theme";
import { BgMesh, KineticTitle } from "../components/Layers";

export const SceneIntro: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps, durationInFrames } = useVideoConfig();

  // Entrance spring
  const badgeP = spring({ frame, fps, config: theme.spring.bouncy });
  const terminalP = spring({ frame: frame - 18, fps, config: theme.spring.smooth });

  // Ken Burns zoom on live terminal mockup
  const kbScale = interpolate(frame, [0, durationInFrames], [1, 1.08], {
    easing: theme.ease.inOut,
  });

  // Idle micro-float
  const floatY = Math.sin(frame / 22) * 6;

  // Scene exit
  const exitO = interpolate(frame, [durationInFrames - 12, durationInFrames], [1, 0], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const exitScale = interpolate(frame, [durationInFrames - 12, durationInFrames], [1, 1.06], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  return (
    <AbsoluteFill style={{ opacity: exitO, transform: `scale(${exitScale})` }}>
      <BgMesh accent={theme.colors.primary} />

      {/* Top Brand Bar */}
      <div
        style={{
          position: "absolute",
          top: 60,
          left: 100,
          right: 100,
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          opacity: badgeP,
          transform: `translateY(${interpolate(badgeP, [0, 1], [-30, 0])}px)`,
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
          <div
            style={{
              width: 38,
              height: 38,
              background: theme.colors.primary,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              color: "#FFF",
              fontWeight: 800,
              fontSize: 22,
              borderRadius: 6,
            }}
          >
            N
          </div>
          <span
            style={{
              fontFamily: theme.fonts.display,
              fontWeight: 800,
              fontSize: 22,
              letterSpacing: "0.08em",
              color: theme.colors.text,
            }}
          >
            NEO AI TRADING ENTERPRISE
          </span>
        </div>
        <div
          style={{
            fontFamily: theme.fonts.mono,
            fontSize: 14,
            fontWeight: 700,
            background: "rgba(255, 79, 0, 0.15)",
            border: `1px solid ${theme.colors.primary}`,
            color: theme.colors.primary,
            padding: "8px 18px",
            borderRadius: 20,
          }}
        >
          FOUNDATION MODEL v2.0
        </div>
      </div>

      {/* Hero Content Grid */}
      <div
        style={{
          position: "absolute",
          top: 150,
          left: 100,
          right: 100,
          display: "flex",
          flexDirection: "column",
          gap: 32,
        }}
      >
        <KineticTitle
          kicker="AUTONOMOUS QUANTITATIVE FOUNDATION MODEL"
          title="The Future of Financial Market Intelligence"
          delay={4}
        />

        {/* 3D Glass Floating Card Showcase */}
        <div
          style={{
            opacity: terminalP,
            transform: `translateY(${interpolate(terminalP, [0, 1], [60, floatY])}px) scale(${interpolate(
              terminalP,
              [0, 1],
              [0.92, 1]
            )})`,
            borderRadius: 18,
            overflow: "hidden",
            border: "1px solid rgba(255, 255, 255, 0.16)",
            boxShadow: `0 35px 80px -15px rgba(0, 0, 0, 0.85), 0 0 50px -10px ${theme.colors.glowOrange}`,
            background: "#080B10",
            height: 570,
            position: "relative",
          }}
        >
          <Img
            src={staticFile("images/neo_live_terminal.png")}
            style={{
              width: "100%",
              height: "100%",
              objectFit: "cover",
              transform: `scale(${kbScale})`,
            }}
          />
          {/* Glass Overlay Tag */}
          <div
            style={{
              position: "absolute",
              bottom: 24,
              left: 28,
              background: "rgba(10, 13, 20, 0.85)",
              backdropFilter: "blur(12px)",
              border: "1px solid rgba(255, 255, 255, 0.14)",
              borderRadius: 10,
              padding: "14px 24px",
              display: "flex",
              alignItems: "center",
              gap: 20,
            }}
          >
            <div>
              <div style={{ fontFamily: theme.fonts.mono, fontSize: 11, color: theme.colors.textDim }}>
                INFERENCE SPEED
              </div>
              <div
                style={{
                  fontFamily: theme.fonts.mono,
                  fontSize: 20,
                  fontWeight: 800,
                  color: theme.colors.accentEmerald,
                }}
              >
                1.64s on CPU
              </div>
            </div>
            <div style={{ width: 1, height: 32, background: "rgba(255,255,255,0.15)" }} />
            <div>
              <div style={{ fontFamily: theme.fonts.mono, fontSize: 11, color: theme.colors.textDim }}>
                ARCHITECTURE
              </div>
              <div
                style={{
                  fontFamily: theme.fonts.mono,
                  fontSize: 20,
                  fontWeight: 800,
                  color: theme.colors.primary,
                }}
              >
                BSQ + RoPE + LayerKVCache
              </div>
            </div>
          </div>
        </div>
      </div>
    </AbsoluteFill>
  );
};
