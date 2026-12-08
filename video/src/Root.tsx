import { Composition } from "remotion";
import { AutomerioVideo, DURATION, FPS } from "./Video";

// Deux formats du même film : site et YouTube (16:9), Instagram et TikTok (9:16).
export const RemotionRoot = () => (
  <>
    <Composition
      id="Paysage"
      component={AutomerioVideo}
      durationInFrames={DURATION}
      fps={FPS}
      width={1920}
      height={1080}
    />
    <Composition
      id="Portrait"
      component={AutomerioVideo}
      durationInFrames={DURATION}
      fps={FPS}
      width={1080}
      height={1920}
    />
  </>
);
