// Graph 2 renderer: crisp vector drawing on a HiDPI canvas. No shadowBlur, no radial halos.
import { SMALL_HUB, nodeColor, v2Palette } from "./model";
import type { V2Edge, V2Graph, V2Node, V2Palette } from "./model";
import type { Cam } from "./physics";

export interface FrameInput {
  cam: Cam;
  w: number; h: number; dpr: number;
  hovId: string | null;
  selId: string | null;
  now: number;
  reduced: boolean;
  dimmed: boolean;
  /** Screen areas covered by HUD panels: optional labels are never placed there. */
  avoid: Rect[];
}

const MONO = `"JetBrains Mono", ui-monospace, SFMono-Regular, Menlo, monospace`;
const SANS = `Inter, ui-sans-serif, system-ui, sans-serif`;
// Theme palette for the frame being drawn; set at the start of drawGraphV2.
let P: V2Palette = v2Palette();
const TAU = Math.PI * 2;

const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));

// ── motion helpers ──
// Ambient motion is slow and low contrast so the graph feels alive without pulling the eye;
// all of it is skipped when the user asks the OS for reduced motion.
const INTRO_MS = 1900;
const bornAt = new WeakMap<V2Graph, number>();
const phaseCache = new Map<string, number>();
/** Stable 0..1 phase per node id, so nodes never move in lockstep. */
function phase(id: string) {
  let p = phaseCache.get(id);
  if (p == null) {
    let h = 2166136261;
    for (let i = 0; i < id.length; i++) { h ^= id.charCodeAt(i); h = Math.imul(h, 16777619); }
    p = ((h >>> 0) % 1000) / 1000;
    phaseCache.set(id, p);
  }
  return p;
}
const easeOutCubic = (t: number) => 1 - Math.pow(1 - t, 3);
const easeOutBack = (t: number) => { const c = 1.5, u = t - 1; return 1 + (c + 1) * u * u * u + c * u * u; };

export function rgba(hex: string, a: number) {
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${clamp(a, 0, 1).toFixed(3)})`;
}

export type Rect = { x: number; y: number; w: number; h: number };
const overlaps = (a: Rect, b: Rect) => a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  const c = ctx as CanvasRenderingContext2D & { roundRect?: (x: number, y: number, w: number, h: number, r: number) => void };
  if (typeof c.roundRect === "function") c.roundRect(x, y, w, h, r);
  else ctx.rect(x, y, w, h);
}

function truncate(ctx: CanvasRenderingContext2D, text: string, maxW: number) {
  if (ctx.measureText(text).width <= maxW) return text;
  let lo = 0, hi = text.length;
  while (lo < hi) {
    const mid = (lo + hi + 1) >> 1;
    if (ctx.measureText(text.slice(0, mid).trimEnd() + "…").width <= maxW) lo = mid; else hi = mid - 1;
  }
  return text.slice(0, lo).trimEnd() + "…";
}

/** Screen size of a node at the current zoom (hubs and docs scale, clamped; clauses stay crisp 2.5px). */
export function screenRadius(n: V2Node, k: number) {
  if (n.type === "hub") return clamp(n.r * k, 12, 30);
  if (n.type === "doc") return clamp(n.r * k, 3.5, 9);
  return 2.5;
}

function edgeGeometry(e: V2Edge, s: V2Node, t: V2Node) {
  const x0 = s.sx, y0 = s.sy, x1 = t.sx, y1 = t.sy;
  if (e.kind !== "hub-doc") return { x0, y0, x1, y1, cx: (x0 + x1) / 2, cy: (y0 + y1) / 2 };
  // gentle clockwise bow: perpendicular offset proportional to length
  const mx = (x0 + x1) / 2, my = (y0 + y1) / 2, dx = x1 - x0, dy = y1 - y0;
  return { x0, y0, x1, y1, cx: mx - dy * 0.18, cy: my + dx * 0.18 };
}

const qPoint = (g: ReturnType<typeof edgeGeometry>, t: number) => {
  const u = 1 - t;
  return [u * u * g.x0 + 2 * u * t * g.cx + t * t * g.x1, u * u * g.y0 + 2 * u * t * g.cy + t * t * g.y1];
};

function hexPath(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, rot = 0) {
  ctx.beginPath();
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * TAU + rot;
    const px = x + Math.cos(a) * r, py = y + Math.sin(a) * r;
    if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
  }
  ctx.closePath();
}

function diamondPath(ctx: CanvasRenderingContext2D, x: number, y: number, s: number) {
  ctx.beginPath();
  ctx.moveTo(x, y - s); ctx.lineTo(x + s, y); ctx.lineTo(x, y + s); ctx.lineTo(x - s, y);
  ctx.closePath();
}

function drawHub(ctx: CanvasRenderingContext2D, n: V2Node, base: number, maxDocs: number, hot: boolean, sel: boolean, now: number, reduced: boolean) {
  const { sx: x, sy: y, sr: r } = n;
  const col = nodeColor(n, P);
  const ph = phase(n.id);

  // ambient: a soft ripple leaves the hub every few seconds, each hub on its own beat
  if (!reduced && r > 4) {
    const period = 5200 + ph * 3000;
    const p = ((now / period) + ph) % 1;
    if (p < 0.38) {
      const t = p / 0.38;
      ctx.globalAlpha = base * 0.3 * (1 - t) * (1 - t);
      ctx.beginPath(); ctx.arc(x, y, r + 6 + easeOutCubic(t) * 34, 0, TAU);
      ctx.lineWidth = 1.25; ctx.strokeStyle = col; ctx.stroke();
    }
  }
  ctx.globalAlpha = base;

  // dark core + crisp inner ring + faint second ring
  ctx.beginPath(); ctx.arc(x, y, r, 0, TAU);
  ctx.fillStyle = P.core; ctx.fill();
  ctx.lineWidth = sel || hot ? 1.75 : 1.25; ctx.strokeStyle = col; ctx.stroke();
  ctx.beginPath(); ctx.arc(x, y, Math.max(2, r - 4), 0, TAU);
  ctx.lineWidth = 1; ctx.strokeStyle = rgba(col, 0.28); ctx.stroke();

  // segmented progress arc: filled share = indexed documents / largest hub
  const SEG = 28, rr = r + 6, span = (TAU / SEG) * 0.62;
  const filled = n.docCount > 0 ? Math.max(1, Math.round((n.docCount / maxDocs) * SEG)) : 0;
  // ambient: a scan light sweeps round the ring, brightening the segments it passes
  const scan = reduced ? -1 : (((now / 3200) + ph) % 1) * SEG;
  for (let i = 0; i < SEG; i++) {
    const a0 = -Math.PI / 2 + (i / SEG) * TAU;
    ctx.beginPath(); ctx.arc(x, y, rr, a0, a0 + span);
    const on = i < filled;
    const d = scan < 0 ? 99 : (scan - i + SEG) % SEG; // segments just behind the light
    const glow = d < 4 ? 1 - d / 4 : 0;
    ctx.lineWidth = on ? 1.6 + glow * 0.6 : 1;
    ctx.strokeStyle = on ? rgba(col, 0.9) : rgba(glow > 0 ? col : P.neutral, 0.18 + glow * 0.4);
    ctx.stroke();
  }

  // four precision ticks, turning slowly like an instrument bezel
  const spin = reduced ? 0 : now / 9000 + ph * TAU;
  ctx.lineWidth = 1; ctx.strokeStyle = hot || sel ? rgba(col, 0.9) : rgba(P.neutral, 0.45);
  ctx.beginPath();
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * TAU + spin, c = Math.cos(a), s = Math.sin(a);
    ctx.moveTo(x + c * (r + 10), y + s * (r + 10)); ctx.lineTo(x + c * (r + 14), y + s * (r + 14));
  }
  ctx.stroke();

  // selection: slow rotating dashed lock ring
  if (sel) {
    ctx.save();
    ctx.setLineDash([3, 5]);
    ctx.lineDashOffset = reduced ? 0 : -now / 70;
    ctx.beginPath(); ctx.arc(x, y, r + 19, 0, TAU);
    ctx.strokeStyle = rgba(col, 0.85); ctx.lineWidth = 1; ctx.stroke();
    ctx.restore();
  }

  // bold monospace code, shrunk to fit the core
  let fs = clamp(r * 0.62, 9, 14);
  ctx.font = `700 ${fs}px ${MONO}`;
  const tw = ctx.measureText(n.code).width;
  if (tw > r * 2 - 8) { fs = Math.max(7, fs * ((r * 2 - 8) / tw)); ctx.font = `700 ${fs}px ${MONO}`; }
  ctx.textAlign = "center"; ctx.textBaseline = "middle";
  ctx.fillStyle = P.coreText;
  ctx.fillText(n.code, x, y + 0.5);
}

function drawDoc(ctx: CanvasRenderingContext2D, n: V2Node, base: number, hot: boolean, sel: boolean, now: number, reduced: boolean) {
  const col = nodeColor(n, P);
  ctx.globalAlpha = base;
  // ambient: hexagons turn very slowly (about one turn a minute), each from its own angle
  const rot = reduced || hot || sel ? 0 : now / 9500 + phase(n.id) * TAU;
  hexPath(ctx, n.sx, n.sy, n.sr, rot);
  ctx.fillStyle = P.docFill; ctx.fill();
  ctx.lineWidth = sel || hot ? 1.5 : 1;
  ctx.strokeStyle = sel ? P.ink : hot ? rgba(col, 1) : rgba(col, 0.85);
  ctx.stroke();
  // centre tick so it reads as a structured artifact, not a bubble
  ctx.fillStyle = rgba(col, sel || hot ? 1 : 0.6);
  ctx.fillRect(n.sx - 0.75, n.sy - 0.75, 1.5, 1.5);
  if (sel || hot) {
    hexPath(ctx, n.sx, n.sy, n.sr + 4);
    ctx.lineWidth = 1; ctx.strokeStyle = rgba(col, sel ? 0.7 : 0.4); ctx.stroke();
  }
}

function drawClause(ctx: CanvasRenderingContext2D, n: V2Node, base: number, hot: boolean, sel: boolean, lit: boolean) {
  ctx.globalAlpha = base;
  const s = hot || sel ? 3.5 : 2.5;
  diamondPath(ctx, n.sx, n.sy, s);
  ctx.fillStyle = hot || sel ? P.ink : lit ? nodeColor(n, P) : P.neutral;
  ctx.fill();
  if (sel) { diamondPath(ctx, n.sx, n.sy, s + 3); ctx.lineWidth = 1; ctx.strokeStyle = rgba(nodeColor(n, P), 0.8); ctx.stroke(); }
}

function pill(ctx: CanvasRenderingContext2D, r: Rect, alpha: number) {
  ctx.globalAlpha = alpha;
  roundRect(ctx, r.x, r.y, r.w, r.h, 4);
  ctx.fillStyle = P.pillBg; ctx.fill();
  ctx.lineWidth = 1; ctx.strokeStyle = P.pillLine; ctx.stroke();
}

/** The hub end of an edge, used to colour its particle. */
const hubEnd = (g: V2Graph, e: V2Edge) => g.byId.get(e.s)!;

export function drawGraphV2(ctx: CanvasRenderingContext2D, g: V2Graph, f: FrameInput) {
  const { cam, w, h, dpr } = f;
  const k = cam.k;
  const G = f.dimmed ? 0.22 : 1;
  P = v2Palette();
  const EDGE_REST = P.edgeRest, EDGE_ACTIVE = P.edgeActive;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.globalAlpha = 1;
  ctx.fillStyle = P.bg;
  ctx.fillRect(0, 0, w, h);

  // world-anchored hairline grid that pans and zooms with the camera
  let step = 64 * k;
  while (step < 22) step *= 2;
  const ox = ((w / 2 - cam.x * k) % step + step) % step;
  const oy = ((h / 2 - cam.y * k) % step + step) % step;
  ctx.beginPath();
  for (let x = ox; x < w; x += step) { const X = Math.round(x) + 0.5; ctx.moveTo(X, 0); ctx.lineTo(X, h); }
  for (let y = oy; y < h; y += step) { const Y = Math.round(y) + 0.5; ctx.moveTo(0, Y); ctx.lineTo(w, Y); }
  ctx.lineWidth = 1; ctx.strokeStyle = `rgba(${EDGE_REST},${P.grid})`; ctx.stroke();

  // project
  for (const n of g.nodes) {
    n.sx = (n.x - cam.x) * k + w / 2;
    n.sy = (n.y - cam.y) * k + h / 2;
    n.sr = screenRadius(n, k);
  }

  // entrance: hubs pop in one after another, then their documents fan out from the centre
  if (!bornAt.has(g)) bornAt.set(g, f.now);
  const age = f.reduced ? Infinity : f.now - bornAt.get(g)!;
  const intro = age < INTRO_MS;
  const IA = new Map<string, number>();
  if (intro) {
    for (const n of g.nodes) {
      const hub = n.type === "hub" ? n : g.byId.get(n.hubId);
      const delay = (hub ? phase(hub.id) : 0) * 500;
      if (n.type === "hub") {
        const t = clamp((age - delay) / 600, 0, 1);
        n.sr *= Math.max(0, easeOutBack(t));
        IA.set(n.id, t);
        continue;
      }
      const t = easeOutCubic(clamp((age - delay - 320 - phase(n.id) * 380) / 750, 0, 1));
      if (hub) { n.sx = hub.sx + (n.sx - hub.sx) * t; n.sy = hub.sy + (n.sy - hub.sy) * t; }
      IA.set(n.id, t);
    }
  }
  const ia = (n: V2Node) => (intro ? IA.get(n.id) ?? 1 : 1);

  const focus = f.hovId ?? f.selId;
  const hot = (id: string | null | undefined) => !!id && (id === f.hovId || id === f.selId);
  const shown = (n: V2Node) => n.vis * n.lod * ia(n);

  // ── edges at rest ──
  const active: Array<{ e: V2Edge; geo: ReturnType<typeof edgeGeometry>; a: number }> = [];
  for (const e of g.edges) {
    const s = g.byId.get(e.s)!, t = g.byId.get(e.t)!;
    const a = Math.min(shown(s), shown(t));
    if (a < 0.01) continue;
    const geo = edgeGeometry(e, s, t);
    if (focus && (e.s === focus || e.t === focus)) { active.push({ e, geo, a }); continue; }
    const spot = Math.min(s.spot, t.spot);
    ctx.globalAlpha = G;
    ctx.beginPath(); ctx.moveTo(geo.x0, geo.y0);
    if (e.kind === "hub-doc") ctx.quadraticCurveTo(geo.cx, geo.cy, geo.x1, geo.y1); else ctx.lineTo(geo.x1, geo.y1);
    ctx.lineWidth = 1;
    ctx.strokeStyle = `rgba(${EDGE_REST},${((e.kind === "hub-doc" ? 0.14 : 0.09) * a * spot).toFixed(3)})`;
    ctx.stroke();
    // ambient: now and then a faint particle runs from a document into its hub,
    // a quiet hint that sources feed the jurisdiction
    if (e.kind === "hub-doc" && !f.reduced && !f.dimmed && !intro && spot > 0.5) {
      const period = 5200 + e.seed * 3600;
      const p = ((f.now / period) + e.seed * 7) % 1;
      if (p < 0.42) {
        const q = p / 0.42, fade = Math.sin(Math.PI * q);
        ctx.fillStyle = nodeColor(hubEnd(g, e), P);
        // head plus a short fading tail; doc (t=1) -> hub (t=0)
        for (let j = 3; j >= 0; j--) {
          const t = 1 - easeOutCubic(Math.max(0, q - j * 0.035));
          const [px, py] = qPoint(geo, t);
          ctx.globalAlpha = G * a * spot * fade * (j === 0 ? 0.9 : 0.45 - j * 0.1);
          ctx.beginPath(); ctx.arc(px, py, j === 0 ? 2.1 : 1.5, 0, TAU); ctx.fill();
        }
      }
    }
  }

  // ── active edges + directional light pulses ──
  for (const { e, geo, a } of active) {
    ctx.globalAlpha = G;
    ctx.beginPath(); ctx.moveTo(geo.x0, geo.y0);
    if (e.kind === "hub-doc") ctx.quadraticCurveTo(geo.cx, geo.cy, geo.x1, geo.y1); else ctx.lineTo(geo.x1, geo.y1);
    ctx.lineWidth = 1.5; ctx.strokeStyle = `rgba(${EDGE_ACTIVE},${(0.65 * a).toFixed(3)})`; ctx.stroke();
    if (f.reduced || e.kind === "hub-clause") continue; // no pulses on short hub spokes
    const pulses = e.kind === "hub-doc" ? 2 : 1;
    for (let p = 0; p < pulses; p++) {
      const t0 = (f.now / 1500 + e.seed + p / pulses) % 1;
      for (let j = 3; j >= 0; j--) {
        const t = t0 - j * 0.025;
        if (t < 0) continue;
        const [px, py] = qPoint(geo, t);
        ctx.globalAlpha = G * a * (j === 0 ? 1 : 0.5 - j * 0.12);
        ctx.beginPath(); ctx.arc(px, py, j === 0 ? 1.9 : 1.3, 0, TAU);
        ctx.fillStyle = j === 0 ? P.pulseHead : `rgb(${EDGE_ACTIVE})`;
        ctx.fill();
      }
    }
  }

  // ── nodes: clauses, then documents, then hubs on top ──
  for (const n of g.nodes) {
    if (n.type !== "clause") continue;
    const a = shown(n) * n.spot;
    if (a < 0.01) continue;
    const lit = hot(n.parentId) || hot(n.hubId);
    drawClause(ctx, n, G * a, n.id === f.hovId, n.id === f.selId, lit);
  }
  for (const n of g.nodes) {
    if (n.type !== "doc") continue;
    const a = shown(n) * n.spot;
    if (a < 0.01) continue;
    drawDoc(ctx, n, G * a, n.id === f.hovId, n.id === f.selId, f.now, f.reduced);
  }
  for (const n of g.nodes) {
    if (n.type !== "hub") continue;
    const a = n.vis * n.spot * ia(n);
    if (a < 0.01) continue;
    drawHub(ctx, n, G * a, g.maxDocs, n.id === f.hovId, n.id === f.selId, f.now, f.reduced);
  }

  // ── labels: drawn last, each on a dark pill so no edge ever slices through text ──
  const placed: Rect[] = [...f.avoid];
  ctx.textBaseline = "middle";

  // hub names (always on), with indexed-document count in mono
  for (const n of g.nodes) {
    if (n.type !== "hub") continue;
    const a = n.vis * n.spot * ia(n);
    if (a < 0.02) continue;
    ctx.font = `500 11px ${SANS}`;
    const nameW = ctx.measureText(n.name).width;
    ctx.font = `500 10px ${MONO}`;
    const cnt = String(n.docCount || n.clauseCount); // uploaded hubs hold clauses, not regulations
    const cntW = ctx.measureText(cnt).width;
    const pw = nameW + cntW + 22, ph = 19;
    // sit below the reticle, and below the document ring when the hub has one,
    // so documents never overlap the name
    const below = n.docCount > SMALL_HUB ? Math.max(n.sr + 17, n.orbit * k + 12) : n.sr + 17;
    const r: Rect = { x: n.sx - pw / 2, y: n.sy + below, w: pw, h: ph };
    pill(ctx, r, G * a);
    ctx.textAlign = "left";
    ctx.font = `500 11px ${SANS}`; ctx.fillStyle = P.label;
    ctx.fillText(n.name, r.x + 8, r.y + ph / 2 + 0.5);
    ctx.font = `500 10px ${MONO}`; ctx.fillStyle = rgba(nodeColor(n, P), 0.95);
    ctx.fillText(cnt, r.x + 14 + nameW, r.y + ph / 2 + 0.5);
    placed.push(r);
  }

  // document labels: radial, outward from the hub; focused ones first, others only if they fit
  const docs = g.nodes
    .filter(n => n.type === "doc" && n.lab * n.vis > 0.02)
    .sort((a, b) => Number(hot(b.id)) - Number(hot(a.id)) || b.spot - a.spot);
  ctx.font = `500 10.5px ${SANS}`;
  for (const n of docs) {
    const forced = hot(n.id);
    const a = n.lab * n.vis * n.spot * n.spot * ia(n); // dimmed nodes drop their labels entirely
    if (a < 0.03) continue;
    const text = truncate(ctx, n.label, forced ? 320 : 190);
    const tw = ctx.measureText(text).width;
    // radial, outward from the hub; a fanned-out document labels on the hub side,
    // which its clause fan leaves clear
    const flip = n.spread > 0.5 ? -1 : 1;
    const c = Math.cos(n.angle) * flip, s = Math.sin(n.angle) * flip;
    const ax = n.sx + c * (n.sr + 7), ay = n.sy + s * (n.sr + 7);
    const pw = tw + 12, ph = 17;
    const r: Rect = { x: c >= 0 ? ax : ax - pw, y: ay - ph / 2, w: pw, h: ph };
    if (!forced) {
      if (r.x < 8 || r.x + r.w > w - 8 || r.y < 8 || r.y + r.h > h - 8) continue;
      if (placed.some(p => overlaps(p, r))) continue;
    }
    pill(ctx, r, G * a);
    ctx.textAlign = "left"; ctx.fillStyle = forced ? P.docLabelHot : P.docLabel;
    ctx.fillText(text, r.x + 6, r.y + ph / 2 + 0.5);
    placed.push(r);
  }

  // clause label only for the hovered or selected clause
  for (const n of g.nodes) {
    if (n.type !== "clause" || n.lab < 0.02 || shown(n) < 0.2) continue;
    ctx.font = `400 10.5px ${SANS}`;
    const text = truncate(ctx, n.label, 300);
    const tw = ctx.measureText(text).width;
    const r: Rect = { x: n.sx + 8, y: n.sy - 22, w: tw + 12, h: 17 };
    if (r.x + r.w > w - 8) r.x = n.sx - 8 - r.w;
    pill(ctx, r, G * n.lab);
    ctx.textAlign = "left"; ctx.fillStyle = P.label;
    ctx.fillText(text, r.x + 6, r.y + r.h / 2 + 0.5);
  }

  ctx.globalAlpha = 1;
}
