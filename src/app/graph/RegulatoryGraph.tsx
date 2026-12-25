import React, { useState, useEffect, useRef, useCallback } from "react";
import { COUNTRY_DATA } from "../constants";
import { applyForces, drawGraph, graphFromApi } from "./layout";
import type { ApiGraph, Clause, GEdge, GNode, ProjNode } from "../types";
import { API_BASE } from "../lib/api";

export type DemoStep = "crawler" | "ocr" | "translation" | "versioning";

export type SimulateAction = { tick: number; step: DemoStep };

export interface GRef {
  nodes:GNode[]; edges:GEdge[]; hovId:string|null; dragId:string|null;
  selId:string|null; time:number; w:number; h:number; init:boolean; raf:number; dimmed:boolean;
  scanId:string|null; scanStart:number;
  projected: Record<string, ProjNode>;
  rotateMode: boolean;
  moved: number;
  lastMx: number;
  lastMy: number;
  view: {
    yaw: number;
    pitch: number;
    zoom: number;
    targetYaw: number;
    targetPitch: number;
    targetZoom: number;
  };
}

export function RegulatoryGraph({
  onSelect,
  selId,
  dimmed,
  simulateAction,
}: {
  onSelect:(n:GNode|null)=>void;
  selId:string|null;
  dimmed:boolean;
  simulateAction: SimulateAction;
}) {
  const cvs = useRef<HTMLCanvasElement>(null);
  const [loadState,setLoadState]=useState<"loading"|"ready"|"empty"|"error">("loading");
  const [hover,setHover]=useState<{label:string;sub:string;x:number;y:number}|null>(null);
  const gr = useRef<GRef>({
    nodes:[], edges:[], hovId:null, dragId:null,
    selId:null, time:0, w:0, h:0, init:false, raf:0, dimmed:false,
    scanId:null, scanStart:0,
    projected:{}, rotateMode:false, moved:0, lastMx:0, lastMy:0,
    view:{ yaw:0.42, pitch:-0.18, zoom:1, targetYaw:0.42, targetPitch:-0.18, targetZoom:1 },
  });

  const findNodeAt = useCallback((mx: number, my: number) => {
    let found: GNode | null = null;
    let bestZ = -Infinity;
    for (const n of gr.current.nodes) {
      const p = gr.current.projected[n.id];
      if (!p) continue;
      const dx = mx - p.x, dy = my - p.y;
      if (dx*dx + dy*dy < (p.r+6)**2 && p.z > bestZ) {
        found = n;
        bestZ = p.z;
      }
    }
    return found;
  },[]);

  const focusNode = useCallback((n: GNode | null) => {
    if (!n) {
      gr.current.view.targetZoom = 1;
      return;
    }
    const yaw = Math.atan2(n.x, n.z);
    const z1 = Math.hypot(n.x, n.z);
    const pitch = Math.atan2(n.y, z1);
    gr.current.view.targetYaw = yaw;
    gr.current.view.targetPitch = pitch;
    gr.current.view.targetZoom = 1.95;
  },[]);

  useEffect(()=>{
    gr.current.selId=selId;
    const n = selId ? gr.current.nodes.find(x => x.id === selId) ?? null : null;
    focusNode(n);
  },[selId, focusNode]);
  useEffect(()=>{ gr.current.dimmed=dimmed; },[dimmed]);

  // Load the live graph (countries + scraped URL nodes) from the backend. The graph
  // shows ONLY active, reachable URLs — no seeded or mock data.
  const payloadRef = useRef<ApiGraph | null>(null);
  const tryBuild = useCallback(()=>{
    const p = payloadRef.current;
    if (!p || gr.current.init || gr.current.w<=0 || gr.current.h<=0) return;
    const { nodes, edges } = graphFromApi(p, gr.current.w, gr.current.h);
    gr.current.nodes = nodes; gr.current.edges = edges; gr.current.init = true;
  },[]);

  useEffect(()=>{
    const base = API_BASE;
    if (!base) { setLoadState("error"); return; }
    let cancelled = false;
    setLoadState("loading");
    fetch(`${base}/graph`)
      .then(r => r.json())
      .then((payload: ApiGraph) => {
        if (cancelled) return;
        payloadRef.current = payload;
        setLoadState(payload?.nodes?.length ? "ready" : "empty");
        tryBuild();
      })
      .catch(() => { if (!cancelled) setLoadState("error"); });
    return ()=>{ cancelled = true; };
  },[tryBuild]);

  useEffect(()=>{
    if (!simulateAction.tick || !gr.current.init || gr.current.nodes.length===0) return;

    const preferred =
      (simulateAction.step === "crawler" ? gr.current.nodes.find(n => n.id === "vn-csl") : null) ??
      (simulateAction.step === "translation" ? gr.current.nodes.find(n => n.id === "th-pdpa") : null) ??
      (simulateAction.step === "versioning" ? gr.current.nodes.find(n => n.id === "sg-pdpa") : null) ??
      gr.current.nodes.find(n => n.type === "regulation") ??
      gr.current.nodes[0];
    if (!preferred) return;

    const id = `sim-${simulateAction.step}-${simulateAction.tick}`;
    if (gr.current.nodes.some(n => n.id === id)) return;

    const stepMeta: Record<DemoStep, {label: string; short: string; color: string; desc: string}> = {
      crawler: {
        label: "Crawler Agent: New Publication",
        short: "Crawler",
        color: "#22D3EE",
        desc: "Step 2 — The Crawler Agent (1:05–1:30): Playwright + BeautifulSoup detected a newly published or amended legal document on a monitored government portal.",
      },
      ocr: {
        label: "OCR Agent: Scanned PDF Parsed",
        short: "OCR",
        color: "#60A5FA",
        desc: "Step 3 — OCR Processing (1:30–1:55): Tesseract + PaddleOCR converted an image-based legal scan into machine-readable text with structure metadata.",
      },
      translation: {
        label: "Translation Agent: Thai PDPA Normalized",
        short: "Translate",
        color: "#A78BFA",
        desc: "Step 4 — Multilingual Handling (1:55–2:20): Thai-language regulation normalized into English while preserving legal terminology using glossary constraints.",
      },
      versioning: {
        label: "Version Chain Updated",
        short: "Version",
        color: "#34D399",
        desc: "Step 5 — Versioning & Storage (2:20–2:30): full amendment lineage stored with timestamped snapshots for historical legal context.",
      },
    };
    const meta = stepMeta[simulateAction.step];

    const newNode: GNode = {
      id,
      type: "amendment",
      label: meta.label,
      shortLabel: meta.short,
      countryId: preferred.countryId,
      x: preferred.x + 70 + (Math.random() - 0.5) * 24,
      y: preferred.y - 42 + (Math.random() - 0.5) * 20,
      z: preferred.z + 64 + (Math.random() - 0.5) * 24,
      vx: 0,
      vy: 0,
      vz: 0,
      radius: 10,
      color: meta.color,
      glowColor: meta.color,
      pulsePhase: Math.random() * Math.PI * 2,
      alerting: true,
      details: {
        category: "Pipeline Simulation",
        enacted: "Live",
        status: "Proposed",
        clauses: 1,
        amendments: 0,
        coverage: preferred.countryId ? COUNTRY_DATA[preferred.countryId]?.name || "ASEAN" : "ASEAN",
        confidence: 0.96,
        description: meta.desc,
      },
    };

    gr.current.nodes.push(newNode);
    gr.current.edges.push({
      id: `sim-edge-${simulateAction.step}-${simulateAction.tick}`,
      sourceId: preferred.id,
      targetId: id,
      type: "simulation",
      particles: [{ progress: Math.random(), speed: 0.004, opacity: 1 }],
    });

    onSelect(newNode);
    focusNode(newNode);
  },[simulateAction, onSelect, focusNode]);

  useEffect(()=>{
    const c=cvs.current; if (!c) return;
    const setup=()=>{
      const w=c.offsetWidth, h=c.offsetHeight;
      c.width=w; c.height=h; gr.current.w=w; gr.current.h=h;
      tryBuild(); // build from live API payload once dimensions are known (no seed/mock)
    };
    setup();
    const ro=new ResizeObserver(setup); ro.observe(c.parentElement!);
    let tick=0;
    const loop=()=>{
      gr.current.time+=16; tick++;
      gr.current.edges.forEach(e=>e.particles.forEach(p=>{ p.progress+=p.speed; if(p.progress>1)p.progress=0; }));
      if (tick%2===0) applyForces(gr.current.nodes,gr.current.edges,gr.current.w,gr.current.h);
      gr.current.view.targetYaw += (gr.current.rotateMode || gr.current.hovId) ? 0 : 0.0012;
      gr.current.view.yaw += (gr.current.view.targetYaw - gr.current.view.yaw) * 0.14;
      gr.current.view.pitch += (gr.current.view.targetPitch - gr.current.view.pitch) * 0.14;
      gr.current.view.zoom += (gr.current.view.targetZoom - gr.current.view.zoom) * 0.1;

      // Ambient "scan" — periodically light up a node, like the loader.
      const scannable = gr.current.nodes.filter(n=>n.type==="regulation"||n.type==="pillar");
      if (scannable.length && gr.current.time - gr.current.scanStart > 1500) {
        gr.current.scanId = scannable[Math.floor(Math.random()*scannable.length)].id;
        gr.current.scanStart = gr.current.time;
      }
      const st = gr.current.time - gr.current.scanStart;
      const scanGlow = Math.sin(Math.min(1, st/1200) * Math.PI); // ease in/out over ~1.2s

      const ctx=c.getContext("2d");
      if (ctx&&gr.current.init) {
        gr.current.projected = drawGraph(
          ctx,
          gr.current.nodes,
          gr.current.edges,
          gr.current.w,
          gr.current.h,
          gr.current.hovId,
          gr.current.selId,
          gr.current.time,
          gr.current.dimmed,
          { yaw: gr.current.view.yaw, pitch: gr.current.view.pitch, zoom: gr.current.view.zoom },
          gr.current.scanId,
          scanGlow
        );
      }
      gr.current.raf=requestAnimationFrame(loop);
    };
    gr.current.raf=requestAnimationFrame(loop);
    return ()=>{ ro.disconnect(); cancelAnimationFrame(gr.current.raf); };
  },[]);

  const onMove=useCallback((e:React.MouseEvent<HTMLCanvasElement>)=>{
    const r=cvs.current!.getBoundingClientRect();
    const mx=e.clientX-r.left, my=e.clientY-r.top;
    if (gr.current.rotateMode) {
      const dx = mx - gr.current.lastMx;
      const dy = my - gr.current.lastMy;
      gr.current.lastMx = mx;
      gr.current.lastMy = my;
      gr.current.moved += Math.abs(dx) + Math.abs(dy);
      gr.current.view.targetYaw -= dx * 0.0052;
      gr.current.view.targetPitch -= dy * 0.0048;
      gr.current.view.targetPitch = Math.max(-1.1, Math.min(1.1, gr.current.view.targetPitch));
      return;
    }
    const hit = findNodeAt(mx, my);
    const hov = hit?.id ?? null;
    gr.current.hovId=hov; cvs.current!.style.cursor=hov?"pointer":"default";
    if (hit) {
      const sub = hit.type==="country" ? `Jurisdiction · ${hit.details?.coverage ?? ""}`.trim()
        : hit.type==="clause" ? `Clause · ${hit.details?.coverage ?? ""}`.trim()
        : hit.type==="regulation" ? `Regulation · ${hit.details?.coverage ?? ""}`.trim()
        : hit.type;
      setHover({ label: hit.label, sub, x: mx, y: my });
    } else if (hover) setHover(null);
  },[findNodeAt, hover]);

  const onDown=useCallback((e:React.MouseEvent<HTMLCanvasElement>)=>{
    const r=cvs.current!.getBoundingClientRect(), mx=e.clientX-r.left, my=e.clientY-r.top;
    const n = findNodeAt(mx, my);
    gr.current.dragId = n?.id ?? null;
    gr.current.rotateMode = !n;
    gr.current.moved = 0;
    gr.current.lastMx = mx;
    gr.current.lastMy = my;
  },[findNodeAt]);

  const onUp=useCallback(()=>{ gr.current.dragId=null; gr.current.rotateMode=false; },[]);

  const onClick=useCallback((e:React.MouseEvent<HTMLCanvasElement>)=>{
    if (gr.current.moved > 6) return;
    const r=cvs.current!.getBoundingClientRect(), mx=e.clientX-r.left, my=e.clientY-r.top;
    const found = findNodeAt(mx, my);
    onSelect(found);
    focusNode(found);
  },[findNodeAt, focusNode, onSelect]);

  const onWheel = useCallback((e: React.WheelEvent<HTMLCanvasElement>) => {
    e.preventDefault();
    const z = gr.current.view.targetZoom - e.deltaY * 0.0012;
    gr.current.view.targetZoom = Math.max(0.65, Math.min(2.6, z));
  },[]);

  return (
    <>
      <canvas ref={cvs} className="absolute inset-0 w-full h-full"
        onMouseMove={onMove} onMouseDown={onDown} onMouseUp={onUp}
        onClick={onClick} onWheel={onWheel}
        onMouseLeave={()=>{gr.current.hovId=null; gr.current.rotateMode=false; setHover(null);}} />

      {hover && (
        <div className="absolute z-30 pointer-events-none"
          style={{left:hover.x+14, top:hover.y+14, maxWidth:280}}>
          <div style={{background:"var(--c-080b14-960-bg)",border:"1px solid var(--c-818cf8-320-border)",borderRadius:"8px",padding:"7px 10px",boxShadow:"0 8px 28px var(--c-000000-550-shadow)"}}>
            <div style={{color:"var(--c-e6eaf2-text)",fontSize:"12px",fontWeight:600,fontFamily:"Inter, sans-serif",lineHeight:1.3}}>{hover.label}</div>
            <div style={{color:"var(--c-818cf8-text)",fontSize:"10px",marginTop:"2px",fontFamily:"IBM Plex Sans, sans-serif",textTransform:"uppercase",letterSpacing:"0.06em"}}>{hover.sub}</div>
          </div>
        </div>
      )}
      {loadState!=="ready" && (
        <div className="absolute inset-0 flex items-center justify-center pointer-events-none select-none">
          <div className="text-center">
            {loadState==="loading" && (
              <>
                <div className="mx-auto mb-4 w-8 h-8 rounded-full border-2 animate-spin"
                  style={{borderColor:"var(--c-0f172a-120-border)",borderTopColor:"var(--c-1e3a5f-border)"}}/>
                <p className="text-xs tracking-widest uppercase" style={{color:"var(--c-64748b-text)",fontFamily:"IBM Plex Sans, sans-serif"}}>
                  Fetching active regulatory sources…
                </p>
              </>
            )}
            {loadState==="empty" && (
              <p className="text-xs tracking-widest uppercase" style={{color:"var(--c-94a3b8-text)",fontFamily:"IBM Plex Sans, sans-serif"}}>
                No active sources reachable
              </p>
            )}
            {loadState==="error" && (
              <p className="text-xs tracking-widest uppercase" style={{color:"var(--c-94a3b8-text)",fontFamily:"IBM Plex Sans, sans-serif"}}>
                Backend unavailable — set VITE_AILA_API_BASE_URL
              </p>
            )}
          </div>
        </div>
      )}
    </>
  );
}
