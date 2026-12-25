import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { ChevronRight, Database, ExternalLink, Maximize2, MessageSquare, Minus, Plus, Search, X } from "lucide-react";
import { API_BASE } from "../../lib/api";
import type { ApiGraph } from "../../types";
import { buildGraphV2, graphDebugEnabled, inScope, nodeColor, v2Palette } from "./model";
import { useTheme } from "../../lib/theme";
import type { Layer, Scope, V2Graph, V2Node } from "./model";
import {
  ALPHA_MIN, centerOn, clampZoom, easeVisuals, fitGraphToViewport, hubFrameZoom, isShown,
  placeClauses, reheat, SAFE_PAD, seedPositions, settle, stepForces, toWorld,
} from "./physics";
import type { Cam, Pad, Sim } from "./physics";
import { drawGraphV2 } from "./render";
import type { Rect } from "./render";
import { withAlpha } from "../../lib/colors";

const DRAWER_W = 320;
const MONO = `"JetBrains Mono", ui-monospace, SFMono-Regular, Menlo, monospace`;
const ALL_LAYERS: Record<Layer, boolean> = { treaty: true, national: true, uploaded: true, doc: true, clause: true };
const GLASS: React.CSSProperties = {
  background: "var(--c-090d16-720-bg)",
  border: "1px solid var(--c-ffffff-100-border)",
  backdropFilter: "blur(12px)",
  WebkitBackdropFilter: "blur(12px)",
  borderRadius: 10,
  boxShadow: "0 8px 30px var(--c-000000-450-shadow)",
};

interface Live {
  g: V2Graph | null;
  cam: Cam;
  sim: Sim;
  w: number; h: number; dpr: number;
  hovId: string | null;
  selId: string | null;
  scope: Scope;
  layers: Record<Layer, boolean>;
  dimmed: boolean;
  reduced: boolean;
  drawerOpen: boolean;
  userCam: boolean;   // user moved the camera: stop auto-fitting on resize
  follow: boolean;    // keep re-fitting while the simulation settles after a filter change
  raf: number;
  drag: { nodeId: string | null; onNode: boolean; sx: number; sy: number; camX: number; camY: number; moved: number } | null;
}

/** Screen areas covered by the navbar, compare tab, HUD panels and drawer (kept in sync with the JSX below). */
function hudRects(w: number, h: number, drawerOpen: boolean): Rect[] {
  const r: Rect[] = [
    { x: 0, y: 0, w, h: 64 },                                   // navbar
    { x: w / 2 - 135, y: 64, w: 270, h: 40 },                   // Graph 1 / Graph 2 tab
    { x: 8, y: 70, w: 336, h: 104 },                            // search + scope pills
    { x: 8, y: h - 92, w: 420, h: 92 },                         // legend + telemetry
    { x: w / 2 - 125, y: h - 80, w: 250, h: 80 },               // Globe | Network switcher
    { x: w - (drawerOpen ? DRAWER_W + 28 : 0) - 58, y: h - 200, w: 58, h: 200 }, // camera controls
  ];
  if (drawerOpen) r.push({ x: w - DRAWER_W - 24, y: 70, w: DRAWER_W + 24, h: h - 70 });
  return r;
}

const padFor = (drawerOpen: boolean): Pad =>
  drawerOpen ? { ...SAFE_PAD, right: SAFE_PAD.right + DRAWER_W + 16 } : SAFE_PAD;

function badgeFor(n: V2Node): string {
  if (n.type === "hub") return { treaty: "Multilateral treaty", national: "Jurisdiction", uploaded: "Uploaded sources", test: "Test jurisdiction" }[n.kind];
  if (n.type === "doc") return n.kind === "treaty" ? "Treaty instrument" : n.kind === "uploaded" ? "Uploaded document" : "National regulation";
  return "Extracted clause";
}

function consultQuestion(n: V2Node, g: V2Graph): string {
  const hub = g.byId.get(n.hubId);
  const where = hub?.name ?? n.country;
  if (n.type === "hub") return `What are the key data governance and cross-border data transfer rules in ${where}?`;
  if (n.type === "doc") return `Summarize the key obligations in ${n.instrument ?? n.label} (${where}).`;
  return `Explain this provision from ${n.instrument ?? "this instrument"} (${where}): "${n.label}"`;
}

export function RegulatoryGraphV2({
  dimmed,
  onOpenArchive,
  onConsult,
}: {
  dimmed: boolean;
  onOpenArchive: (jurisdiction: string) => void;
  onConsult: (question: string) => void;
}) {
  useTheme(); // re-render the HUD when the theme changes; the canvas reads the palette each frame
  const cvs = useRef<HTMLCanvasElement>(null);
  const [loadState, setLoadState] = useState<"loading" | "ready" | "empty" | "error">("loading");
  const [graph, setGraph] = useState<V2Graph | null>(null);
  const [selId, setSelId] = useState<string | null>(null);
  const [scope, setScope] = useState<Scope>("all");
  const [layers, setLayers] = useState<Record<Layer, boolean>>(ALL_LAYERS);
  const [query, setQuery] = useState("");
  const [searchOpen, setSearchOpen] = useState(false);

  const live = useRef<Live>({
    g: null,
    cam: { x: 0, y: 0, k: 0.8, tx: 0, ty: 0, tk: 0.8 },
    sim: { alpha: 0 },
    w: 0, h: 0, dpr: 1,
    hovId: null, selId: null,
    scope: "all", layers: ALL_LAYERS,
    dimmed: false, reduced: false, drawerOpen: false,
    userCam: false, follow: false, raf: 0, drag: null,
  });

  const visible = useCallback((n: V2Node) => isShown(n, live.current.scope, live.current.layers), []);

  const fit = useCallback((instant: boolean) => {
    const L = live.current;
    if (!L.g) return;
    const t = fitGraphToViewport(L.g, L.w, L.h, visible, padFor(L.drawerOpen));
    if (!t) return;
    L.cam.tx = t.x; L.cam.ty = t.y; L.cam.tk = t.k;
    if (instant || L.reduced) { L.cam.x = t.x; L.cam.y = t.y; L.cam.k = t.k; }
  }, [visible]);

  /** Pan (and optionally zoom) so a node sits in the middle of the area not covered by the drawer. */
  const frameNode = useCallback((n: V2Node, zoom: "keep" | "frame") => {
    const L = live.current;
    let k = L.cam.tk;
    if (zoom === "frame") k = n.type === "hub" ? hubFrameZoom(n, L.w, L.h, padFor(true)) : clampZoom(Math.max(k, 1.35));
    const t = centerOn(n.x, n.y, k, L.w, L.h, padFor(true));
    L.cam.tx = t.x; L.cam.ty = t.y; L.cam.tk = t.k;
    L.userCam = true; L.follow = false;
  }, []);

  const select = useCallback((id: string | null, how: "canvas" | "jump" = "canvas") => {
    const L = live.current;
    L.selId = id; L.drawerOpen = !!id;
    setSelId(id);
    const n = id && L.g ? L.g.byId.get(id) : undefined;
    if (!n) return;
    if (how === "jump") {
      if (!isShown(n, L.scope, L.layers)) { setScope("all"); setLayers(ALL_LAYERS); }
      frameNode(n, "frame");
    } else {
      // keep the clicked node and its ring (plus labels) out from under the drawer
      const reach = (n.type === "hub" ? n.orbit * L.cam.k : n.sr) + 200;
      if (n.sx + reach > L.w - DRAWER_W - 32 || n.sx < SAFE_PAD.left / 2) frameNode(n, "keep");
    }
  }, [frameNode]);

  // ── data ──
  useEffect(() => {
    if (!API_BASE) { setLoadState("error"); return; }
    let cancelled = false;
    fetch(`${API_BASE}/graph`)
      .then(r => r.json())
      .then((p: ApiGraph) => {
        if (cancelled) return;
        if (!p?.nodes?.length) { setLoadState("empty"); return; }
        const g = buildGraphV2(p, graphDebugEnabled());
        seedPositions(g);
        settle(g, visible, live.current.w > 0 ? live.current.w / Math.max(1, live.current.h) : 1.8);
        placeClauses(g);
        live.current.g = g;
        fit(true);
        setGraph(g);
        setLoadState("ready");
      })
      .catch(() => { if (!cancelled) setLoadState("error"); });
    return () => { cancelled = true; };
  }, [fit, visible]);

  // ── React state -> animation refs ──
  useEffect(() => { live.current.dimmed = dimmed; }, [dimmed]);
  useEffect(() => { live.current.selId = selId; live.current.drawerOpen = !!selId; }, [selId]);
  useEffect(() => {
    const L = live.current;
    const changed = L.scope !== scope || L.layers !== layers;
    L.scope = scope; L.layers = layers;
    if (changed && L.g) { reheat(L.sim, 0.35); L.follow = true; L.userCam = false; }
  }, [scope, layers]);

  // ── canvas, resize, animation loop ──
  useEffect(() => {
    const c = cvs.current!;
    const L = live.current;
    const setup = () => {
      const w = c.offsetWidth, h = c.offsetHeight;
      const dpr = Math.min(window.devicePixelRatio || 1, 3);
      c.width = Math.round(w * dpr); c.height = Math.round(h * dpr);
      L.w = w; L.h = h; L.dpr = dpr;
      if (L.g && !L.userCam) fit(true);
    };
    setup();
    const ro = new ResizeObserver(setup);
    ro.observe(c.parentElement ?? c);

    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    L.reduced = mq.matches;
    const onMq = () => { L.reduced = mq.matches; };
    mq.addEventListener?.("change", onMq);

    const loop = () => {
      const g = L.g, ctx = c.getContext("2d");
      if (g && ctx && L.w > 0) {
        stepForces(g, L.sim, visible, L.w / Math.max(1, L.h));
        if (L.follow) { fit(false); if (L.sim.alpha < ALPHA_MIN) L.follow = false; }
        const cam = L.cam, r = L.reduced ? 1 : 0.14;
        cam.x += (cam.tx - cam.x) * r;
        cam.y += (cam.ty - cam.y) * r;
        cam.k += (cam.tk - cam.k) * r;
        easeVisuals(g, { scope: L.scope, layers: L.layers, hovId: L.hovId, selId: L.selId, k: cam.k, reduced: L.reduced });
        placeClauses(g);
        drawGraphV2(ctx, g, {
          cam, w: L.w, h: L.h, dpr: L.dpr, hovId: L.hovId, selId: L.selId,
          now: performance.now(), reduced: L.reduced, dimmed: L.dimmed,
          avoid: L.dimmed ? [] : hudRects(L.w, L.h, L.drawerOpen),
        });
      }
      L.raf = requestAnimationFrame(loop);
    };
    L.raf = requestAnimationFrame(loop);
    return () => { ro.disconnect(); cancelAnimationFrame(L.raf); mq.removeEventListener?.("change", onMq); };
  }, [fit, visible]);

  // ── hit testing: only nodes visible at the current zoom / filter state ──
  const hitTest = useCallback((mx: number, my: number): V2Node | null => {
    const L = live.current;
    if (!L.g) return null;
    const PRI = { hub: 0, doc: 1, clause: 2 } as const;
    let best: V2Node | null = null, bestScore = Infinity;
    for (const n of L.g.nodes) {
      if (!isShown(n, L.scope, L.layers)) continue;
      if (n.type === "clause" && n.lod < 0.5) continue;
      const rad = n.type === "hub" ? n.sr + 6 : n.type === "doc" ? n.sr + 5 : 6;
      const d = Math.hypot(mx - n.sx, my - n.sy);
      if (d > rad) continue;
      const score = PRI[n.type] * 1000 + d;
      if (score < bestScore) { best = n; bestScore = score; }
    }
    return best;
  }, []);

  const zoomAround = useCallback((mx: number, my: number, factor: number) => {
    const L = live.current, cam = L.cam;
    const wx = (mx - L.w / 2) / cam.tk + cam.tx, wy = (my - L.h / 2) / cam.tk + cam.ty;
    const k = clampZoom(cam.tk * factor);
    cam.tx = wx - (mx - L.w / 2) / k; cam.ty = wy - (my - L.h / 2) / k; cam.tk = k;
    L.userCam = true; L.follow = false;
  }, []);

  useEffect(() => {
    const c = cvs.current!;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const r = c.getBoundingClientRect();
      zoomAround(e.clientX - r.left, e.clientY - r.top, Math.exp(-e.deltaY * 0.0015));
    };
    c.addEventListener("wheel", onWheel, { passive: false });
    return () => c.removeEventListener("wheel", onWheel);
  }, [zoomAround]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") { select(null); setSearchOpen(false); } };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [select]);

  const local = (e: React.PointerEvent) => {
    const r = cvs.current!.getBoundingClientRect();
    return [e.clientX - r.left, e.clientY - r.top] as const;
  };

  const onPointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const L = live.current;
    const [mx, my] = local(e);
    cvs.current!.setPointerCapture(e.pointerId);
    const n = hitTest(mx, my);
    // hubs and documents can be dragged; clauses only click; empty space pans
    L.drag = { nodeId: n && n.type !== "clause" ? n.id : null, onNode: !!n, sx: mx, sy: my, camX: L.cam.x, camY: L.cam.y, moved: 0 };
  };

  const onPointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const L = live.current, c = cvs.current!;
    const [mx, my] = local(e);
    const d = L.drag;
    if (d) {
      d.moved = Math.max(d.moved, Math.hypot(mx - d.sx, my - d.sy));
      if (d.moved <= 4) return;
      if (d.nodeId && L.g) {
        const n = L.g.byId.get(d.nodeId)!;
        const [wx, wy] = toWorld(L.cam, L.w, L.h, mx, my);
        n.fx = wx; n.fy = wy;
        reheat(L.sim, 0.25);
      } else if (!d.onNode) {
        L.cam.x = L.cam.tx = d.camX - (mx - d.sx) / L.cam.k;
        L.cam.y = L.cam.ty = d.camY - (my - d.sy) / L.cam.k;
        L.userCam = true; L.follow = false;
      }
      c.style.cursor = "grabbing";
      return;
    }
    const n = hitTest(mx, my);
    L.hovId = n?.id ?? null;
    c.style.cursor = n ? "pointer" : "grab";
  };

  const onPointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const L = live.current, c = cvs.current!;
    const d = L.drag;
    L.drag = null;
    if (!d) return;
    if (d.nodeId && L.g) {
      const n = L.g.byId.get(d.nodeId);
      if (n) { n.fx = null; n.fy = null; }
    }
    if (d.moved <= 4) {
      const [mx, my] = local(e);
      select(hitTest(mx, my)?.id ?? null); // empty space closes the drawer and clears the spotlight
    }
    c.style.cursor = L.hovId ? "pointer" : "grab";
  };

  // ── HUD data (React side, recomputed only when inputs change) ──
  const counts = useMemo(() => {
    if (!graph) return { hubs: 0, docs: 0, clauses: 0 };
    let hubs = 0, docs = 0, clauses = 0;
    for (const n of graph.nodes) {
      if (!isShown(n, scope, layers)) continue;
      if (n.type === "hub") hubs++; else if (n.type === "doc") docs++; else clauses++;
    }
    return { hubs, docs, clauses };
  }, [graph, scope, layers]);

  const results = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!graph || !q) return [];
    const score = (n: V2Node) => {
      const hay = [n.code, n.name, n.label, n.instrument ?? ""].map(s => s.toLowerCase());
      if (hay.some(s => s === q)) return 0;
      if (hay.some(s => s.startsWith(q))) return 1;
      if (hay.some(s => s.includes(q))) return 2;
      return 9;
    };
    return graph.nodes
      .filter(n => n.type !== "clause")
      .map(n => ({ n, s: score(n) + (n.type === "hub" ? 0 : 0.5) }))
      .filter(x => x.s < 9)
      .sort((a, b) => a.s - b.s || a.n.label.localeCompare(b.n.label))
      .slice(0, 7)
      .map(x => x.n);
  }, [graph, query]);

  const selected = selId && graph ? graph.byId.get(selId) ?? null : null;
  const hudOn = loadState === "ready" && !dimmed;

  const zoomCenter = (factor: number) => {
    const L = live.current, p = padFor(L.drawerOpen);
    zoomAround((p.left + L.w - p.right) / 2, (p.top + L.h - p.bottom) / 2, factor);
  };

  return (
    <>
      <style>{`.v2-scroll{scrollbar-width:thin;scrollbar-color:var(--c-ffffff-140-text) transparent}
        .v2-scroll::-webkit-scrollbar{width:8px}
        .v2-scroll::-webkit-scrollbar-thumb{background:var(--c-ffffff-120-bg);border-radius:8px}
        .v2-scroll::-webkit-scrollbar-track{background:transparent}`}</style>
      <canvas
        ref={cvs}
        className="absolute inset-0 w-full h-full"
        style={{ cursor: "grab", touchAction: "none" }}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerLeave={() => { if (!live.current.drag) live.current.hovId = null; }}
      />

      {hudOn && (
        <>
          {/* Top-left: search + scope pills */}
          <div className="absolute z-30 pointer-events-auto" style={{ top: 76, left: 16, width: 320 }}>
            <div style={GLASS} className="p-2">
              <div className="relative flex items-center">
                <Search size={14} className="absolute left-2.5" style={{ color: "var(--c-64748b-text)" }} />
                <input
                  value={query}
                  onChange={e => { setQuery(e.target.value); setSearchOpen(true); }}
                  onFocus={() => setSearchOpen(true)}
                  onBlur={() => setTimeout(() => setSearchOpen(false), 120)}
                  onKeyDown={e => {
                    if (e.key === "Enter" && results[0]) { select(results[0].id, "jump"); setSearchOpen(false); (e.target as HTMLInputElement).blur(); }
                  }}
                  placeholder="Search jurisdiction, treaty, or document..."
                  className="w-full outline-none text-xs py-2 pl-8 pr-2"
                  style={{ background: "var(--c-02060e-600-bg)", border: "1px solid var(--c-ffffff-080-border)", borderRadius: 7, color: "var(--c-e2e8f0-text)" }}
                />
              </div>
              <div className="flex gap-1 mt-2">
                {(["all", "treaty", "national", "uploaded"] as const).map(s => {
                  const on = scope === s;
                  const label = { all: "All", treaty: "Treaties", national: "National", uploaded: "Uploaded" }[s];
                  const col = s === "treaty" ? v2Palette().treaty : s === "national" ? v2Palette().national : s === "uploaded" ? v2Palette().uploaded : "var(--c-e2e8f0-text)";
                  return (
                    <button key={s} onClick={() => setScope(s)}
                      className="px-2.5 py-1 text-[11px] font-medium transition-colors"
                      style={{
                        borderRadius: 999, cursor: "pointer",
                        border: `1px solid ${on ? col : "var(--c-ffffff-080-border)"}`,
                        background: on ? "var(--c-ffffff-060-bg)" : "transparent",
                        color: on ? col : "var(--c-94a3b8-text)",
                      }}>
                      {label}
                    </button>
                  );
                })}
              </div>
            </div>
            {searchOpen && results.length > 0 && (
              <div style={GLASS} className="mt-1.5 py-1 overflow-hidden">
                {results.map(n => (
                  <button key={n.id}
                    onMouseDown={e => e.preventDefault()}
                    onClick={() => { select(n.id, "jump"); setSearchOpen(false); }}
                    className="w-full flex items-center gap-2 px-3 py-1.5 text-left hover-surface-1"
                    style={{ cursor: "pointer" }}>
                    <ShapeIcon node={n} />
                    <span className="text-xs truncate" style={{ color: "var(--c-e2e8f0-text)" }}>{n.type === "hub" ? n.name : n.label}</span>
                    <span className="ml-auto text-[10px] shrink-0" style={{ color: "var(--c-64748b-text)", fontFamily: MONO }}>
                      {n.type === "hub" ? n.code : graph?.byId.get(n.hubId)?.code}
                    </span>
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Bottom-left: legend (click to toggle a layer) + live telemetry */}
          <div className="absolute z-30 pointer-events-auto" style={{ bottom: 24, left: 16, maxWidth: "calc(50vw - 150px)" }}>
            <div style={GLASS} className="px-3 py-2">
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
                {([
                  ["treaty", "Treaty", v2Palette().treaty, "ring"],
                  ["national", "National", v2Palette().national, "ring"],
                  ["uploaded", "Uploaded", v2Palette().uploaded, "ring"],
                  ["doc", "Document", v2Palette().law, "hex"],
                  ["clause", "Clause", v2Palette().neutral, "diamond"],
                ] as const).map(([key, label, col, shape]) => {
                  const on = layers[key];
                  return (
                    <button key={key}
                      onClick={() => setLayers(l => ({ ...l, [key]: !l[key] }))}
                      className="flex items-center gap-1.5 text-[11px]"
                      style={{ cursor: "pointer", opacity: on ? 1 : 0.4, color: "var(--c-cbd5e1-text)", textDecoration: on ? "none" : "line-through" }}
                      title={`${on ? "Hide" : "Show"} ${label.toLowerCase()} layer`}>
                      <Glyph shape={shape} color={col} />{label}
                    </button>
                  );
                })}
              </div>
              <div className="mt-1.5 text-[10px] tracking-wider" style={{ color: "var(--c-64748b-text)", fontFamily: MONO }}>
                {counts.hubs} JURISDICTIONS · {counts.docs} SOURCES · {counts.clauses} CLAUSES
              </div>
            </div>
          </div>

          {/* Bottom-right: camera controls */}
          <div className="absolute z-30 pointer-events-auto flex flex-col gap-1.5 transition-all"
            style={{ bottom: 24, right: selected ? 16 + DRAWER_W + 12 : 16 }}>
            <CamButton title="Zoom in" onClick={() => zoomCenter(1.3)}><Plus size={15} /></CamButton>
            <CamButton title="Zoom out" onClick={() => zoomCenter(1 / 1.3)}><Minus size={15} /></CamButton>
            <CamButton title="Fit to screen" onClick={() => { live.current.userCam = false; fit(false); }}><Maximize2 size={14} /></CamButton>
            {selected && <CamButton title="Clear selection" onClick={() => select(null)}><X size={15} /></CamButton>}
          </div>
        </>
      )}

      {/* Right: slide-over inspector */}
      <AnimatePresence>
        {hudOn && selected && graph && (
          <motion.aside
            key="inspector"
            initial={{ x: 28, opacity: 0 }} animate={{ x: 0, opacity: 1 }} exit={{ x: 28, opacity: 0 }}
            transition={{ duration: 0.22, ease: "easeOut" }}
            className="absolute z-40 w-80 backdrop-blur-md border flex flex-col pointer-events-auto"
            style={{ top: 76, right: 16, bottom: 24, background: "var(--c-090d16-780-bg)", borderColor: "var(--c-ffffff-100-border)", borderRadius: 12, boxShadow: "0 18px 50px var(--c-000000-550-shadow)" }}>
            <Inspector g={graph} node={selected}
              onClose={() => select(null)}
              onJump={id => select(id, "jump")}
              onArchive={() => onOpenArchive(selected.country)}
              onConsult={() => onConsult(consultQuestion(selected, graph))} />
          </motion.aside>
        )}
      </AnimatePresence>

      {loadState !== "ready" && (
        <div className="absolute inset-0 flex items-center justify-center pointer-events-none select-none">
          <p className="text-[11px] tracking-[0.2em] uppercase" style={{ color: "var(--c-64748b-text)", fontFamily: MONO }}>
            {loadState === "loading" && "Fetching active regulatory sources..."}
            {loadState === "empty" && "No active sources reachable"}
            {loadState === "error" && "Backend unavailable: set VITE_AILA_API_BASE_URL"}
          </p>
        </div>
      )}
    </>
  );
}

function CamButton({ title, onClick, children }: { title: string; onClick: () => void; children: React.ReactNode }) {
  return (
    <button title={title} aria-label={title} onClick={onClick}
      className="flex items-center justify-center hover-surface-2 transition-colors"
      style={{ ...GLASS, width: 34, height: 34, color: "var(--c-cbd5e1-text)", cursor: "pointer", borderRadius: 8 }}>
      {children}
    </button>
  );
}

function Glyph({ shape, color }: { shape: "ring" | "hex" | "diamond"; color: string }) {
  return (
    <svg width="12" height="12" viewBox="0 0 12 12" aria-hidden style={{ flexShrink: 0 }}>
      {shape === "ring" && <circle cx="6" cy="6" r="4.4" fill={v2Palette().core} stroke={color} strokeWidth="1.4" />}
      {shape === "hex" && <polygon points="10.5,6 8.25,9.9 3.75,9.9 1.5,6 3.75,2.1 8.25,2.1" fill={v2Palette().core} stroke={color} strokeWidth="1.2" />}
      {shape === "diamond" && <polygon points="6,2.5 9.5,6 6,9.5 2.5,6" fill={color} />}
    </svg>
  );
}

function ShapeIcon({ node }: { node: V2Node }) {
  return <Glyph shape={node.type === "hub" ? "ring" : node.type === "doc" ? "hex" : "diamond"} color={nodeColor(node)} />;
}

function Inspector({ g, node, onClose, onJump, onArchive, onConsult }: {
  g: V2Graph; node: V2Node;
  onClose: () => void; onJump: (id: string) => void; onArchive: () => void; onConsult: () => void;
}) {
  const col = nodeColor(node);
  const hub = g.byId.get(node.hubId);
  const parent = node.parentId ? g.byId.get(node.parentId) : undefined;
  const kids = (g.children.get(node.id) ?? []).map(id => g.byId.get(id)!).filter(Boolean);
  const docs = kids.filter(k => k.type === "doc");
  const clauses = kids.filter(k => k.type === "clause");

  const metrics: Array<[string, number]> =
    node.type === "hub" ? [["Indexed documents", node.docCount], ["Extracted clauses", node.clauseCount]]
      : node.type === "doc" ? [["Extracted clauses", node.clauseCount], ["Policy pillars", node.pillars.length]]
        : [["Indicators", node.pillars.length]];

  const linkRow = (n: V2Node, label: string) => (
    <button key={n.id} onClick={() => onJump(n.id)}
      className="w-full flex items-center gap-2 px-2 py-1.5 text-left hover-surface-1 transition-colors"
      style={{ borderRadius: 6, cursor: "pointer" }}>
      <ShapeIcon node={n} />
      <span className="text-xs truncate" style={{ color: "var(--c-e2e8f0-text)" }}>{label}</span>
      {n.type !== "clause" && n.clauseCount > 0 && (
        <span className="ml-auto text-[10px] shrink-0" style={{ color: "var(--c-64748b-text)", fontFamily: MONO }}>{n.clauseCount}</span>
      )}
      <ChevronRight size={12} className="shrink-0" style={{ color: "var(--c-475569-text)", marginLeft: n.type !== "clause" && n.clauseCount > 0 ? 0 : "auto" }} />
    </button>
  );

  return (
    <>
      <div className="px-4 pt-4 pb-3" style={{ borderBottom: "1px solid var(--c-ffffff-080-border)" }}>
        <div className="flex items-center gap-2">
          <span className="text-[10px] font-semibold uppercase tracking-wider px-2 py-0.5"
            style={{ color: col, border: `1px solid ${withAlpha(col, "55")}`, background: withAlpha(col, "14"), borderRadius: 999, fontFamily: MONO }}>
            {badgeFor(node)}
          </span>
          {node.type === "hub" && <span className="text-[11px]" style={{ color: "var(--c-64748b-text)", fontFamily: MONO }}>{node.code}</span>}
          <button onClick={onClose} aria-label="Close" className="ml-auto p-1 hover-surface-2 transition-colors" style={{ borderRadius: 6, color: "var(--c-94a3b8-text)", cursor: "pointer" }}>
            <X size={15} />
          </button>
        </div>
        <h3 className="mt-2.5 text-[15px] font-semibold leading-snug" style={{ color: "var(--c-f1f5f9-text)" }}>
          {node.type === "hub" ? node.name : node.type === "clause" ? node.instrument ?? "Clause" : node.label}
        </h3>
        {node.type === "clause" && <p className="mt-1.5 text-xs leading-relaxed" style={{ color: "var(--c-cbd5e1-text)" }}>{node.label}</p>}
        <div className="mt-3 grid grid-cols-2 gap-2">
          {metrics.map(([k, v]) => (
            <div key={k} className="px-2.5 py-2" style={{ background: "var(--c-ffffff-030-bg)", border: "1px solid var(--c-ffffff-060-border)", borderRadius: 8 }}>
              <div className="text-lg font-semibold leading-none" style={{ color: "var(--c-f1f5f9-text)", fontFamily: MONO }}>{v}</div>
              <div className="mt-1 text-[10px] uppercase tracking-wider" style={{ color: "var(--c-64748b-text)" }}>{k}</div>
            </div>
          ))}
        </div>
      </div>

      <div className="v2-scroll flex-1 overflow-y-auto px-3 py-3 space-y-3">
        {node.type !== "hub" && (parent || hub) && (
          <section>
            <div className="px-1 mb-1 text-[10px] uppercase tracking-wider" style={{ color: "var(--c-64748b-text)" }}>Linked to</div>
            {parent && linkRow(parent, parent.type === "hub" ? parent.name : parent.label)}
            {hub && hub.id !== parent?.id && hub.id !== node.id && linkRow(hub, hub.name)}
          </section>
        )}

        {node.pillars.length > 0 && (
          <section>
            <div className="px-1 mb-1.5 text-[10px] uppercase tracking-wider" style={{ color: "var(--c-64748b-text)" }}>
              {node.type === "clause" ? "Indicators" : "Policy pillars"}
            </div>
            <div className="flex flex-wrap gap-1 px-1">
              {node.pillars.map(p => (
                <span key={p} className="text-[10.5px] px-2 py-0.5" style={{ color: "var(--c-cbd5e1-text)", border: "1px solid var(--c-ffffff-080-border)", borderRadius: 999 }}>{p}</span>
              ))}
            </div>
          </section>
        )}

        {node.url && (
          <a href={node.url} target="_blank" rel="noreferrer"
            className="flex items-center gap-1.5 px-1 text-[11px] hover:underline" style={{ color: "var(--c-38bdf8-text)" }}>
            <ExternalLink size={12} /> <span className="truncate">{node.url.replace(/^https?:\/\//, "")}</span>
          </a>
        )}

        {docs.length > 0 && (
          <section>
            <div className="px-1 mb-1 text-[10px] uppercase tracking-wider" style={{ color: "var(--c-64748b-text)" }}>Connected regulations ({docs.length})</div>
            {docs.map(d => linkRow(d, d.label))}
          </section>
        )}

        {clauses.length > 0 && (
          <section>
            <div className="px-1 mb-1 text-[10px] uppercase tracking-wider" style={{ color: "var(--c-64748b-text)" }}>
              {node.type === "hub" ? "Direct clauses" : "Extracted clauses"} ({clauses.length})
            </div>
            {clauses.slice(0, 40).map(c => linkRow(c, c.label))}
            {clauses.length > 40 && <div className="px-2 py-1 text-[10.5px]" style={{ color: "var(--c-64748b-text)" }}>+{clauses.length - 40} more in the Document Archive</div>}
          </section>
        )}
      </div>

      <div className="p-3 grid gap-2" style={{ borderTop: "1px solid var(--c-ffffff-080-border)" }}>
        <button onClick={onArchive}
          className="flex items-center justify-center gap-2 py-2 text-xs font-semibold hover-surface-2 transition-colors"
          style={{ borderRadius: 8, border: "1px solid var(--c-ffffff-120-border)", color: "var(--c-e2e8f0-text)", cursor: "pointer" }}>
          <Database size={13} /> Open in Document Archive
        </button>
        <button onClick={onConsult}
          className="flex items-center justify-center gap-2 py-2 text-xs font-semibold transition-opacity hover:opacity-90"
          style={{ borderRadius: 8, background: "var(--c-38bdf8-bg)", color: "var(--c-04111d-text)", cursor: "pointer" }}>
          <MessageSquare size={13} /> Start Consultation
        </button>
      </div>
    </>
  );
}
