import React, { useState, useEffect, useRef } from "react";
import { motion, AnimatePresence } from "motion/react";
import ailaLogo from "../../assets/aila-logo.png";
import { Network, GitBranch, FlaskConical, Database, Globe, MessageSquare, Code2, Settings, ChevronRight, Sun, Moon } from "lucide-react";
import { NAVY } from "../constants";
import type { ViewId } from "../types";
import { useTheme, toggleTheme } from "../lib/theme";

export const NAV_ITEMS: Array<{id:ViewId;label:string;icon:React.ElementType;short:string}> = [
  {id:"sme",label:"Consultation",icon:MessageSquare,short:"Chat"},
  {id:"simulation",label:"Simulation",icon:FlaskConical,short:"Sim"},
  {id:"memory",label:"Document Archive",icon:Database,short:"Memory"},
  {id:"settings",label:"Settings",icon:Settings,short:"Settings"},
];

export function TopNav({ cur, onNav }: { cur: ViewId; onNav: (v: ViewId) => void }) {
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);
  const theme = useTheme();
  const isDash = cur === "dashboard" || cur === "graph";
  const toolActive = isDash || cur === "countries" || cur === "diff" || cur === "api";

  useEffect(() => {
    const close = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) setMenuOpen(false);
    };
    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
  }, []);

  const TOOLS: Array<{id:ViewId;label:string;desc:string;icon:React.ElementType}> = [
    {id:"dashboard",label:"Regulatory Graph",desc:"Live ASEAN regulatory network",icon:Network},
    {id:"countries",label:"Jurisdiction Overview",desc:"Country-level compliance data",icon:Globe},
    {id:"diff",label:"Country Comparison",desc:"Cross-border transfer analysis",icon:GitBranch},
    {id:"api",label:"API Reference",desc:"Endpoints and authentication",icon:Code2},
  ];

  const NAVY = "var(--c-60a5fa-text)";     // sharp accent (blue-400) on dark
  const FG = "var(--c-e2e8f0-text)", MUTE = "var(--c-64748b-text)", LINE = "var(--c-94a3b8-140-text)";
  return (
    <header className="fixed top-0 left-0 right-0 z-50 flex justify-center px-4" style={{paddingTop:"10px",pointerEvents:"none"}}>
      <div
        className="flex items-center w-full max-w-6xl px-3 md:px-5"
        style={{
          pointerEvents:"auto",
          height:"50px",
          borderRadius:"16px",
          background:"var(--c-10121b-550-bg)",
          backdropFilter:"blur(22px) saturate(170%)",
          WebkitBackdropFilter:"blur(22px) saturate(170%)",
          border:"1px solid var(--c-ffffff-100-border)",
          boxShadow:"0 10px 36px var(--c-000000-450-shadow), inset 0 1px 0 var(--c-ffffff-070-shadow)",
        }}
      >
        <button onClick={() => onNav("dashboard")} className="flex items-center gap-3 shrink-0 mr-2 md:mr-8">
          <img src={ailaLogo} alt="AILA" style={{height:"22px",width:"auto",objectFit:"contain",filter:"var(--logo-filter)"}}/>
          <span
            className="hidden md:block text-xs font-semibold tracking-widest uppercase pl-3 border-l"
            style={{color:MUTE,borderColor:LINE,fontFamily:"IBM Plex Sans, sans-serif",letterSpacing:"0.14em"}}
          >
            Regulatory Intelligence
          </span>
        </button>

        <div className="flex-1" />

        <nav className="flex items-center h-full">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isA = cur === item.id;
            return (
              <button
                key={item.id}
                onClick={() => onNav(item.id)}
                title={item.label}
                className="flex items-center gap-1.5 md:gap-2 px-2.5 md:px-3.5 py-1.5 mx-0.5 text-sm font-medium transition-colors rounded-lg"
                style={{color:isA?FG:MUTE,background:isA?"var(--c-60a5fa-140-bg)":"transparent",border:`1px solid ${isA?"var(--c-60a5fa-300-border)":"transparent"}`}}
              >
                <Icon size={13} />
                <span className="hidden md:inline">{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="mx-2 md:mx-4 shrink-0" style={{width:"1px",height:"20px",background:LINE}} />

        <div ref={menuRef} className="relative shrink-0 h-full flex items-center">
          <button
            onClick={() => setMenuOpen((o) => !o)}
            title="Graph & tools"
            className="flex items-center gap-1.5 md:gap-2 px-2.5 md:px-3.5 py-1.5 text-sm font-medium transition-colors rounded-lg"
            style={{color:toolActive?FG:MUTE,background:toolActive?"var(--c-60a5fa-140-bg)":"transparent",border:`1px solid ${toolActive?"var(--c-60a5fa-300-border)":"transparent"}`}}
          >
            <Network size={13} />
            <span className="hidden md:inline">Graph</span>
            <ChevronRight size={11}
              style={{transform:menuOpen?"rotate(90deg)":"rotate(0deg)",transition:"transform 0.15s"}}/>
          </button>

          <AnimatePresence>
            {menuOpen && (
              <motion.div
                initial={{opacity:0,y:-6}} animate={{opacity:1,y:0}} exit={{opacity:0,y:-6}}
                transition={{duration:0.12}}
                className="absolute right-0 top-full w-64 rounded-lg py-1 z-50 overflow-hidden"
                style={{marginTop:"6px",background:"var(--c-0f1115-960-bg)",backdropFilter:"blur(14px)",border:`1px solid ${LINE}`,boxShadow:"0 16px 40px var(--c-000000-550-shadow)"}}
              >
                {TOOLS.map((tool) => {
                  const Icon = tool.icon;
                  const isA = tool.id === "dashboard" ? isDash : cur === tool.id;
                  return (
                    <button
                      key={tool.id}
                      onClick={() => { onNav(tool.id); setMenuOpen(false); }}
                      className="w-full flex items-start gap-3 px-4 py-3 text-left transition-colors"
                      style={{borderLeft:`2px solid ${isA?NAVY:"transparent"}`,background:isA?"var(--c-60a5fa-080-bg)":"transparent"}}
                    >
                      <Icon size={14} style={{color:isA?NAVY:MUTE,marginTop:"2px",flexShrink:0}}/>
                      <div>
                        <div className="text-sm font-medium leading-tight" style={{color:isA?"var(--c-f1f5f9-text)":FG}}>
                          {tool.label}
                        </div>
                        <div className="text-xs mt-0.5" style={{color:MUTE}}>{tool.desc}</div>
                      </div>
                    </button>
                  );
                })}
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        <button
          onClick={toggleTheme}
          title={theme === "dark" ? "Switch to light mode" : "Switch to dark mode"}
          aria-label={theme === "dark" ? "Switch to light mode" : "Switch to dark mode"}
          className="ml-1 md:ml-2 shrink-0 flex items-center justify-center rounded-lg transition-colors hover-surface-2"
          style={{width:"32px",height:"32px",color:MUTE,border:`1px solid ${LINE}`}}
        >
          {theme === "dark" ? <Sun size={14}/> : <Moon size={14}/>}
        </button>
      </div>
    </header>
  );
}
