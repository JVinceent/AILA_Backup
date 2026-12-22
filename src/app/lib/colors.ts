import { NODE_PALETTE } from "../constants";
import type { GEdge, GNode } from "../types";

export function h2r(hex: string, a: number): string {
  const r = parseInt(hex.slice(1, 3), 16);
  const g = parseInt(hex.slice(3, 5), 16);
  const b = parseInt(hex.slice(5, 7), 16);
  return `rgba(${r},${g},${b},${a})`;
}

export function lighten(hex: string, amt: number): string {
  return `rgb(${Math.min(255, parseInt(hex.slice(1,3),16)+amt)},${Math.min(255, parseInt(hex.slice(3,5),16)+amt)},${Math.min(255, parseInt(hex.slice(5,7),16)+amt)})`;
}

export const PILLAR_COLORS: Record<string, string> = {
  "Cross-border data policies": "#818CF8",           // indigo
  "Domestic data protection & privacy": "#34D399",   // emerald
};

// Fuzzy pillar → colour so varied labels still map to the same family as the globe chips.
export const PILLAR_RX: Array<[RegExp, string]> = [
  [/cross[- ]?border/i, "#818CF8"],
  [/domestic|privacy|protection/i, "#34D399"],
  [/cyber|security/i, "#FBBF24"],
  [/competition|trade|market/i, "#F472B6"],
];

export const pillarColor = (name?: string) => {
  if (!name) return NODE_PALETTE.pillarless;
  if (PILLAR_COLORS[name]) return PILLAR_COLORS[name];
  const m = PILLAR_RX.find(([rx]) => rx.test(name));
  return m ? m[1] : NODE_PALETTE.pillarless;
};

export const pillarShort = (name: string) => name.replace(/ data policies| data protection.*/i, "").trim();

/** Convert the backend /graph payload into positioned GNode/GEdge (country → pillar → URL). */
