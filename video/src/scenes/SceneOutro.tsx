import React from "react";
import { AbsoluteFill, interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";
import { theme } from "../theme";
import { BgMesh } from "../components/Layers";

export const SceneOutro: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const logoP = spring({ frame: frame - 6, fps, config: theme.spring.bouncy });
  const titleP = spring({ frame: frame - 18, fps, config: theme.spring.snappy });
  const linksP = spring({ frame: frame - 28, fps, config: theme.spring.smooth });

  // Staggered radial rays
  const rays = 16;

  return (
    <AbsoluteFill>
      <BgMesh accent={theme.colors.primary} />

      {/* Radial Spark Background Behind Logo */}
      <div
        style={{
          position: "absolute",
          left: "50%",
          top: "38%",
          width: 300,
          height: 300,
          transform: "translate(-50%, -50%)",
        }}
      >
        {Array.from({ length: rays }).map((_, i) => {
          const p = spring({ frame: frame - 4 - i * 1.2, fps, config: theme.spring.snappy });
          return (
            <div
              key={i}
              style={{
                position: "absolute",
                left: "50%",
                top: "50%",
                width: 6,
                height: 180 * p,
                background: theme.colors.primary,
                borderRadius: 4,
                opacity: 0.35,
                transformOrigin: "50% 0%",
                transform: `translateX(-50%) rotate(${(360 / rays) * i}deg) translateY(60px)`,
              }}
            />
          );
        })}
      </div>

      {/* Centered Brand Presentation */}
      <div
        style={{
          position: "absolute",
          inset: 0,
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          gap: 20,
        }}
      >
        {/* Glowing Logo Icon */}
        <div
          style={{
            width: 110,
            height: 110,
            borderRadius: 22,
            background: theme.colors.primary,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            color: "#FFF",
            fontSize: 64,
            fontWeight: 800,
            boxShadow: `0 20px 50px -10px ${theme.colors.glowOrange}`,
            opacity: logoP,
            transform: `scale(${interpolate(logoP, [0, 1], [0.6, 1])}) rotate(${interpolate(
              logoP,
              [0, 1],
              [-30, 0]
            )}deg)`,
          }}
        >
          N
        </div>

        {/* Title & Subtitle */}
        <div
          style={{
            textAlign: "center",
            opacity: titleP,
            transform: `translateY(${interpolate(titleP, [0, 1], [30, 0])}px)`,
          }}
        >
          <h1
            style={{
              fontFamily: theme.fonts.display,
              fontSize: 54,
              fontWeight: 800,
              letterSpacing: "-0.03em",
              color: theme.colors.text,
              marginBottom: 10,
            }}
          >
            NEO AI TRADING ENTERPRISE
          </h1>
          <p
            style={{
              fontFamily: theme.fonts.mono,
              fontSize: 18,
              fontWeight: 600,
              color: theme.colors.textDim,
              letterSpacing: "0.08em",
            }}
          >
            FOUNDATION MODEL • SENTINEL AUTONOMOUS BOT • QUANT HUB
          </p>
        </div>

        {/* Access & Licensing Badges */}
        <div
          style={{
            display: "flex",
            gap: 20,
            marginTop: 20,
            opacity: linksP,
            transform: `translateY(${interpolate(linksP, [0, 1], [25, 0])}px)`,
          }}
        >
          <div
            style={{
              background: "rgba(255, 79, 0, 0.15)",
              border: `1px solid ${theme.colors.primary}`,
              color: theme.colors.primary,
              padding: "12px 28px",
              borderRadius: 30,
              fontFamily: theme.fonts.mono,
              fontSize: 15,
              fontWeight: 700,
            }}
          >
            🔒 PROPRIETARY CLOSED-SOURCE LICENSE
          </div>
          <div
            style={{
              background: "rgba(0, 245, 160, 0.15)",
              border: `1px solid ${theme.colors.accentEmerald}`,
              color: theme.colors.accentEmerald,
              padding: "12px 28px",
              borderRadius: 30,
              fontFamily: theme.fonts.mono,
              fontSize: 15,
              fontWeight: 700,
            }}
          >
            📘 60-PAGE INSTITUTIONAL MANUAL
          </div>
        </div>
      </div>
    </AbsoluteFill>
  );
};
