import { Easing, interpolate } from "remotion";
import { loadFont as loadSans } from "@remotion/google-fonts/DMSans";
import { loadFont as loadMono } from "@remotion/google-fonts/DMMono";

// Jetons du thème clair de src/app/globals.css (voir DESIGN.md) : la vidéo
// reprend exactement les couleurs du produit.
export const color = {
  primary: "#15803d",
  primaryForeground: "#ffffff",
  attention: "#b45309",
  background: "#f8f9fb",
  card: "#ffffff",
  muted: "#eef0f3",
  foreground: "#111418",
  mutedForeground: "#4a5160",
  border: "#dfe3e8",
} as const;

export const RADIUS = 8;

export const sans = loadSans("normal", { weights: ["400", "500", "600"], subsets: ["latin", "latin-ext"] }).fontFamily;
export const mono = loadMono("normal", { weights: ["400", "500"], subsets: ["latin"] }).fontFamily;

// Une seule courbe pour tout le film : sortie douce, sans rebond (DESIGN.md, Mouvement).
export const ease = Easing.bezier(0.16, 1, 0.3, 1);

/** 0 → 1 entre `start` et `start + duration` (en images), avec la courbe commune. */
export function progress(frame: number, start: number, duration = 18): number {
  return interpolate(frame, [start, start + duration], [0, 1], {
    easing: ease,
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
}

/** Style d'apparition : fondu et montée de quelques pixels. */
export function rise(frame: number, start: number, distance = 16, duration = 18): React.CSSProperties {
  const p = progress(frame, start, duration);
  return { opacity: p, transform: `translateY(${(1 - p) * distance}px)` };
}
