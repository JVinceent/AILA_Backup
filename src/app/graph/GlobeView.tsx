import React, { useEffect, useMemo, useRef, useState } from "react";
import Globe from "react-globe.gl";
import * as THREE from "three";
import { API_BASE } from "../lib/api";
import { withAlpha } from "../lib/colors";
import { useTheme } from "../lib/theme";

// WebGL colors per theme (the globe cannot read CSS variables).
const GLOBE = {
  dark: {
    body: "#0B0E1A", emissive: "#0a0a1a", atmosphere: "#818CF8", hex: "rgba(129,140,248,0.4)",
    point: "#818CF8", pointSel: "#FFFFFF", ring: "129,140,248", arc: ["rgba(129,140,248,0.08)", "rgba(165,180,252,0.6)"],
    tip: "color:#E2E8F0;background:#0B0F1A;border:1px solid rgba(129,140,248,0.4)",
  },
  light: {
    body: "#e6eaf4", emissive: "#7d86a3", atmosphere: "#a5b4fc", hex: "rgba(79,70,229,0.5)",
    point: "#4F46E5", pointSel: "#0F172A", ring: "79,70,229", arc: ["rgba(79,70,229,0.12)", "rgba(79,70,229,0.75)"],
    tip: "color:#0F172A;background:#FFFFFF;border:1px solid rgba(79,70,229,0.35);box-shadow:0 6px 18px rgba(15,23,42,0.12)",
  },
};

// Country / body centroids (lat,lng). Global bodies placed at their HQ cities.
const CENTROIDS: Record<string, { lat: number; lng: number; flag: string }> = {
  Singapore:   { lat: 1.29,  lng: 103.85, flag: "🇸🇬" },
  Malaysia:    { lat: 3.14,  lng: 101.69, flag: "🇲🇾" },
  Thailand:    { lat: 13.75, lng: 100.5,  flag: "🇹🇭" },
  Philippines: { lat: 14.6,  lng: 120.98, flag: "🇵🇭" },
  Indonesia:   { lat: -6.2,  lng: 106.85, flag: "🇮🇩" },
  Vietnam:     { lat: 21.03, lng: 105.85, flag: "🇻🇳" },
  Australia:   { lat: -35.28,lng: 149.13, flag: "🇦🇺" },
  ASEAN:       { lat: -6.2,  lng: 106.85, flag: "🌏" },
  WTO:         { lat: 46.22, lng: 6.14,   flag: "🌐" },
  OECD:        { lat: 48.85, lng: 2.35,   flag: "🌐" },
  UNCTAD:      { lat: 46.22, lng: 6.14,   flag: "🌐" },
  APEC:        { lat: 1.29,  lng: 103.85, flag: "🌐" },
  CPTPP:       { lat: -41.29,lng: 174.78, flag: "🌐" },
  EU:          { lat: 50.85, lng: 4.35,   flag: "🇪🇺" },
  USA:         { lat: 38.9,  lng: -77.04, flag: "🇺🇸" },
};
// world-countries polygons (globe.gl canonical dataset) — for the hex country map
const COUNTRIES_URL = "https://raw.githubusercontent.com/vasturiano/globe.gl/master/example/datasets/ne_110m_admin_0_countries.geojson";

// Pillar palette — each RDTII pillar gets its own colour + a compact chip label so the
// law panel reads as a set of tags rather than a run-on line of text.
const PILLAR_STYLES: Array<{ test: RegExp; short: string; color: string }> = [
  { test: /cross[- ]?border/i,               short: "Cross-border",      color: "#818CF8" },
  { test: /domestic|privacy|protection/i,    short: "Domestic privacy",  color: "#34D399" },
  { test: /cyber|security/i,                 short: "Cyber security",    color: "#FBBF24" },
  { test: /competition|trade|market/i,       short: "Trade & market",    color: "#F472B6" },
];
function pillarStyle(name: string): { short: string; color: string } {
  const m = PILLAR_STYLES.find((p) => p.test.test(name));
  return m ? { short: m.short, color: m.color } : { short: name, color: "#94A3B8" };
}

type ApiNode = {
  id: string; type: string; label: string; country: string; region: string;
  url?: string; instrument?: string; pillars?: string[]; policies?: string[]; coverage?: string; timeframe?: string;
};
type CountryPoint = { id: string; country: string; label: string; lat: number; lng: number; count: number; region: string; flag: string };

interface Props { onSelect: (n: any) => void; dimmed: boolean; }

export default function GlobeView({ onSelect, dimmed }: Props) {
  const wrap = useRef<HTMLDivElement>(null);
  const globeRef = useRef<any>(null);
  const [size, setSize] = useState({ w: 800, h: 600 });
  const [nodes, setNodes] = useState<ApiNode[]>([]);
  const [points, setPoints] = useState<CountryPoint[]>([]);
  const [arcs, setArcs] = useState<any[]>([]);
  const [countries, setCountries] = useState<any[]>([]);
  const [selected, setSelected] = useState<CountryPoint | null>(null);
  const [state, setState] = useState<"loading" | "ready" | "empty" | "error">("loading");

  useEffect(() => {
    const el = wrap.current; if (!el) return;
    const ro = new ResizeObserver(() => setSize({ w: el.clientWidth, h: el.clientHeight }));
    ro.observe(el); setSize({ w: el.clientWidth, h: el.clientHeight });
    return () => ro.disconnect();
  }, []);

  // country map (hex polygons) — graceful fallback to plain globe if offline
  useEffect(() => {
    fetch(COUNTRIES_URL).then((r) => r.json())
      .then((geo) => setCountries((geo.features ?? []).filter((f: any) => f.properties?.ISO_A2 !== "AQ")))
      .catch(() => setCountries([]));
  }, []);

  // real /graph data → markers + arcs
  useEffect(() => {
    const base = API_BASE;
    if (!base) { setState("error"); return; }
    fetch(`${base}/graph`).then((r) => r.json()).then((g: { nodes: ApiNode[] }) => {
      const all = g.nodes ?? [];
      setNodes(all);
      const regs = all.filter((n) => n.type === "regulation");
      const pts = all.filter((n) => n.type === "country").map((c) => {
        const geo = CENTROIDS[c.country]; if (!geo) return null;
        return { id: c.id, country: c.country, label: c.label, lat: geo.lat, lng: geo.lng, region: c.region, flag: geo.flag, count: regs.filter((r) => r.country === c.country).length };
      }).filter(Boolean) as CountryPoint[];
      setPoints(pts); setState(pts.length ? "ready" : "empty");

      const byRegion = new Map<string, CountryPoint[]>();
      for (const p of pts) { if (!byRegion.has(p.region)) byRegion.set(p.region, []); byRegion.get(p.region)!.push(p); }
      const a: any[] = [];
      for (const grp of byRegion.values())
        for (let i = 0; i < grp.length; i++) for (let j = i + 1; j < grp.length; j++)
          a.push({ startLat: grp[i].lat, startLng: grp[i].lng, endLat: grp[j].lat, endLng: grp[j].lng });
      setArcs(a);
    }).catch(() => setState("error"));
  }, []);

  useEffect(() => {
    const g = globeRef.current; if (!g || state !== "ready") return;
    g.controls().autoRotate = true; g.controls().autoRotateSpeed = 0.5; g.controls().enableZoom = true;
    g.pointOfView({ lat: 8, lng: 110, altitude: 2.3 }, 0);
  }, [state]);

  const theme = useTheme();
  const GC = GLOBE[theme];
  const globeMaterial = useMemo(
    () => new THREE.MeshPhongMaterial({ color: GC.body, emissive: GC.emissive, shininess: 3, transparent: true, opacity: 0.98 }),
    [GC],
  );
  const maxCount = Math.max(1, ...points.map((p) => p.count));

  const flyTo = (p: CountryPoint) => {
    setSelected(p);
    const g = globeRef.current;
    if (g) { g.controls().autoRotate = false; g.pointOfView({ lat: p.lat, lng: p.lng, altitude: 1.5 }, 1000); }
  };
  const openReg = (r: ApiNode) => onSelect({
    id: r.id, type: "regulation", label: r.instrument || r.label, url: r.url,
    color: "#1E3A5F", glowColor: "#1E3A5F",
    details: {
      category: r.coverage || "Regulation", enacted: r.timeframe || "N/A", status: "Active",
      clauses: r.policies?.length ?? 0, amendments: 0, coverage: r.country, confidence: 0.9,
      description: `${r.instrument || r.label}\n\nPillars: ${(r.pillars ?? []).join(", ") || "—"}\nPolicy focus: ${(r.policies ?? []).join("; ") || "—"}`,
    },
  });

  const selectedRegs = selected ? nodes.filter((n) => n.type === "regulation" && n.country === selected.country) : [];

  return (
    <div ref={wrap} className="absolute inset-0" style={{ background: "linear-gradient(var(--c-818cf8-050-bg) 1px, transparent 1px) 0 0 / 56px 56px, linear-gradient(90deg, var(--c-818cf8-050-bg) 1px, transparent 1px) 0 0 / 56px 56px, radial-gradient(ellipse at 50% 42%, var(--c-312e81-220-bg) 0%, var(--c-000000-bg) 72%)", opacity: dimmed ? 0.25 : 1, transition: "opacity 0.3s" }}>
      {state === "ready" && (
        <Globe
          ref={globeRef}
          width={size.w} height={size.h}
          backgroundColor="rgba(0,0,0,0)"
          globeMaterial={globeMaterial}
          showAtmosphere atmosphereColor={GC.atmosphere} atmosphereAltitude={0.14}
          // country map — hex-dotted continents (crisp indigo-grey)
          hexPolygonsData={countries}
          hexPolygonResolution={3}
          hexPolygonMargin={0.4}
          hexPolygonAltitude={0.004}
          hexPolygonColor={() => GC.hex}
          // jurisdiction markers (sharp indigo columns)
          pointsData={points}
          pointLat="lat" pointLng="lng"
          pointColor={(d: any) => (selected?.id === d.id ? GC.pointSel : GC.point)}
          pointAltitude={(d: any) => 0.01 + (d.count / maxCount) * 0.08}
          pointRadius={(d: any) => 0.32 + (d.count / maxCount) * 0.42}
          pointLabel={(d: any) => `<div style="font:600 12px Inter,sans-serif;${GC.tip};padding:6px 10px">${d.flag} ${d.label} · ${d.count} sources</div>`}
          onPointClick={(d: any) => flyTo(d)}
          // pulse rings under markers
          ringsData={points}
          ringLat="lat" ringLng="lng"
          ringColor={() => (t: number) => `rgba(${GC.ring},${1 - t})`}
          ringMaxRadius={2.2} ringPropagationSpeed={1.3} ringRepeatPeriod={1800}
          // regional cross-border arcs
          arcsData={arcs}
          arcColor={() => GC.arc}
          arcAltitude={0.22} arcStroke={0.35}
          arcDashLength={0.5} arcDashGap={0.5} arcDashAnimateTime={2800}
        />
      )}

      {/* country → regulations side panel (dark, matched to the graph modal) */}
      {selected && (
        <div className="absolute top-0 right-0 bottom-0 z-40 flex flex-col" style={{ width: "320px", background: "var(--c-080b14-950-bg)", backdropFilter: "blur(20px)", borderLeft: "1px solid var(--c-818cf8-180-border)", boxShadow: "-8px 0 40px var(--c-000000-500-shadow)" }}>
          <div className="flex items-center gap-2 p-4" style={{ borderBottom: "1px solid var(--c-ffffff-080-border)" }}>
            <span className="text-2xl">{selected.flag}</span>
            <div className="flex-1">
              <h3 className="font-semibold text-sm" style={{ color: "var(--c-f1f4fa-text)" }}>{selected.label}</h3>
              <p className="text-xs" style={{ color: "var(--c-a6aec0-text)" }}>{selectedRegs.length} tracked sources · {selected.region}</p>
            </div>
            <button onClick={() => setSelected(null)} className="text-xs px-2 py-1 rounded" style={{ color: "var(--c-a6aec0-text)", border: "1px solid var(--c-ffffff-100-border)", background: "var(--c-ffffff-040-bg)", cursor: "pointer" }}>✕</button>
          </div>
          <div className="flex-1 overflow-y-auto p-3 space-y-2">
            {selectedRegs.map((r) => {
              const pillars = r.pillars ?? [];
              const accent = pillars.length ? pillarStyle(pillars[0]).color : "#4B5468";
              return (
                <button key={r.id} onClick={() => openReg(r)} className="w-full text-left rounded-lg transition-colors group"
                  style={{ background: "var(--c-ffffff-030-bg)", border: "1px solid var(--c-ffffff-080-border)", borderLeft: `2px solid ${accent}`, cursor: "pointer", padding: "10px 12px" }}
                  onMouseEnter={(e) => (e.currentTarget.style.background = "rgba(129,140,248,0.1)")}
                  onMouseLeave={(e) => (e.currentTarget.style.background = "var(--c-ffffff-030-bg)")}>
                  <p className="text-xs font-medium leading-snug" style={{ color: "var(--c-eef1f7-text)" }}>{r.instrument || r.label}</p>
                  <div className="flex flex-wrap gap-1.5 mt-2">
                    {pillars.length ? pillars.map((p) => {
                      const ps = pillarStyle(p);
                      return (
                        <span key={p} className="inline-flex items-center gap-1" title={p}
                          style={{ fontSize: "10px", fontWeight: 600, color: ps.color, background: withAlpha(ps.color, "1F"), border: `1px solid ${withAlpha(ps.color, "44")}`, borderRadius: "999px", padding: "2px 8px", fontFamily: "IBM Plex Sans, sans-serif", letterSpacing: "0.02em" }}>
                          <span style={{ width: 5, height: 5, borderRadius: "50%", background: ps.color, display: "inline-block" }} />
                          {ps.short}
                        </span>
                      );
                    }) : (
                      <span style={{ fontSize: "10px", color: "var(--c-8b93a7-text)", fontFamily: "IBM Plex Sans, sans-serif" }}>{r.region}</span>
                    )}
                  </div>
                </button>
              );
            })}
            {selectedRegs.length === 0 && <p className="text-xs text-center py-6" style={{ color: "var(--c-a6aec0-text)" }}>No tracked sources.</p>}
          </div>
        </div>
      )}

      {state !== "ready" && (
        <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
          <p className="text-xs tracking-widest uppercase" style={{ color: "var(--c-a6aec0-text)", fontFamily: "IBM Plex Sans, sans-serif" }}>
            {state === "loading" ? "Loading globe…" : state === "empty" ? "No active jurisdictions" : "Backend unavailable"}
          </p>
        </div>
      )}
    </div>
  );
}
