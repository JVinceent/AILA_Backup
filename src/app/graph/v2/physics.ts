// Graph 2 physics: hub spacing, orbital document rings, cooling, clause fans and camera.
// Everything here mutates plain objects held in refs, so the animation loop never
// touches React state.
import type { Layer, Scope, V2Graph, V2Node } from "./model";
import { inScope, layerOn } from "./model";

// ── Simulation ──────────────────────────────────────────────────────────────

export interface Sim { alpha: number }

export const ALPHA_DECAY = 0.955;  // ~120 ticks (about 2 s at 60 fps) from hot to settled
export const ALPHA_MIN = 0.004;

/** Space a hub claims: its document ring plus room for radial document labels. */
export const hubFootprint = (h: V2Node) => h.orbit + 60;

/** Deterministic starting positions: hubs on a wide ellipse sized by their footprints. */
export function seedPositions(g: V2Graph) {
  const hubs = g.nodes.filter(n => n.type === "hub");
  const total = hubs.reduce((a, h) => a + hubFootprint(h) * 2 + 36, 0);
  const R = total / (2 * Math.PI);
  hubs.forEach((h, i) => {
    const a = (i / hubs.length) * Math.PI * 2 - Math.PI / 2;
    h.x = Math.cos(a) * R * 1.3;
    h.y = Math.sin(a) * R * 0.75;
    h.vx = h.vy = 0;
  });
  for (const d of g.nodes) {
    if (d.type !== "doc") continue;
    const h = g.byId.get(d.hubId)!;
    d.x = h.x + Math.cos(d.angle) * d.slotR;
    d.y = h.y + Math.sin(d.angle) * d.slotR;
    d.vx = d.vy = 0;
  }
}

/**
 * One physics tick over visible hubs and documents. Returns false once cooled.
 *  - hubs: label-aware collision (footprint + padding) + inverse-square repulsion
 *    + gentle centering that is stronger vertically, so the layout spreads wide.
 *  - docs: springs to their slot on the parent's orbital ring.
 */
export function stepForces(g: V2Graph, sim: Sim, visible: (n: V2Node) => boolean, aspect = 1.8): boolean {
  if (sim.alpha < ALPHA_MIN) return false;
  const a = sim.alpha;
  const hubs = g.nodes.filter(n => n.type === "hub" && visible(n));

  for (let i = 0; i < hubs.length; i++) {
    const A = hubs[i];
    for (let j = i + 1; j < hubs.length; j++) {
      const B = hubs[j];
      let dx = B.x - A.x, dy = B.y - A.y;
      let d = Math.hypot(dx, dy);
      if (d < 0.01) { dx = 1; dy = 0; d = 1; }
      const ux = dx / d, uy = dy / d;
      // collision: footprints (ring + label room) must not overlap
      const min = hubFootprint(A) + hubFootprint(B) + 40;
      if (d < min) {
        const push = (min - d) * 0.35;
        if (A.fx === null) { A.x -= ux * push; A.y -= uy * push; }
        if (B.fx === null) { B.x += ux * push; B.y += uy * push; }
      }
      // long-range repulsion so hubs spread evenly with breathing room
      const f = Math.min(10, (200000 * a) / (d * d));
      A.vx -= ux * f; A.vy -= uy * f;
      B.vx += ux * f; B.vy += uy * f;
    }
  }

  for (const h of hubs) {
    if (h.fx !== null && h.fy !== null) { h.x = h.fx; h.y = h.fy; h.vx = h.vy = 0; continue; }
    // centering is weaker horizontally on wide screens, so hubs fill the width
    h.vx -= h.x * 0.008 * a;
    h.vy -= h.y * 0.008 * Math.max(1, aspect) ** 2 * a;
    h.vx *= 0.62; h.vy *= 0.62;
    h.x += h.vx; h.y += h.vy;
  }

  for (const d of g.nodes) {
    if (d.type !== "doc" || !visible(d)) continue;
    if (d.fx !== null && d.fy !== null) { d.x = d.fx; d.y = d.fy; d.vx = d.vy = 0; continue; }
    const h = g.byId.get(d.hubId)!;
    const tx = h.x + Math.cos(d.angle) * d.slotR, ty = h.y + Math.sin(d.angle) * d.slotR;
    d.vx = (d.vx + (tx - d.x) * 0.22) * 0.6;
    d.vy = (d.vy + (ty - d.y) * 0.22) * 0.6;
    d.x += d.vx; d.y += d.vy;
  }

  sim.alpha *= ALPHA_DECAY;
  if (sim.alpha < ALPHA_MIN) {
    // snap documents exactly onto their slots so the settled frame is crisp
    for (const d of g.nodes) {
      if (d.type !== "doc" || d.fx !== null) continue;
      const h = g.byId.get(d.hubId)!;
      d.x = h.x + Math.cos(d.angle) * d.slotR; d.y = h.y + Math.sin(d.angle) * d.slotR;
      d.vx = d.vy = 0;
    }
    for (const h of g.nodes) if (h.type === "hub") h.vx = h.vy = 0;
  }
  return true;
}

/** Run the simulation to rest synchronously (used before the first frame). */
export function settle(g: V2Graph, visible: (n: V2Node) => boolean, aspect = 1.8, rounds = 3) {
  for (let r = 0; r < rounds; r++) {
    const sim: Sim = { alpha: 1 };
    while (stepForces(g, sim, visible, aspect)) { /* cool down */ }
  }
}

export const reheat = (sim: Sim, to = 0.3) => { sim.alpha = Math.max(sim.alpha, to); };

// ── Clause tethering ────────────────────────────────────────────────────────

const GOLDEN = 2.39996323;

/**
 * Clauses are not simulated: they sit on a phyllotaxis spiral tethered to their
 * parent. Document clauses stay tight until the document is focused, then fan
 * outward (away from the hub). Hub-direct clauses fill the disc inside the ring.
 */
export function placeClauses(g: V2Graph) {
  for (const c of g.nodes) {
    if (c.type !== "clause" || !c.parentId) continue;
    const p = g.byId.get(c.parentId);
    if (!p) continue;
    if (p.type === "doc") {
      const s = 3.6 + p.spread * 4.4; // tight tether at rest, fans out when focused
      const reach = s * Math.sqrt(c.siblings + 0.6);
      const cx = p.x + Math.cos(p.angle) * reach * 0.9 * p.spread;
      const cy = p.y + Math.sin(p.angle) * reach * 0.9 * p.spread;
      const rad = s * Math.sqrt(c.idx + 0.6) + p.spread * 8;
      const a = c.idx * GOLDEN + p.angle;
      c.x = cx + Math.cos(a) * rad;
      c.y = cy + Math.sin(a) * rad;
    } else {
      const span = Math.max(6, p.inner - p.r - 14);
      const rad = p.r + 14 + (span * Math.sqrt(c.idx + 0.5)) / Math.sqrt(Math.max(1, c.siblings));
      const a = c.idx * GOLDEN;
      c.x = p.x + Math.cos(a) * rad;
      c.y = p.y + Math.sin(a) * rad;
    }
  }
}

// ── Visual state easing (visibility, semantic zoom, spotlight, fan spread) ─

export const LOD_ZOOM = 0.85;

export interface VisualInput {
  scope: Scope;
  layers: Record<Layer, boolean>;
  hovId: string | null;
  selId: string | null;
  k: number;
  reduced: boolean;
}

export const isShown = (n: V2Node, scope: Scope, layers: Record<Layer, boolean>) =>
  inScope(n, scope) && layerOn(n, layers);

/** Spotlight set: the focused node, its 1-hop neighbours, and for hubs the clauses of their documents. */
export function spotlightSet(g: V2Graph, focusId: string | null): Set<string> | null {
  if (!focusId || !g.byId.has(focusId)) return null;
  const set = new Set<string>([focusId]);
  for (const n of g.neighbors.get(focusId) ?? []) set.add(n);
  const f = g.byId.get(focusId)!;
  if (f.type === "hub") for (const d of g.children.get(focusId) ?? []) for (const c of g.children.get(d) ?? []) set.add(c);
  return set;
}

export function easeVisuals(g: V2Graph, v: VisualInput) {
  const rate = v.reduced ? 1 : 0.16;
  const ease = (cur: number, to: number) => (Math.abs(to - cur) < 0.002 ? to : cur + (to - cur) * rate);
  const focus = v.hovId ?? v.selId;
  const spot = spotlightSet(g, focus);
  const zoomedIn = v.k >= LOD_ZOOM;
  const hot = (id: string | null | undefined) => !!id && (id === v.hovId || id === v.selId);
  const sel = v.selId ? g.byId.get(v.selId) : undefined;

  for (const n of g.nodes) {
    n.vis = ease(n.vis, isShown(n, v.scope, v.layers) ? 1 : 0);
    n.spot = ease(n.spot, !spot || spot.has(n.id) ? 1 : 0.15);
    if (n.type === "hub") { n.lod = 1; n.lab = 1; continue; }
    if (n.type === "doc") {
      n.lod = 1;
      const fanned = hot(n.id) || (sel?.type === "clause" && sel.parentId === n.id);
      n.spread = ease(n.spread, fanned ? 1 : 0);
      n.lab = ease(n.lab, zoomedIn || hot(n.id) || hot(n.hubId) || fanned ? 1 : 0);
      continue;
    }
    // clauses: hidden at overview zoom unless their own document (or, for clauses
    // attached straight to a hub, their jurisdiction) is hovered or selected
    const show = zoomedIn || hot(n.id) || hot(n.parentId);
    n.lod = ease(n.lod, show ? 1 : 0);
    n.lab = ease(n.lab, hot(n.id) ? 1 : 0);
  }
}

// ── Camera ──────────────────────────────────────────────────────────────────

export interface Cam { x: number; y: number; k: number; tx: number; ty: number; tk: number }
export interface Pad { top: number; bottom: number; left: number; right: number }

/** Top: navbar. Bottom: Globe | Network switcher. Sides: breathing room. */
export const SAFE_PAD: Pad = { top: 96, bottom: 112, left: 80, right: 80 };
export const ZOOM_MIN = 0.25, ZOOM_MAX = 3;

export const clampZoom = (k: number) => Math.max(ZOOM_MIN, Math.min(ZOOM_MAX, k));

export function toScreen(cam: Cam, w: number, h: number, x: number, y: number): [number, number] {
  return [(x - cam.x) * cam.k + w / 2, (y - cam.y) * cam.k + h / 2];
}
export function toWorld(cam: Cam, w: number, h: number, sx: number, sy: number): [number, number] {
  return [(sx - w / 2) / cam.k + cam.x, (sy - h / 2) / cam.k + cam.y];
}

/** Camera centre that puts world point (x, y) in the middle of the padded viewport at zoom k. */
export function centerOn(x: number, y: number, k: number, w: number, h: number, pad: Pad) {
  const scx = (pad.left + (w - pad.right)) / 2, scy = (pad.top + (h - pad.bottom)) / 2;
  return { x: x - (scx - w / 2) / k, y: y - (scy - h / 2) / k, k };
}

/**
 * Fit the bounding box of the visible hubs (including their document rings and
 * name pills) into the viewport, with asymmetric padding for the navbar and the
 * bottom view switcher so edge hubs are never clipped.
 */
export function fitGraphToViewport(g: V2Graph, w: number, h: number, visible: (n: V2Node) => boolean, pad: Pad = SAFE_PAD) {
  const hubs = g.nodes.filter(n => n.type === "hub" && visible(n));
  if (!hubs.length || w <= 0 || h <= 0) return null;
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const n of hubs) {
    const ext = Math.max(n.orbit + 36, n.r + 40); // ring + doc hex
    x0 = Math.min(x0, n.x - ext); x1 = Math.max(x1, n.x + ext);
    y0 = Math.min(y0, n.y - ext); y1 = Math.max(y1, n.y + (n.docCount > 3 ? ext + 60 : n.r + 70)); // + name pill
  }
  const aw = Math.max(80, w - pad.left - pad.right), ah = Math.max(80, h - pad.top - pad.bottom);
  const k = clampZoom(Math.min(aw / (x1 - x0), ah / (y1 - y0), 1.6));
  return centerOn((x0 + x1) / 2, (y0 + y1) / 2, k, w, h, pad);
}

/** Zoom level that frames one hub with its whole ring. */
export function hubFrameZoom(hub: V2Node, w: number, h: number, pad: Pad) {
  const aw = w - pad.left - pad.right, ah = h - pad.top - pad.bottom;
  return clampZoom(Math.max(0.9, Math.min(1.8, Math.min(aw, ah) / (2 * (hub.orbit + 90)))));
}
