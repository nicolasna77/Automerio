import type { ReactNode } from "react";
import { useCurrentFrame, useVideoConfig } from "remotion";
import { RADIUS, color, mono, rise, sans } from "./theme";

export function useIsPortrait(): boolean {
  const { width, height } = useVideoConfig();
  return height > width;
}

// Une scène : la légende (numéro d'étape, repère horaire, phrase) et le visuel.
// Paysage : légende à gauche, visuel à droite. Portrait : légende en haut.
export function Stage({
  step,
  meta,
  caption,
  visualWidth,
  children,
}: {
  step?: number;
  meta?: string;
  caption: string;
  /** Largeur du visuel avant agrandissement : en portrait, il remplit la largeur utile. */
  visualWidth: number;
  children: ReactNode;
}) {
  const frame = useCurrentFrame();
  const portrait = useIsPortrait();
  const scale = portrait ? Math.min(1.6, 880 / visualWidth) : 1.4;

  return (
    <div
      style={{
        position: "absolute",
        inset: 0,
        display: "flex",
        flexDirection: portrait ? "column" : "row",
        alignItems: "center",
        gap: portrait ? 96 : 120,
        padding: portrait ? "220px 96px 160px" : "120px 140px",
        fontFamily: sans,
      }}
    >
      <div style={{ width: portrait ? "100%" : 600, flexShrink: 0 }}>
        {(step !== undefined || meta) && (
          <div style={{ display: "flex", alignItems: "center", gap: 16, marginBottom: 32, ...rise(frame, 0) }}>
            {step !== undefined && (
              <span
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  justifyContent: "center",
                  width: 48,
                  height: 48,
                  borderRadius: 24,
                  background: color.primary,
                  color: color.primaryForeground,
                  fontFamily: mono,
                  fontSize: 22,
                  fontWeight: 500,
                }}
              >
                {step}
              </span>
            )}
            {meta && (
              <span style={{ fontFamily: mono, fontSize: 26, color: color.mutedForeground, fontVariantNumeric: "tabular-nums" }}>
                {meta}
              </span>
            )}
          </div>
        )}
        <h1
          style={{
            margin: 0,
            fontSize: portrait ? 68 : 64,
            lineHeight: 1.12,
            fontWeight: 500,
            letterSpacing: "-0.02em",
            color: color.foreground,
            textWrap: "balance",
            ...rise(frame, 4, 20),
          }}
        >
          {caption}
        </h1>
      </div>
      <div style={{ flex: 1, display: "flex", alignItems: "center", justifyContent: "center", alignSelf: "stretch" }}>
        <div style={{ transform: `scale(${scale})` }}>{children}</div>
      </div>
    </div>
  );
}

export function Card({ children, width, style }: { children: ReactNode; width: number; style?: React.CSSProperties }) {
  return (
    <div
      style={{
        width,
        background: color.card,
        border: `1px solid ${color.border}`,
        borderRadius: RADIUS,
        boxShadow: "0 1px 2px rgba(17,20,24,0.04), 0 8px 24px rgba(17,20,24,0.06)",
        fontFamily: sans,
        color: color.foreground,
        ...style,
      }}
    >
      {children}
    </div>
  );
}

// Téléphone stylisé : un objet, pas une capture ; coins de l'appareil, pas de l'interface.
export function Phone({ children }: { children: ReactNode }) {
  return (
    <div
      style={{
        width: 320,
        height: 560,
        borderRadius: 44,
        padding: 10,
        background: color.foreground,
        boxShadow: "0 24px 48px rgba(17,20,24,0.18)",
      }}
    >
      <div
        style={{
          position: "relative",
          width: "100%",
          height: "100%",
          borderRadius: 34,
          overflow: "hidden",
          background: color.background,
          fontFamily: sans,
        }}
      >
        {children}
      </div>
    </div>
  );
}
