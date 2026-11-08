import React from "react";
import { AbsoluteFill, Audio, Sequence, staticFile } from "remotion";
import { SceneIntro } from "./scenes/SceneIntro";
import { SceneFoundation } from "./scenes/SceneFoundation";
import { SceneQuantHub } from "./scenes/SceneQuantHub";
import { SceneRiskExecution } from "./scenes/SceneRiskExecution";
import { SceneOutro } from "./scenes/SceneOutro";
import { Grade, Grain, Vignette } from "./components/Layers";

export const NeoShowcaseVideo: React.FC = () => {
  return (
    <AbsoluteFill style={{ backgroundColor: "#05070A" }}>
      {/* Sound Design: 120 BPM Cyberpunk Driving Soundtrack */}
      <Audio src={staticFile("sfx/music.wav")} volume={0.65} />

      {/* Synchronized SFX Hits on Scene Entrances */}
      {/* Scene 1 Whoosh + Kick Hit */}
      <Sequence from={0} durationInFrames={30}>
        <Audio src={staticFile("sfx/whoosh.wav")} volume={0.8} />
      </Sequence>
      <Sequence from={5} durationInFrames={20}>
        <Audio src={staticFile("sfx/kick.wav")} volume={0.9} />
      </Sequence>

      {/* Scene 2 Transition (Frame 105) */}
      <Sequence from={102} durationInFrames={30}>
        <Audio src={staticFile("sfx/whoosh.wav")} volume={0.7} />
      </Sequence>
      <Sequence from={105} durationInFrames={20}>
        <Audio src={staticFile("sfx/kick.wav")} volume={0.85} />
      </Sequence>

      {/* Scene 3 Transition (Frame 210) */}
      <Sequence from={207} durationInFrames={30}>
        <Audio src={staticFile("sfx/whoosh.wav")} volume={0.7} />
      </Sequence>
      <Sequence from={210} durationInFrames={20}>
        <Audio src={staticFile("sfx/kick.wav")} volume={0.85} />
      </Sequence>

      {/* Scene 4 Transition (Frame 315) */}
      <Sequence from={312} durationInFrames={30}>
        <Audio src={staticFile("sfx/whoosh.wav")} volume={0.7} />
      </Sequence>
      <Sequence from={315} durationInFrames={20}>
        <Audio src={staticFile("sfx/kick.wav")} volume={0.85} />
      </Sequence>

      {/* Scene 5 Outro Climax (Frame 420) */}
      <Sequence from={417} durationInFrames={30}>
        <Audio src={staticFile("sfx/whoosh.wav")} volume={0.75} />
      </Sequence>
      <Sequence from={420} durationInFrames={20}>
        <Audio src={staticFile("sfx/kick.wav")} volume={1.0} />
      </Sequence>

      {/* Visual Scenes Sequence (Total 540 frames = 18 seconds @ 30 FPS) */}
      <Sequence from={0} durationInFrames={108}>
        <SceneIntro />
      </Sequence>
      <Sequence from={105} durationInFrames={108}>
        <SceneFoundation />
      </Sequence>
      <Sequence from={210} durationInFrames={108}>
        <SceneQuantHub />
      </Sequence>
      <Sequence from={315} durationInFrames={108}>
        <SceneRiskExecution />
      </Sequence>
      <Sequence from={420} durationInFrames={120}>
        <SceneOutro />
      </Sequence>

      {/* Mandatory Top-Level Visual Finishers: Color Grade + Film Grain + Vignette */}
      <Grade />
      <Grain />
      <Vignette />
    </AbsoluteFill>
  );
};
