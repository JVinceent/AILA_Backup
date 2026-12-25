import { useState, useEffect, useRef } from "react";

export const CRAWL_CAPTIONS = [
  "Rotating regulatory graph…",
  "Scanning jurisdictions…",
  "Matching instruments…",
  "Locating relevant node…",
];

/** A small rotating graph-DB that sweeps and lights up nodes — the chatbot's "thinking" state. */

export function CrawlerGraphLoader() {
  const ref = useRef<HTMLCanvasElement>(null);
  const [phase, setPhase] = useState(0);

  useEffect(() => {
    const ci = setInterval(() => setPhase(p => (p + 1) % CRAWL_CAPTIONS.length), 850);
    const c = ref.current; if (!c) return;
    const ctx = c.getContext("2d"); if (!ctx) return;
    const DPR = Math.min(2, window.devicePixelRatio || 1);
    const W = 300, H = 138;
    c.width = W * DPR; c.height = H * DPR; c.style.width = W + "px"; c.style.height = H + "px";
    ctx.scale(DPR, DPR);

    const N = 18;
    const nodes = Array.from({ length: N }, () => {
      const th = Math.random() * Math.PI * 2, ph = Math.acos(2 * Math.random() - 1), R = 42 + Math.random() * 10;
      return { x: R * Math.sin(ph) * Math.cos(th), y: R * Math.cos(ph) * 0.66, z: R * Math.sin(ph) * Math.sin(th) };
    });
    const edges: [number, number][] = [];
    for (let i = 0; i < N; i++) {
      let b = -1, bd = 1e9;
      for (let j = 0; j < N; j++) {
        if (j === i) continue;
        const dd = (nodes[i].x-nodes[j].x)**2 + (nodes[i].y-nodes[j].y)**2 + (nodes[i].z-nodes[j].z)**2;
        if (dd < bd) { bd = dd; b = j; }
      }
      if (b >= 0) edges.push([i, b]);
    }

    let raf = 0, t = 0, target = Math.floor(Math.random() * N), lastSwitch = 0;
    const cx = W / 2, cy = H / 2;
    const loop = () => {
      t += 16;
      const yaw = t * 0.001;
      if (t - lastSwitch > 1250) { target = Math.floor(Math.random() * N); lastSwitch = t; }
      ctx.clearRect(0, 0, W, H);

      const proj = nodes.map(n => {
        const x = n.x * Math.cos(yaw) - n.z * Math.sin(yaw);
        const z = n.x * Math.sin(yaw) + n.z * Math.cos(yaw);
        const s = 170 / (170 + z);
        return { x: cx + x * s, y: cy + n.y * s, z, s };
      });

      ctx.lineWidth = 1;
      for (const [a, b] of edges) {
        const pa = proj[a], pb = proj[b];
        const al = Math.max(0.06, 0.12 + (Math.min(pa.s, pb.s) - 0.7) * 0.45);
        ctx.strokeStyle = `rgba(148,163,184,${al})`;
        ctx.beginPath(); ctx.moveTo(pa.x, pa.y); ctx.lineTo(pb.x, pb.y); ctx.stroke();
      }

      const order = [...proj.keys()].sort((i, j) => proj[i].z - proj[j].z);
      const tp = Math.min(1, (t - lastSwitch) / 700);
      const glow = Math.sin(tp * Math.PI); // ease the highlight in and out
      for (const i of order) {
        const p = proj[i], base = 2.2 * p.s;
        if (i === target) {
          ctx.save();
          ctx.shadowColor = "#2563EB"; ctx.shadowBlur = 18 * glow;
          ctx.beginPath(); ctx.arc(p.x, p.y, base + 5 + glow * 11, 0, Math.PI * 2);
          ctx.strokeStyle = `rgba(30,58,95,${0.55 * glow})`; ctx.lineWidth = 1.5; ctx.stroke();
          ctx.beginPath(); ctx.arc(p.x, p.y, base + 1.6, 0, Math.PI * 2);
          ctx.fillStyle = "#2563EB"; ctx.fill();
          ctx.restore();
        } else {
          ctx.beginPath(); ctx.arc(p.x, p.y, Math.max(1.4, base), 0, Math.PI * 2);
          ctx.fillStyle = `rgba(100,116,139,${Math.max(0.25, 0.4 + (p.s - 0.7) * 0.8)})`;
          ctx.fill();
        }
      }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => { cancelAnimationFrame(raf); clearInterval(ci); };
  }, []);

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
      <canvas ref={ref} style={{ display: "block" }} />
      <div style={{ display: "flex", alignItems: "center", gap: "7px" }}>
        <span style={{ width: "5px", height: "5px", borderRadius: "50%", background: "var(--c-2563eb-bg)", boxShadow: "0 0 6px var(--c-2563eb-shadow)", animation: "pulse 1.1s ease-in-out infinite" }} />
        <span style={{ fontSize: "12px", color: "var(--c-9aa3b4-text)", fontFamily: "IBM Plex Sans, sans-serif" }}>{CRAWL_CAPTIONS[phase]}</span>
      </div>
    </div>
  );
}
