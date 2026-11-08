import React from "react";
import { AbsoluteFill, Img, interpolate, spring, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import { theme } from "../theme";
import { BgMesh, KineticTitle } from "../components/Layers";

export const SceneFoundation: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps, durationInFrames } = useVideoConfig();

  const card1P = spring({ frame: frame - 10, fps, config: theme.spring.smooth });
  const card2P = spring({ frame: frame - 22, fps, config: theme.spring.smooth });

  // Animated counter for context length
  const ctxVal = interpolate(
    spring({ frame: frame - 20, fps, config: { damping: 24, stiffness: 80 } }),
    [0, 1],
    [0, 512]
  );

  const exitO = interpolate(frame, [durationInFrames - 10, durationInFrames], [1, 0], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  return (
    <AbsoluteFill style={{ opacity: exitO }}>
      <BgMesh accent={theme.colors.accentCyan} />

      <div
        style={{
          position: "absolute",
          top: 80,
          left: 100,
          right: 100,
          display: "flex",
          flexDirection: "column",
          gap: 28,
        }}
      >
        <KineticTitle
          kicker="DEEP LEARNING ARCHITECTURE"
          title="Hierarchical BSQ Tokenization & 120-Step Forecasts"
          delay={2}
        />

        <div style={{ display: "grid", gridTemplateColumns: "1.2fr 0.8fr", gap: 36, marginTop: 10 }}>
          {/* Main Visual Plate: Forecast Fan */}
          <div
            style={{
              opacity: card1P,
              transform: `translateX(${interpolate(card1P, [0, 1], [-50, 0])}px)`,
              borderRadius: 16,
              overflow: "hidden",
              border: "1px solid rgba(255, 255, 255, 0.16)",
              boxShadow: `0 30px 70px -15px rgba(0, 0, 0, 0.85), 0 0 40px -10px ${theme.colors.glowCyan}`,
              height: 600,
              background: "#080B10",
            }}
          >
            <Img
              src={staticFile("images/neo_forecast_fan.png")}
              style={{ width: "100%", height: "100%", objectFit: "cover" }}
            />
          </div>

          {/* Metric Telemetry Cards Stack */}
          <div
            style={{
              display: "flex",
              flexDirection: "column",
              gap: 20,
              opacity: card2P,
              transform: `translateX(${interpolate(card2P, [0, 1], [50, 0])}px)`,
            }}
          >
            {/* Card 1: Tokenizer */}
            <div
              style={{
                background: theme.colors.cardBg,
                border: `1px solid ${theme.colors.cardBorder}`,
                borderRadius: 14,
                padding: "24px 28px",
              }}
            >
              <div
                style={{
                  fontFamily: theme.fonts.mono,
                  fontSize: 12,
                  color: theme.colors.primary,
                  fontWeight: 700,
                  marginBottom: 6,
                }}
              >
                BINARY SPHERICAL QUANTIZATION
              </div>
              <div
                style={{
                  fontFamily: theme.fonts.display,
                  fontSize: 28,
                  fontWeight: 800,
                  color: theme.colors.text,
                  marginBottom: 8,
                }}
              >
                s1 + s2 Subtokens
              </div>
              <p
                style={{
                  fontFamily: theme.fonts.body,
                  fontSize: 14,
                  color: theme.colors.textDim,
                  lineHeight: 1.5,
                }}
              >
                Encodes continuous 6D OHLCVA time series onto the unit hypersphere S^(K-1) with zero lookahead
                leakage.
              </p>
            </div>

            {/* Card 2: Empirical Quantiles */}
            <div
              style={{
                background: theme.colors.cardBg,
                border: `1px solid ${theme.colors.cardBorder}`,
                borderRadius: 14,
                padding: "24px 28px",
              }}
            >
              <div
                style={{
                  fontFamily: theme.fonts.mono,
                  fontSize: 12,
                  color: theme.colors.accentEmerald,
                  fontWeight: 700,
                  marginBottom: 6,
                }}
              >
                UNCERTAINTY ENVELOPE
              </div>
              <div
                style={{
                  fontFamily: theme.fonts.display,
                  fontSize: 28,
                  fontWeight: 800,
                  color: theme.colors.text,
                  marginBottom: 8,
                }}
              >
                p10 • p50 • p90 Cones
              </div>
              <p
                style={{
                  fontFamily: theme.fonts.body,
                  fontSize: 14,
                  color: theme.colors.textDim,
                  lineHeight: 1.5,
                }}
              >
                Outputs empirical probability distributions rather than fragile point predictions.
              </p>
            </div>

            {/* Card 3: Context Window */}
            <div
              style={{
                background: theme.colors.cardBg,
                border: `1px solid ${theme.colors.cardBorder}`,
                borderRadius: 14,
                padding: "24px 28px",
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
              }}
            >
              <div>
                <div
                  style={{
                    fontFamily: theme.fonts.mono,
                    fontSize: 12,
                    color: theme.colors.textDim,
                    marginBottom: 4,
                  }}
                >
                  CONTEXT HORIZON
                </div>
                <div
                  style={{
                    fontFamily: theme.fonts.display,
                    fontSize: 34,
                    fontWeight: 800,
                    color: theme.colors.accentCyan,
                    fontVariantNumeric: "tabular-nums",
                  }}
                >
                  {Math.round(ctxVal)} Bars
                </div>
              </div>
              <div
                style={{
                  background: "rgba(56, 189, 248, 0.15)",
                  color: theme.colors.accentCyan,
                  padding: "8px 16px",
                  borderRadius: 8,
                  fontFamily: theme.fonts.mono,
                  fontSize: 14,
                  fontWeight: 700,
                }}
              >
                O(1) CACHED
              </div>
            </div>
          </div>
        </div>
      </div>
    </AbsoluteFill>
  );
};
