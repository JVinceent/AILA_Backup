import { NODE_PALETTE } from "../constants";
import { h2r, pillarColor, pillarShort } from "../lib/colors";
import { flagFor, shortLabelFor } from "../lib/format";
import { getTheme } from "../lib/theme";
import type { ApiGraph, ApiGraphNode, Clause, EdgeType, GEdge, GNode, NodeType, ProjNode } from "../types";

export const GRAPH_ACCENT = "#818CF8";  // the single Jigsaw-blue accent

export function graphFromApi(payload: ApiGraph, w: number, h: number): { nodes: GNode[]; edges: GEdge[] } {
  const sphere = Math.min(w, h) * 0.46;
  const nodes: GNode[] = [], edges: GEdge[] = [];
  const jit = (m = 18) => (Math.random() - 0.5) * m;

  const byId = new Map(payload.nodes.map(n => [n.id, n]));
  const children = new Map<string, string[]>();
  for (const e of payload.edges) {
    if (!children.has(e.source)) children.set(e.source, []);
    children.get(e.source)!.push(e.target);
  }
  const pos = new Map<string, { x: number; y: number; z: number; angle: number }>();
  const pushEdge = (s: string, t: string) =>
    edges.push({
      id: `${s}->${t}`, sourceId: s, targetId: t, type: "cluster",
      particles: Array.from({ length: 2 }, () => ({ progress: Math.random(), speed: 0.0018 + Math.random() * 0.0025, opacity: 0.7 })),
    });

  const countries = payload.nodes.filter(n => n.type === "country");
  const placedRegs = new Set<string>();

  const placeReg = (r: ApiGraphNode, cx: number, cy: number, cz: number, baseAngle: number, idx: number, n: number, color: string) => {
    if (placedRegs.has(r.id)) return;
    placedRegs.add(r.id);
    const ra = baseAngle + (n > 1 ? (idx / (n - 1) - 0.5) * 1.4 : 0);
    const rr = 70 + (idx % 3) * 20;
    const rx = cx + rr * Math.cos(ra) + jit(), ry = cy + rr * Math.sin(ra) * 0.9 + jit(), rz = cz + rr * Math.sin(ra * 0.8) * 0.7 + jit();
    nodes.push({
      id: r.id, type: "regulation", label: r.label, shortLabel: shortLabelFor(r.label),
      x: rx, y: ry, z: rz,
      vx: 0, vy: 0, vz: 0, radius: 6.5, color, glowColor: color, pulsePhase: Math.random() * Math.PI * 2,
      url: r.url,
      details: {
        category: r.coverage || "Regulation", enacted: r.timeframe || "N/A", status: "Active",
        clauses: r.policies?.length ?? 0, amendments: 0, coverage: r.country, confidence: 0.9,
        description: `${r.instrument}\n\nPillars: ${(r.pillars ?? []).join(", ") || "—"}\nPolicy focus: ${(r.policies ?? []).join("; ") || "—"}`,
      },
    });
    // clause leaf nodes (Document Archive) orbit their regulation as static micro-dots
    const clauseKids = (children.get(r.id) ?? []).map(id => byId.get(id)!).filter(k => k && k.type === "clause");
    clauseKids.forEach((cl, k) => {
      const ca = ra + ((clauseKids.length > 1 ? k / (clauseKids.length - 1) - 0.5 : 0) * 1.6) + k * 0.7;
      const cr = 20 + (k % 4) * 7;
      const ox = cr * Math.cos(ca), oy = cr * Math.sin(ca), oz = cr * Math.sin(ca * 0.6) * 0.6;
      nodes.push({
        id: cl.id, type: "clause", label: cl.label, parentId: r.id, ox, oy, oz,
        x: rx + ox, y: ry + oy, z: rz + oz, vx: 0, vy: 0, vz: 0,
        radius: 2.6, color: "#94A3B8", glowColor: "#94A3B8", pulsePhase: Math.random() * Math.PI * 2,
        url: cl.url,
        details: {
          category: (cl as any).coverage || "Clause", enacted: "N/A", status: "Active",
          clauses: 0, amendments: 0, coverage: cl.country, confidence: 0.9,
          description: `${cl.label}${cl.pillars?.length ? `\n\nIndicators: ${cl.pillars.join(", ")}` : ""}`,
        },
      });
      pushEdge(r.id, cl.id);
    });
  };

  countries.forEach((c, i) => {
    const angle = (i / countries.length) * Math.PI * 2 - Math.PI / 2;
    const nx = sphere * Math.cos(angle) * 0.9;
    const ny = sphere * Math.sin(angle * 1.3) * 0.45;
    const nz = sphere * Math.sin(angle) * 0.82;
    pos.set(c.id, { x: nx, y: ny, z: nz, angle });

    const kids = (children.get(c.id) ?? []).map(id => byId.get(id)!).filter(Boolean);
    const regCount = payload.nodes.filter(n => n.type === "regulation" && n.country === c.country).length;

    nodes.push({
      id: c.id, type: "country", label: c.label, flag: flagFor(c.country),
      x: nx + jit(), y: ny + jit(), z: nz + jit(), vx: 0, vy: 0, vz: 0,
      radius: 21, color: NODE_PALETTE.country, glowColor: GRAPH_ACCENT, pulsePhase: Math.random() * Math.PI * 2,
      details: {
        category: "Jurisdiction", enacted: "N/A", status: "Active",
        clauses: 0, amendments: 0, coverage: c.label, confidence: 1,
        description: `${c.label} — ${regCount} tracked source${regCount === 1 ? "" : "s"} (${c.region}).`,
        regulations: regCount, complianceScore: 0.8,
      },
    });

    const pillarKids = kids.filter(k => k.type === "pillar");
    const regKids = kids.filter(k => k.type === "regulation");

    // pillar sub-hubs around the country
    pillarKids.forEach((pl, pIdx) => {
      const pa = angle + (pillarKids.length > 1 ? (pIdx / (pillarKids.length - 1) - 0.5) * 1.0 : 0);
      const pr = 130;
      const px = nx + pr * Math.cos(pa), py = ny + pr * Math.sin(pa) * 0.92, pz = nz + pr * Math.sin(pa * 0.8) * 0.7;
      const col = pillarColor(pl.pillar);
      nodes.push({
        id: pl.id, type: "pillar", label: pl.label, shortLabel: pillarShort(pl.label),
        countryId: c.id, x: px + jit(), y: py + jit(), z: pz + jit(), vx: 0, vy: 0, vz: 0,
        radius: 11, color: col, glowColor: col, pulsePhase: Math.random() * Math.PI * 2,
        details: {
          category: "Policy pillar", enacted: "N/A", status: "Active",
          clauses: 0, amendments: 0, coverage: c.label, confidence: 1,
          description: `${pl.label} — ${(children.get(pl.id) ?? []).length} instruments in ${c.label}.`,
        },
      });
      pushEdge(c.id, pl.id);

      const plRegs = (children.get(pl.id) ?? []).map(id => byId.get(id)!).filter(Boolean);
      plRegs.forEach((r, j) => {
        placeReg(r, px, py, pz, pa, j, plRegs.length, col);
        pushEdge(pl.id, r.id);
      });
    });

    // regulations with no pillar hang directly off the country hub — still pillar-coded
    // by their own tags when present, else muted slate.
    regKids.forEach((r, j) => {
      placeReg(r, nx, ny, nz, angle, j, regKids.length, pillarColor((r as any).pillars?.[0]));
      pushEdge(c.id, r.id);
    });

    // uploaded / live / validated documents attach straight to the country hub
    const clauseKids = kids.filter(k => k.type === "clause");
    clauseKids.forEach((cl, k) => {
      const ca = angle + ((clauseKids.length > 1 ? k / (clauseKids.length - 1) - 0.5 : 0) * 1.8);
      const cr = 46 + (k % 5) * 9;
      const ox = cr * Math.cos(ca), oy = cr * Math.sin(ca) * 0.9, oz = cr * Math.sin(ca * 0.6) * 0.6;
      nodes.push({
        id: cl.id, type: "clause", label: cl.label, parentId: c.id, ox, oy, oz,
        x: nx + ox, y: ny + oy, z: nz + oz, vx: 0, vy: 0, vz: 0,
        radius: 2.6, color: "#94A3B8", glowColor: "#94A3B8", pulsePhase: Math.random() * Math.PI * 2,
        url: cl.url,
        details: { category: "Clause", enacted: "N/A", status: "Active", clauses: 0, amendments: 0, coverage: cl.country, confidence: 0.9, description: cl.label },
      });
      pushEdge(c.id, cl.id);
    });
  });

  return { nodes, edges };
}

export function applyForces(allNodes: GNode[], edges: GEdge[], w: number, h: number) {
  const radius = Math.min(w, h) * 0.46;
  const REP = 6200, CK = 0.07, XK = 0.016, GR = 0.00038, D = 0.88;
  // clause satellites don't participate in the O(n²) sim — they follow their parent (below)
  const nodes = allNodes.filter(n => n.type !== "clause");
  nodes.forEach(n => {
    n.vx += (-n.x) * GR;
    n.vy += (-n.y) * GR;
    n.vz += (-n.z) * GR;
  });
  for (let i = 0; i < nodes.length; i++) {
    for (let j = i+1; j < nodes.length; j++) {
      const dx=nodes[j].x-nodes[i].x, dy=nodes[j].y-nodes[i].y, dz=nodes[j].z-nodes[i].z;
      const d2=dx*dx+dy*dy+dz*dz||1, d=Math.sqrt(d2);
      if (d < (nodes[i].radius+nodes[j].radius+24)*4.6) {
        const f=REP/d2;
        nodes[i].vx-=(dx/d)*f; nodes[i].vy-=(dy/d)*f; nodes[i].vz-=(dz/d)*f;
        nodes[j].vx+=(dx/d)*f; nodes[j].vy+=(dy/d)*f; nodes[j].vz+=(dz/d)*f;
      }
    }
  }
  const nm = new Map(nodes.map(n=>[n.id,n]));
  edges.forEach(e => {
    const s=nm.get(e.sourceId), t=nm.get(e.targetId);
    if (!s||!t) return;
    const dx=t.x-s.x, dy=t.y-s.y, dz=t.z-s.z;
    const d=Math.sqrt(dx*dx+dy*dy+dz*dz)||1;
    const rest=e.type==="cluster"?(s.type==="country"?150:78):265;
    const k=e.type==="cluster"?CK:XK, f=(d-rest)*k;
    s.vx+=(dx/d)*f; s.vy+=(dy/d)*f; s.vz+=(dz/d)*f;
    t.vx-=(dx/d)*f; t.vy-=(dy/d)*f; t.vz-=(dz/d)*f;
  });
  nodes.forEach(n => {
    n.vx=(n.vx+(Math.random()-.5)*0.05)*D;
    n.vy=(n.vy+(Math.random()-.5)*0.05)*D;
    n.vz=(n.vz+(Math.random()-.5)*0.05)*D;
    n.x+=n.vx; n.y+=n.vy;
    n.z+=n.vz;

    const d = Math.sqrt(n.x*n.x + n.y*n.y + n.z*n.z) || 1;
    const maxD = radius * 1.25;
    if (d > maxD) {
      const s = maxD / d;
      n.x *= s; n.y *= s; n.z *= s;
      n.vx *= 0.7; n.vy *= 0.7; n.vz *= 0.7;
    }
  });
  // clause satellites track their parent node
  for (const c of allNodes) {
    if (c.type !== "clause") continue;
    const p = nm.get(c.parentId ?? "");
    if (p) { c.x = p.x + (c.ox ?? 0); c.y = p.y + (c.oy ?? 0); c.z = p.z + (c.oz ?? 0); }
  }
}

export const EDGE_COLORS: Record<EdgeType, [string, number, number]> = {
  cluster:    ["129,140,248", 0.15, 0.5],   // indigo, delicate
  precedent:  ["129,140,248", 0.26, 0.6],
  amendment:  ["165,180,252", 0.34, 0.7],
  simulation: ["129,140,248", 0.24, 0.6],
};

// Light-theme stand-ins for the dark canvas colors (dark values stay inline below).
const LIGHT = {
  bg: "#f6f7fb", wash0: "rgba(99,102,241,0.07)", wash1: "rgba(99,102,241,0.03)", wash2: "rgba(246,247,251,0)",
  grid: "rgba(79,70,229,0.08)", tick: "rgba(79,70,229,0.16)", edge: "79,70,229", edgeAlpha: 1.5,
  clause: "#94A3B8", clauseHot: "#4F46E5", orb: "#FFFFFF", orbLine: "rgba(15,23,42,0.08)",
  rim: "rgba(255,255,255,0.85)", ring: "#0F172A", scan: "79,70,229", flag: "#0F172A",
  labelShadow: "rgba(255,255,255,0.95)", country: "#0F172A", reg: "#334155",
};

export const NODE_ORDER: Record<NodeType, number> = { clause:0, amendment:1, regulation:2, pillar:3, country:4 };

export interface GraphView {
  yaw: number;
  pitch: number;
  zoom: number;
}

export function projectNode(n: GNode, w: number, h: number, view: GraphView): ProjNode {
  const cy = Math.cos(view.yaw), sy = Math.sin(view.yaw);
  const cp = Math.cos(view.pitch), sp = Math.sin(view.pitch);

  const x1 = n.x * cy - n.z * sy;
  const z1 = n.x * sy + n.z * cy;
  const y2 = n.y * cp - z1 * sp;
  const z2 = n.y * sp + z1 * cp;

  const cam = 720;
  const depth = cam + z2;
  const persp = Math.max(0.2, (cam / Math.max(120, depth)) * view.zoom);

  return {
    x: w / 2 + x1 * persp,
    y: h / 2 + y2 * persp,
    z: z2,
    r: Math.max(2, n.radius * persp),
  };
}

export function drawGraph(
  ctx: CanvasRenderingContext2D,
  nodes: GNode[], edges: GEdge[],
  w: number, h: number,
  hovId: string|null, selId: string|null,
  time: number, dimmed: boolean,
  view: GraphView,
  scanId: string|null, scanGlow: number
): Record<string, ProjNode> {
  ctx.clearRect(0,0,w,h);
  const L = getTheme() === "light" ? LIGHT : null;

  // ── Pure-black base with a faint indigo depth wash (Jigsaw minimalist) ───────
  ctx.fillStyle=L?L.bg:"#000000"; ctx.fillRect(0,0,w,h);
  const bg=ctx.createRadialGradient(w/2,h*0.42,0,w/2,h*0.42,Math.max(w,h)*0.75);
  bg.addColorStop(0,L?L.wash0:"rgba(99,102,241,0.10)");
  bg.addColorStop(0.55,L?L.wash1:"rgba(49,46,129,0.05)");
  bg.addColorStop(1,L?L.wash2:"rgba(0,0,0,0)");
  ctx.fillStyle=bg; ctx.fillRect(0,0,w,h);

  // Sharp low-opacity indigo grid — crisp 1px lines, tiny intersection ticks
  const G=56;
  ctx.strokeStyle=L?L.grid:"rgba(129,140,248,0.055)"; ctx.lineWidth=1;
  ctx.beginPath();
  for (let x=(w/2)%G; x<w; x+=G) { ctx.moveTo(Math.round(x)+0.5,0); ctx.lineTo(Math.round(x)+0.5,h); }
  for (let y=(h/2)%G; y<h; y+=G) { ctx.moveTo(0,Math.round(y)+0.5); ctx.lineTo(w,Math.round(y)+0.5); }
  ctx.stroke();
  ctx.fillStyle=L?L.tick:"rgba(129,140,248,0.1)";
  for (let x=(w/2)%G; x<w; x+=G) for (let y=(h/2)%G; y<h; y+=G) ctx.fillRect(Math.round(x),Math.round(y),1,1);

  ctx.globalAlpha = dimmed ? 0.22 : 1;
  const projected = new Map<string, ProjNode>(nodes.map(n => [n.id, projectNode(n, w, h, view)]));

  const nm=new Map(nodes.map(n=>[n.id,n]));
  edges.forEach(e=>{
    const s=nm.get(e.sourceId),t=nm.get(e.targetId);
    const ps=projected.get(e.sourceId), pt=projected.get(e.targetId);
    if (!s||!t||!ps||!pt) return;
    const [rgb0,alpha0,lw]=EDGE_COLORS[e.type];
    const rgb=L?L.edge:rgb0, alpha=L?Math.min(1,alpha0*L.edgeAlpha):alpha0;
    const depthAlpha = Math.max(0.2, 0.6 + ((ps.z + pt.z) / 2) / 1200);
    ctx.beginPath(); ctx.moveTo(ps.x,ps.y); ctx.lineTo(pt.x,pt.y);
    ctx.strokeStyle=`rgba(${rgb},${(alpha * depthAlpha).toFixed(3)})`; ctx.lineWidth=lw; ctx.stroke();
    e.particles.forEach(pp=>{
      const px=ps.x+(pt.x-ps.x)*pp.progress, py=ps.y+(pt.y-ps.y)*pp.progress;
      ctx.save(); ctx.shadowColor=`rgb(${rgb})`; ctx.shadowBlur=5;
      ctx.beginPath(); ctx.arc(px,py,1.5,0,Math.PI*2);
      ctx.fillStyle=`rgba(${rgb},${pp.opacity})`; ctx.fill(); ctx.restore();
    });
  });

  [...nodes]
    .sort((a,b)=>{
      const pa = projected.get(a.id)!;
      const pb = projected.get(b.id)!;
      if (pa.z !== pb.z) return pa.z - pb.z;
      return NODE_ORDER[a.type]-NODE_ORDER[b.type];
    })
    .forEach(n=>{
    const pn = projected.get(n.id)!;
    const isH=n.id===hovId, isS=n.id===selId;
    const pulse=(Math.sin(time*0.0022+n.pulsePhase)+1)/2;

    const NC="#94A3B8";       // base node grey (slate-400)
    const NC_DARK="#64748B";   // emphasis grey (slate-500)

    // Sharp, fully-opaque circles — solid fills with a crisp rim (no washed-out gradients).
    const circle=(x:number,y:number,r:number)=>{ctx.beginPath();ctx.arc(x,y,Math.max(0.5,r),0,Math.PI*2);};
    const solid=(x:number,y:number,r:number,color:string)=>{ctx.fillStyle=color; circle(x,y,r); ctx.fill();};

    // Clause nodes: small solid motes (Document Archive leaves)
    if (n.type==="clause") {
      ctx.save();
      const s=Math.max(1.6,pn.r*0.55);
      if (isH||isS){ ctx.shadowColor=GRAPH_ACCENT; ctx.shadowBlur=8; solid(pn.x,pn.y,s,L?L.clauseHot:"#C7D2FE"); }
      else solid(pn.x,pn.y,s,L?L.clause:"#A5ADC2");
      ctx.restore();
      return;
    }

    // Country / pillar: soft breathing halo ring in the node's accent colour
    if (n.type==="country"||n.type==="pillar") {
      ctx.save();
      ctx.strokeStyle=h2r(n.glowColor,0.26+pulse*0.16); ctx.lineWidth=1;
      circle(pn.x,pn.y,pn.r+(n.type==="country"?7:5)+pulse*3); ctx.stroke();
      ctx.restore();
    }

    // Amendment: pulsing grey ring
    if (n.type==="amendment") {
      const ap=(Math.sin(time*0.008+n.pulsePhase)+1)/2;
      ctx.save();
      ctx.strokeStyle=h2r(NC_DARK,0.25+ap*0.35); ctx.lineWidth=1;
      circle(pn.x,pn.y,pn.r+5+ap*4); ctx.stroke();
      ctx.restore();
    }

    // Ambient scan highlight — the "found" node blooms indigo with an expanding ring
    if (n.id===scanId && scanGlow>0.02) {
      ctx.save();
      ctx.shadowColor=GRAPH_ACCENT; ctx.shadowBlur=24*scanGlow;
      ctx.strokeStyle=`rgba(${L?L.scan:"129,140,248"},${0.85*scanGlow})`; ctx.lineWidth=1.5;
      circle(pn.x,pn.y,pn.r+5+scanGlow*22); ctx.stroke();
      ctx.strokeStyle=`rgba(${L?L.scan:"129,140,248"},${0.95*scanGlow})`;
      circle(pn.x,pn.y,pn.r+2); ctx.stroke();
      ctx.restore();
    }

    // Node body — glowing points on black. Countries are dark glass orbs with an
    // indigo ring; pillars/regulations are pillar-coloured discs with a soft aura.
    const accent = n.glowColor;
    ctx.save();
    if (n.type==="country") {
      // dark glass orb: soft accent aura → dark fill → indigo ring → inner glass hairline
      ctx.shadowColor=h2r(accent, isS||isH?0.9:0.5); ctx.shadowBlur=isS?24:isH?16:11;
      solid(pn.x,pn.y,pn.r,L?L.orb:"#0E1524");
      ctx.shadowBlur=0;
      ctx.strokeStyle=h2r(accent,isS?1:0.72); ctx.lineWidth=isS?1.9:1.4;
      circle(pn.x,pn.y,pn.r); ctx.stroke();
      ctx.strokeStyle=L?L.orbLine:"rgba(255,255,255,0.06)"; ctx.lineWidth=1;
      circle(pn.x,pn.y,pn.r-3); ctx.stroke();
    } else if (n.type==="pillar") {
      ctx.shadowColor=h2r(accent,0.8); ctx.shadowBlur=isS?18:isH?13:8;
      solid(pn.x,pn.y,pn.r,accent);
      ctx.shadowBlur=0;
      ctx.strokeStyle=L?L.rim:"rgba(6,9,16,0.55)"; ctx.lineWidth=1;   // dark seat rim on black
      circle(pn.x,pn.y,pn.r); ctx.stroke();
    } else {
      // regulation / other — small pillar-coloured glow-dot, no beady white rim
      ctx.shadowColor=h2r(accent, isS||isH?0.95:0.6); ctx.shadowBlur=isS?15:isH?11:5;
      solid(pn.x,pn.y,pn.r,accent);
      if (isS||isH){ ctx.shadowBlur=0; ctx.strokeStyle=h2r(L?L.ring:"#FFFFFF",0.6); ctx.lineWidth=1; circle(pn.x,pn.y,pn.r); ctx.stroke(); }
    }
    ctx.restore();

    // Flag text for country nodes
    if (n.type==="country"&&n.flag) {
      ctx.save();
      ctx.font=`700 ${Math.floor(pn.r*0.7)}px sans-serif`;
      ctx.textAlign="center"; ctx.textBaseline="middle";
      ctx.fillStyle=L?L.flag:"#FFFFFF";
      ctx.shadowColor=L?"transparent":"rgba(15,23,42,0.35)"; ctx.shadowBlur=2;
      ctx.fillText(n.flag,pn.x,pn.y+1);
      ctx.restore();
    }

    // Alert dot
    if (n.alerting) {
      const ap=(Math.sin(time*0.009+n.pulsePhase)+1)/2;
      ctx.save(); ctx.shadowColor="#EF4444"; ctx.shadowBlur=5;
      ctx.beginPath(); ctx.arc(pn.x+pn.r-1,pn.y-pn.r+1,3,0,Math.PI*2);
      ctx.fillStyle=`rgba(239,68,68,${0.8+ap*0.2})`; ctx.fill(); ctx.restore();
    }

    // Labels: only country hubs are always on — pillars/regulations label on hover or
    // focus. This keeps the field a clean constellation instead of a wall of text.
    const alwaysLabel=n.type==="country";
    if (alwaysLabel || isH || isS || (n.id===scanId && scanGlow>0.45)) {
      const label=n.shortLabel||n.label;
      const fs=n.type==="country"?11:n.type==="pillar"?10:9;
      const strong=n.type==="country"||n.type==="pillar";
      ctx.save();
      ctx.font=`${strong?"600 ":"400 "}${fs}px Inter, sans-serif`;
      ctx.textAlign="center"; ctx.textBaseline="top";
      ctx.shadowColor=L?L.labelShadow:"rgba(0,0,0,0.95)"; ctx.shadowBlur=8;
      ctx.fillStyle=
        n.type==="country" ? (L?L.country:"#FFFFFF")
        : n.type==="pillar" ? h2r(n.glowColor,1)
        : h2r(L?L.reg:"#E2E8F0", isS?1:0.92);
      ctx.fillText(label,pn.x,pn.y+pn.r+6);
      ctx.restore();
    }
  });
  ctx.globalAlpha=1;
  return Object.fromEntries(projected.entries());
}
