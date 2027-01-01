// Sheet geometry and match shape for Frostline Button.
export const W = 1280;
export const H = 720;
export const SHEET = { x: 56, y: 118, w: 1168, h: 452 };
export const HOUSE = { x: 982, y: 344, r: 168 };
export const HACK = { x: 150, y: 344 };
export const STONE_R = 21;
export const ENDS = 4;
export const STONES_PER_TEAM = 4;
export const TEAMS = [
  { id: "you", name: "YOU", club: "FROSTLINE", main: "#e63946", dark: "#8f1622", light: "#ffb3ba" },
  { id: "ai", name: "AURORA AC", club: "AURORA AC", main: "#1d7fe0", dark: "#0b3f78", light: "#a9d8ff" }
];
export const SHOT_CALLS = ["DRAW TO THE BUTTON", "GUARD THE HOUSE", "TAKEOUT!", "FREEZE ON IT", "RAISE IT IN", "HIT AND ROLL"];
export const WEIGHT_MARKS = [
  { v: 0.34, label: "GUARD" },
  { v: 0.52, label: "DRAW" },
  { v: 0.68, label: "BUTTON" },
  { v: 0.86, label: "TAKEOUT" },
  { v: 1.0, label: "PEEL" }
];
export function clamp(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }
export function dist(a, b) { return Math.hypot(a.x - b.x, a.y - b.y); }
export function seeded(seed) {
  let s = (seed * 2654435761) >>> 0;
  return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
}
