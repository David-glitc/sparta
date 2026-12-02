import React from "react";
import { Composition } from "remotion";
import { SpartaLaunchVideo } from "./SpartaLaunchVideo";

export const RemotionRoot: React.FC = () => {
  return (
    <Composition
      id="SpartaLaunch"
      component={SpartaLaunchVideo}
      durationInFrames={720}
      fps={30}
      width={1920}
      height={1080}
    />
  );
};
