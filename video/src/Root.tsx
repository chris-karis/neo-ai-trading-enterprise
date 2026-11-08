import React from "react";
import { Composition } from "remotion";
import { NeoShowcaseVideo } from "./Video";

export const Root: React.FC = () => {
  return (
    <>
      <Composition
        id="NeoShowcase"
        component={NeoShowcaseVideo}
        durationInFrames={540} // 18 seconds @ 30 FPS
        fps={30}
        width={1920}
        height={1080}
      />
    </>
  );
};
