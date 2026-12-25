// Graph 2 data model: turns the /graph payload into a hub -> document -> clause tree.
// Pillar nodes from the API are flattened into tags on each document so every hub
// gets one clean orbital ring of documents.
import type { ApiGraph, ApiGraphNode } from "../../types";
import { getTheme } from "../../lib/theme";

export type HubKind = "treaty" | "national" | "uploaded" | "test";
export type V2Type = "hub" | "doc" | "clause";
export type Layer = "treaty" | "national" | "uploaded" | "doc" | "clause";
export type Scope = "all" | "treaty" | "national" | "uploaded";

export interface V2Palette {
  treaty: string;     // multilateral treaties
  national: string;   // national jurisdictions
  law: string;        // national laws
  uploaded: string;   // user-uploaded sources
  neutral: string;    // unfocused edges, grid, clauses
  core: string;       // reticle core
  bg: string;
  edgeRest: string;   // "r,g,b" for resting edges and the grid
  edgeActive: string; // "r,g,b" for focused edges and pulses
  grid: number;       // grid line alpha
  pulseHead: string;
  pillBg: string;
  pillLine: string;
  docFill: string;
  coreText: string;   // hub code inside the reticle
  ink: string;        // selected outlines and hot clause fill
  label: string;      // hub names, clause labels
  docLabel: string;
  docLabelHot: string;
}

export const V2_PALETTES: Record<"dark" | "light", V2Palette> = {
  dark: {
    treaty: "#818cf8", national: "#38bdf8", law: "#2dd4bf", uploaded: "#fbbf24", neutral: "#94a3b8",
    core: "#090d16", bg: "#05070d",
    edgeRest: "148,163,184", edgeActive: "56,189,248", grid: 0.045, pulseHead: "#e0f2fe",
    pillBg: "rgba(9,13,22,0.85)", pillLine: "rgba(148,163,184,0.18)", docFill: "rgba(9,13,22,0.94)",
    coreText: "#f1f5f9", ink: "#f8fafc", label: "#e2e8f0", docLabel: "#cbd5e1", docLabelHot: "#f8fafc",
  },
  light: {
    treaty: "#4f46e5", national: "#0284c7", law: "#0d9488", uploaded: "#d97706", neutral: "#64748b",
    core: "#ffffff", bg: "#f6f7fb",
    edgeRest: "71,85,105", edgeActive: "2,132,199", grid: 0.07, pulseHead: "#075985",
    pillBg: "rgba(255,255,255,0.92)", pillLine: "rgba(15,23,42,0.12)", docFill: "rgba(255,255,255,0.97)",
    coreText: "#0f172a", ink: "#0f172a", label: "#0f172a", docLabel: "#334155", docLabelHot: "#0f172a",
  },
};

/** Palette for the active app theme. Read per frame / per render, so a theme switch applies at once. */
export const v2Palette = (): V2Palette => V2_PALETTES[getTheme()];

/** Dark palette, kept for callers that only need the fixed dark colors. */
export const V2_COLORS = V2_PALETTES.dark;

export interface V2Node {
  id: string;
  type: V2Type;
  kind: HubKind;        // inherited from the hub for docs and clauses
  label: string;
  code: string;         // ISO / treaty code (hubs)
  name: string;         // full display name (hubs)
  country: string;      // jurisdiction name used by the Document Archive filter
  hubId: string;
  parentId: string | null;
  url?: string;
  instrument?: string;
  pillars: string[];
  policies: string[];
  coverage?: string;
  timeframe?: string;
  // layout (world space)
  x: number; y: number; vx: number; vy: number;
  fx: number | null; fy: number | null; // pinned while dragging
  r: number;            // hubs: core radius, docs: hex radius
  orbit: number;        // hubs: outer edge of the document ring
  inner: number;        // hubs: outer radius of the direct-clause disc
  angle: number;        // docs: slot angle on the ring
  slotR: number;        // docs: distance of the slot from the hub
  idx: number;          // clauses: index within the parent
  siblings: number;     // clauses: clause count of the parent
  docCount: number;
  clauseCount: number;
  // screen projection (written each frame)
  sx: number; sy: number; sr: number;
  // animated render state, 0..1 (eased every frame, never React state)
  vis: number; lod: number; spot: number; spread: number; lab: number;
}

export interface V2Edge {
  id: string;
  s: string;
  t: string;
  kind: "hub-doc" | "doc-clause" | "hub-clause";
  seed: number; // pulse phase offset
}

export interface V2Graph {
  nodes: V2Node[];
  edges: V2Edge[];
  byId: Map<string, V2Node>;
  neighbors: Map<string, Set<string>>;
  children: Map<string, string[]>;
  maxDocs: number;
}

const CODES: Record<string, string> = {
  singapore: "SG", malaysia: "MY", thailand: "TH", philippines: "PH", indonesia: "ID",
  vietnam: "VN", "viet nam": "VN", brunei: "BN", cambodia: "KH", laos: "LA", myanmar: "MM",
  australia: "AU", "new zealand": "NZ", japan: "JP", china: "CN", korea: "KR", india: "IN",
  usa: "US", "united states": "US", eu: "EU", wto: "WTO", cptpp: "CPTPP", rcep: "RCEP",
  depa: "DEPA", apec: "APEC", asean: "ASEAN", oecd: "OECD", uploaded: "UP", testland: "TE",
};
const NAMES: Record<string, string> = {
  WTO: "World Trade Organization", CPTPP: "CPTPP Agreement", EU: "European Union",
  US: "United States", RCEP: "RCEP Agreement", DEPA: "DEPA Agreement", APEC: "APEC",
  ASEAN: "ASEAN", OECD: "OECD", UP: "Uploaded Sources",
};
const TREATIES = new Set(["WTO", "CPTPP", "EU", "RCEP", "DEPA", "APEC", "ASEAN", "OECD"]);

export function codeFor(label: string): string {
  return CODES[label.trim().toLowerCase()] ?? label.replace(/[^A-Za-z]/g, "").slice(0, 3).toUpperCase();
}

export function hubKind(n: ApiGraphNode): HubKind {
  const code = codeFor(n.label);
  if (n.id === "country:uploaded" || code === "UP") return "uploaded";
  if (/^test/i.test(n.label)) return "test";
  if (TREATIES.has(code)) return "treaty";
  return "national";
}

/** Synthetic seed jurisdictions (Testland) only render with ?graphDebug or localStorage aila.graphDebug=1. */
export function graphDebugEnabled(): boolean {
  try {
    return new URLSearchParams(window.location.search).has("graphDebug") || localStorage.getItem("aila.graphDebug") === "1";
  } catch { return false; }
}

export function nodeColor(n: V2Node, p: V2Palette = v2Palette()): string {
  if (n.kind === "treaty") return p.treaty;
  if (n.kind === "uploaded") return p.uploaded;
  if (n.kind === "test") return p.neutral;
  return n.type === "hub" ? p.national : p.law;
}

export function hubLayer(n: V2Node): Layer {
  return n.kind === "treaty" ? "treaty" : n.kind === "uploaded" ? "uploaded" : "national";
}

export function inScope(n: V2Node, scope: Scope): boolean {
  if (scope === "all") return true;
  if (scope === "national") return n.kind === "national" || n.kind === "test";
  return n.kind === scope;
}

export function layerOn(n: V2Node, layers: Record<Layer, boolean>): boolean {
  if (!layers[hubLayer(n)]) return false;
  if (n.type === "doc") return layers.doc;
  if (n.type === "clause") return layers.clause;
  return true;
}

const blank = (): Pick<V2Node, "x" | "y" | "vx" | "vy" | "fx" | "fy" | "sx" | "sy" | "sr" | "vis" | "lod" | "spot" | "spread" | "lab"> =>
  ({ x: 0, y: 0, vx: 0, vy: 0, fx: null, fy: null, sx: 0, sy: 0, sr: 0, vis: 1, lod: 0, spot: 1, spread: 0, lab: 0 });

/** Hubs with this many documents or fewer keep their name pill tight under the reticle. */
export const SMALL_HUB = 3;

const HUB_ORDER: Record<HubKind, number> = { national: 0, treaty: 1, uploaded: 2, test: 3 };

export function buildGraphV2(payload: ApiGraph, includeTest: boolean): V2Graph {
  const api = new Map(payload.nodes.map(n => [n.id, n]));
  const kids = new Map<string, string[]>();
  for (const e of payload.edges) {
    if (!kids.has(e.source)) kids.set(e.source, []);
    kids.get(e.source)!.push(e.target);
  }

  const nodes: V2Node[] = [];
  const edges: V2Edge[] = [];
  const placedDocs = new Set<string>();
  const hubsApi = payload.nodes
    .filter(n => n.type === "country")
    .filter(n => includeTest || hubKind(n) !== "test");

  type HubPlan = { api: ApiGraphNode; kind: HubKind; docs: ApiGraphNode[]; direct: ApiGraphNode[] };
  const plans: HubPlan[] = hubsApi.map(h => {
    const docs: ApiGraphNode[] = [], direct: ApiGraphNode[] = [];
    const takeDoc = (id: string) => {
      const r = api.get(id);
      if (!r || r.type !== "regulation" || placedDocs.has(id)) return;
      placedDocs.add(id); docs.push(r);
    };
    for (const k of kids.get(h.id) ?? []) {
      const n = api.get(k); if (!n) continue;
      if (n.type === "regulation") takeDoc(k);
      else if ((n.type as string) === "clause") direct.push(n);
      else if (n.type === "pillar") for (const r of kids.get(k) ?? []) takeDoc(r);
    }
    return { api: h, kind: hubKind(h), docs, direct };
  });
  plans.sort((a, b) => HUB_ORDER[a.kind] - HUB_ORDER[b.kind] || b.docs.length - a.docs.length);

  const clauseKids = (id: string) => (kids.get(id) ?? []).map(k => api.get(k)).filter((n): n is ApiGraphNode => !!n && (n.type as string) === "clause");
  const mkClause = (c: ApiGraphNode, hub: V2Node, parentId: string, idx: number, siblings: number): V2Node => ({
    id: c.id, type: "clause", kind: hub.kind, label: c.label, code: "", name: c.label,
    country: c.country || hub.country, hubId: hub.id, parentId, url: c.url, instrument: c.instrument,
    pillars: c.pillars ?? [], policies: [], coverage: c.coverage,
    r: 2.5, orbit: 0, inner: 0, angle: 0, slotR: 0, idx, siblings, docCount: 0, clauseCount: 0, ...blank(),
  });

  let seed = 0;
  const edge = (s: string, t: string, kind: V2Edge["kind"]) =>
    edges.push({ id: `${s}->${t}`, s, t, kind, seed: ((seed++ * 0.618034) % 1) });

  for (const p of plans) {
    const code = codeFor(p.api.label);
    const nDocs = p.docs.length, nDirect = p.direct.length;
    const r = 26 + Math.min(10, Math.sqrt(nDocs) * 2);
    const inner = nDirect ? r + 16 + 4 * Math.sqrt(nDirect) : r;
    const stagger = nDocs > 14;
    const ringR = Math.max(inner + 34, r + 70, (nDocs * (stagger ? 34 : 44)) / (2 * Math.PI));
    const docClauses = p.docs.map(d => clauseKids(d.id));
    const clauseCount = nDirect + docClauses.reduce((a, c) => a + c.length, 0);

    const hub: V2Node = {
      id: p.api.id, type: "hub", kind: p.kind, label: p.api.label, code,
      name: NAMES[code] ?? p.api.label, country: p.api.country || p.api.label,
      hubId: p.api.id, parentId: null, pillars: [], policies: [],
      r, orbit: ringR + (stagger ? 22 : 0), inner, angle: 0, slotR: 0, idx: 0, siblings: 0,
      docCount: nDocs, clauseCount, ...blank(),
    };
    nodes.push(hub);

    p.docs.forEach((d, i) => {
      // small hubs fan their few documents across the top so the name pill below stays clear
      const angle = nDocs <= SMALL_HUB
        ? -Math.PI / 2 + (nDocs === 1 ? Math.PI / 4 : (i / (nDocs - 1) - 0.5) * 1.8)
        : -Math.PI / 2 + (i / nDocs) * Math.PI * 2;
      const doc: V2Node = {
        id: d.id, type: "doc", kind: p.kind, label: d.label, code: "", name: d.label,
        country: d.country || hub.country, hubId: hub.id, parentId: hub.id, url: d.url,
        instrument: d.instrument || d.label, pillars: d.pillars ?? [], policies: d.policies ?? [],
        coverage: d.coverage, timeframe: d.timeframe,
        r: 10, orbit: 0, inner: 0, angle, slotR: ringR + (stagger && i % 2 ? 22 : 0), idx: i, siblings: nDocs,
        docCount: 0, clauseCount: docClauses[i].length, ...blank(),
      };
      nodes.push(doc);
      edge(hub.id, doc.id, "hub-doc");
      docClauses[i].forEach((c, k) => {
        nodes.push(mkClause(c, hub, doc.id, k, docClauses[i].length));
        edge(doc.id, c.id, "doc-clause");
      });
    });

    p.direct.forEach((c, k) => {
      nodes.push(mkClause(c, hub, hub.id, k, nDirect));
      edge(hub.id, c.id, "hub-clause");
    });
  }

  const byId = new Map(nodes.map(n => [n.id, n]));
  const neighbors = new Map<string, Set<string>>();
  const children = new Map<string, string[]>();
  for (const e of edges) {
    if (!neighbors.has(e.s)) neighbors.set(e.s, new Set());
    if (!neighbors.has(e.t)) neighbors.set(e.t, new Set());
    neighbors.get(e.s)!.add(e.t);
    neighbors.get(e.t)!.add(e.s);
    if (!children.has(e.s)) children.set(e.s, []);
    children.get(e.s)!.push(e.t);
  }
  const maxDocs = Math.max(1, ...nodes.filter(n => n.type === "hub").map(n => n.docCount));
  return { nodes, edges, byId, neighbors, children, maxDocs };
}
