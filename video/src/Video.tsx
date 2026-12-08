import type { ComponentType } from "react";
import { AbsoluteFill, Sequence, interpolate, useCurrentFrame, useVideoConfig } from "remotion";
import { AssistantAnswers, CallSummary, CalendarBooking, CustomerSms, IncomingCall, Mark, Outro } from "./scenes";
import { color, sans } from "./theme";

export const FPS = 30;

// Durées en images (30 par seconde) : 30 s au total.
const SCENES: { id: string; component: ComponentType; frames: number }[] = [
  { id: "appel", component: IncomingCall, frames: 105 },
  { id: "assistant", component: AssistantAnswers, frames: 195 },
  { id: "resume", component: CallSummary, frames: 150 },
  { id: "agenda", component: CalendarBooking, frames: 150 },
  { id: "sms", component: CustomerSms, frames: 150 },
  { id: "fin", component: Outro, frames: 150 },
];

export const DURATION = SCENES.reduce((sum, s) => sum + s.frames, 0);

const FADE = 10;

// Fondu d'entrée et de sortie de chaque scène, sans glissement latéral.
function Fade({ frames, children }: { frames: number; children: React.ReactNode }) {
  const frame = useCurrentFrame();
  const opacity = interpolate(frame, [0, FADE, frames - FADE, frames], [0, 1, 1, 0], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  return <AbsoluteFill style={{ opacity }}>{children}</AbsoluteFill>;
}

export function AutomerioVideo() {
  const { width, height } = useVideoConfig();
  const portrait = height > width;
  let from = 0;
  const outroStart = DURATION - SCENES[SCENES.length - 1].frames;

  return (
    <AbsoluteFill style={{ background: color.background, fontFamily: sans }}>
      {SCENES.map(({ id, component: Scene, frames }) => {
        const start = from;
        from += frames;
        return (
          <Sequence key={id} from={start} durationInFrames={frames} name={id}>
            <Fade frames={frames}>
              <Scene />
            </Fade>
          </Sequence>
        );
      })}
      {/* Signature discrète pendant les étapes, retirée au plan de fin. */}
      <Sequence durationInFrames={outroStart} name="logo">
        <Fade frames={outroStart}>
          <div
            style={{
              position: "absolute",
              top: portrait ? 96 : 64,
              left: portrait ? 96 : 140,
              display: "flex",
              alignItems: "center",
              gap: 12,
              fontSize: 30,
              fontWeight: 600,
              letterSpacing: "-0.01em",
              color: color.foreground,
            }}
          >
            <Mark size={40} />
            Automerio
          </div>
        </Fade>
      </Sequence>
    </AbsoluteFill>
  );
}
