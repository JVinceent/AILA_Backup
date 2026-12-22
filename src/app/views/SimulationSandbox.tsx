import { useState, useEffect } from "react";
import { FlaskConical, MessageSquare, Brain, Link } from "lucide-react";
import { Field } from "../components/Field";
import { NAVY, VERDICT_STYLE } from "../constants";
import { h2r } from "../lib/colors";
import { useIsMobile } from "../lib/useIsMobile";
import type { SimResult } from "../types";
import { CrawlerGraphLoader } from "./CrawlerGraphLoader";

export type SimOptions = { jurisdictions:string[]; dataCategories:string[]; storageRegions:string[]; controls:string[] };

export function SimulationSandbox({ seedText, onSeedConsumed, onAskAI }: { seedText?:string|null; onSeedConsumed?:()=>void; onAskAI?:(q:string)=>void }={}) {
  const base=(import.meta as any).env?.VITE_AILA_API_BASE_URL?.trim();
  const isMobile=useIsMobile();
  const [opt,setOpt]=useState<SimOptions|null>(null);
  const [nl,setNl]=useState("");
  const [businessType,setBusinessType]=useState("Health-tech SaaS");
  const [cats,setCats]=useState<Set<string>>(new Set(["Personal","Health / Sensitive"]));
  const [region,setRegion]=useState("AWS Singapore");
  const [targets,setTargets]=useState<Set<string>>(new Set(["Philippines","Singapore","Malaysia"]));
  const [crossBorder,setCrossBorder]=useState(true);
  const [controls,setControls]=useState<Record<string,boolean>>({consent:true,dpa:false,encryption:true,localCopy:false});
  const [result,setResult]=useState<SimResult|null>(null);
  const [loading,setLoading]=useState(false);
  const [err,setErr]=useState("");

  useEffect(()=>{ if(!base) return; fetch(`${base}/simulate/options`).then(r=>r.json()).then(setOpt).catch(()=>{}); },[base]);

  const toggleSet=(s:Set<string>,v:string,set:(x:Set<string>)=>void)=>{ const n=new Set(s); n.has(v)?n.delete(v):n.add(v); set(n); };

  // Parse a plain-English scenario → fill the form → run. Also used when opened from chat.
  const runFromText=async(text:string)=>{
    const t=text.trim(); if(!t){ setErr("Describe your scenario first."); return; }
    if(!base){ setErr("Backend not configured (VITE_AILA_API_BASE_URL)."); return; }
    setLoading(true); setErr("");
    try{
      const r=await fetch(`${base}/simulate/parse`,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({text:t})});
      if(!r.ok){ const e=await r.json().catch(()=>({})); throw new Error(e.error||`HTTP ${r.status}`); }
      const d:SimResult=await r.json();
      setResult(d);
      const s=d.scenario||{};
      if(s.businessType) setBusinessType(s.businessType);
      if(s.dataCategories) setCats(new Set(s.dataCategories));
      if(s.storageRegion) setRegion(s.storageRegion);
      if(s.targetJurisdictions) setTargets(new Set(s.targetJurisdictions));
      if(typeof s.crossBorderTransfer==="boolean") setCrossBorder(s.crossBorderTransfer);
      if(s.controls) setControls(c=>({...c,...s.controls}));
    }catch(e){ setErr(e instanceof Error?e.message:String(e)); }
    finally{ setLoading(false); }
  };

  // Auto-run when the twin is opened from the chat with a scenario question.
  useEffect(()=>{ if(seedText){ setNl(seedText); runFromText(seedText); onSeedConsumed?.(); } /* eslint-disable-next-line */ },[seedText]);

  const askAI=()=>{
    if(!result||!onAskAI) return;
    const notPermitted=result.jurisdictions.filter(j=>j.verdict!=="permitted").map(j=>`${j.jurisdiction} (${j.verdict})`).join(", ");
    const q=`My compliance simulation — ${businessType||"my business"} storing ${[...cats].join(", ")||"data"} in ${region}, serving ${[...targets].join(", ")} — returned ${result.overall.verdict} (score ${result.overall.score})${notPermitted?`, with issues in ${notPermitted}`:""}. What concrete steps would make this compliant?`;
    onAskAI(q);
  };

  const run=async()=>{
    if(!base){ setErr("Backend not configured (VITE_AILA_API_BASE_URL)."); return; }
    if(targets.size===0){ setErr("Pick at least one jurisdiction."); return; }
    setLoading(true); setErr("");
    try{
      const r=await fetch(`${base}/simulate`,{method:"POST",headers:{"Content-Type":"application/json"},
        body:JSON.stringify({businessType,dataCategories:[...cats],storageRegion:region,targetJurisdictions:[...targets],crossBorderTransfer:crossBorder,controls,explain:true})});
      if(!r.ok){ const e=await r.json().catch(()=>({})); throw new Error(e.error||`HTTP ${r.status}`); }
      setResult(await r.json());
    }catch(e){ setErr(e instanceof Error?e.message:String(e)); }
    finally{ setLoading(false); }
  };

  const chip=(active:boolean)=>({fontSize:"12px",padding:"6px 12px",borderRadius:"20px",cursor:"pointer",userSelect:"none" as const,
    border:`1px solid ${active?NAVY:"rgba(255,255,255,0.12)"}`,background:active?h2r(NAVY,0.18):"rgba(255,255,255,0.03)",color:active?"#93C5FD":"#9AA3B4",fontWeight:active?600:500});

  return (
    <div className="max-w-6xl mx-auto px-6 py-8">
      <div className="mb-1 flex items-center gap-3">
        <FlaskConical size={18} style={{color:NAVY}}/>
        <h1 className="text-xl font-semibold" style={{color:"#EEF1F7"}}>Compliance Digital Twin</h1>
      </div>
      <p className="text-sm mb-4" style={{color:"#9AA3B4"}}>Model a data-handling scenario and run what-ifs across ASEAN jurisdictions.</p>

      {/* natural-language scenario — Gemini parses it into the form below, then runs it */}
      <div className="rounded-xl p-4 mb-6" style={{background:h2r(NAVY,0.04),border:`1px solid ${h2r(NAVY,0.15)}`}}>
        <div className="flex items-center gap-2 mb-2">
          <Brain size={14} style={{color:NAVY}}/>
          <span className="text-xs font-semibold uppercase tracking-wider" style={{color:NAVY}}>Describe your scenario</span>
        </div>
        <div className="flex gap-2">
          <input value={nl} onChange={e=>setNl(e.target.value)} onKeyDown={e=>e.key==="Enter"&&runFromText(nl)}
            placeholder="e.g. A fintech storing Malaysian customer KYC data on AWS US, with consent but no local copy"
            className="flex-1 rounded-lg px-3 py-2 text-sm outline-none" style={{border:`1px solid ${h2r(NAVY,0.2)}`,color:"#EEF1F7",background:"#0B0F17"}}/>
          <button onClick={()=>runFromText(nl)} disabled={loading}
            className="flex items-center gap-1.5 rounded-lg px-4 py-2 text-sm font-semibold shrink-0"
            style={{background:loading?"#94A3B8":NAVY,color:"#fff",border:"none",cursor:loading?"default":"pointer"}}>
            <FlaskConical size={14}/>Build &amp; run
          </button>
        </div>
      </div>

      <div className="grid gap-6" style={{gridTemplateColumns:isMobile?"1fr":"340px 1fr"}}>
        {/* ===== scenario form ===== */}
        <div className="rounded-xl p-5 self-start" style={{background:"#0B0F17",border:"1px solid rgba(255,255,255,0.1)"}}>
          <Field label="Business type">
            <input value={businessType} onChange={e=>setBusinessType(e.target.value)}
              className="w-full rounded-lg px-3 py-2 text-sm outline-none" style={{border:"1px solid rgba(255,255,255,0.1)",color:"#EEF1F7"}}/>
          </Field>

          <Field label="Data categories">
            <div className="flex flex-wrap gap-1.5">
              {(opt?.dataCategories??["Personal","Health / Sensitive","Financial","Biometric"]).map(c=>(
                <span key={c} style={chip(cats.has(c))} onClick={()=>toggleSet(cats,c,setCats)}>{c}</span>
              ))}
            </div>
          </Field>

          <Field label="Storage region">
            <select value={region} onChange={e=>setRegion(e.target.value)}
              className="w-full rounded-lg px-3 py-2 text-sm outline-none" style={{border:"1px solid rgba(255,255,255,0.1)",color:"#EEF1F7",background:"#0B0F17"}}>
              {(opt?.storageRegions??["In-country","AWS Singapore"]).map(r=> <option key={r} value={r}>{r}</option>)}
            </select>
          </Field>

          <Field label="Target jurisdictions">
            <div className="flex flex-wrap gap-1.5">
              {(opt?.jurisdictions??["Philippines","Singapore","Malaysia"]).map(j=>(
                <span key={j} style={chip(targets.has(j))} onClick={()=>toggleSet(targets,j,setTargets)}>{j}</span>
              ))}
            </div>
          </Field>

          <Field label="Controls in place">
            <div className="flex flex-col gap-2">
              {[["crossBorder","Cross-border transfer"],["consent","User consent obtained"],["dpa","Data Processing Agreement"],["encryption","Encryption at rest & transit"],["localCopy","In-country data copy"]].map(([k,lbl])=>{
                const on = k==="crossBorder"?crossBorder:controls[k];
                const set = ()=> k==="crossBorder"?setCrossBorder(!crossBorder):setControls(c=>({...c,[k]:!c[k]}));
                return (
                  <button key={k} onClick={set} className="flex items-center justify-between text-sm" style={{color:"#C4CCD9"}}>
                    <span>{lbl}</span>
                    <span className="relative inline-block" style={{width:"34px",height:"18px",borderRadius:"20px",background:on?NAVY:"rgba(255,255,255,0.16)",transition:"background .15s"}}>
                      <span className="absolute rounded-full" style={{top:"2px",width:"14px",height:"14px",background:"#0B0F17",left:on?"18px":"2px",transition:"left .15s"}}/>
                    </span>
                  </button>
                );
              })}
            </div>
          </Field>

          <button onClick={run} disabled={loading}
            className="w-full flex items-center justify-center gap-2 rounded-lg py-2.5 text-sm font-semibold mt-2"
            style={{background:loading?"#94A3B8":NAVY,color:"#fff",border:"none",cursor:loading?"default":"pointer"}}>
            <FlaskConical size={15}/>{loading?"Running simulation…":"Run Simulation"}
          </button>
          {err&&<p className="text-xs mt-2" style={{color:"#F87171"}}>{err}</p>}
        </div>

        {/* ===== results ===== */}
        <div>
          {loading&&(
            <div className="rounded-xl p-8 flex flex-col items-center justify-center" style={{background:"#0B0F17",border:"1px solid rgba(255,255,255,0.1)",minHeight:"260px"}}>
              <CrawlerGraphLoader/>
            </div>
          )}

          {!result&&!loading&&(
            <div className="rounded-xl p-10 text-center" style={{background:"#0B0F17",border:"1px dashed rgba(255,255,255,0.1)"}}>
              <FlaskConical size={26} style={{color:"#CBD5E1",margin:"0 auto 10px"}}/>
              <p className="text-sm" style={{color:"#94A3B8"}}>Configure a scenario and run the simulation to see the compliance verdict per jurisdiction.</p>
            </div>
          )}

          {result&&!loading&&(
            <div className="space-y-4">
              {/* overall */}
              <div className="rounded-xl p-5" style={{background:"#0B0F17",border:"1px solid rgba(255,255,255,0.1)"}}>
                <div className="flex items-center gap-3 mb-2">
                  <span className="text-xs font-bold uppercase tracking-widest px-2.5 py-1 rounded-full"
                    style={{color:VERDICT_STYLE[result.overall.verdict].color,background:VERDICT_STYLE[result.overall.verdict].bg}}>
                    {VERDICT_STYLE[result.overall.verdict].label}
                  </span>
                  <span className="text-sm" style={{color:"#9AA3B4"}}>Overall readiness</span>
                  <div className="ml-auto text-2xl font-bold" style={{color:NAVY,fontFamily:"JetBrains Mono, monospace"}}>{result.overall.score}</div>
                </div>
                <p className="text-sm leading-relaxed" style={{color:"#C4CCD9"}}>{result.overall.summary}</p>
                {result.narrative&&(
                  <div className="mt-3 pt-3 flex gap-2.5" style={{borderTop:"1px solid #F1F5F9"}}>
                    <Brain size={15} style={{color:NAVY,flexShrink:0,marginTop:"2px"}}/>
                    <p className="text-sm leading-relaxed italic" style={{color:"#AEB6C6"}}>{result.narrative}</p>
                  </div>
                )}
                {onAskAI&&(
                  <button onClick={askAI} className="mt-3 flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-semibold"
                    style={{background:h2r(NAVY,0.07),color:NAVY,border:`1px solid ${h2r(NAVY,0.2)}`,cursor:"pointer"}}>
                    <MessageSquare size={14}/> Ask AILA how to fix this
                  </button>
                )}
              </div>

              {/* per jurisdiction */}
              {result.jurisdictions.map(j=>(
                <div key={j.jurisdiction} className="rounded-xl p-5" style={{background:"#0B0F17",border:"1px solid rgba(255,255,255,0.1)"}}>
                  <div className="flex items-center gap-3 mb-3">
                    <span className="text-2xl">{j.flag}</span>
                    <h3 className="font-semibold" style={{color:"#EEF1F7"}}>{j.jurisdiction}</h3>
                    <span className="text-xs font-bold uppercase tracking-wider px-2 py-0.5 rounded-full"
                      style={{color:VERDICT_STYLE[j.verdict].color,background:VERDICT_STYLE[j.verdict].bg}}>{VERDICT_STYLE[j.verdict].label}</span>
                    <div className="ml-auto text-right">
                      <div className="text-lg font-bold" style={{color:NAVY,fontFamily:"JetBrains Mono, monospace"}}>{j.score}</div>
                      <div className="text-xs" style={{color:"#94A3B8"}}>{j.friction} friction</div>
                    </div>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <p className="text-xs font-semibold uppercase tracking-widest mb-1.5" style={{color:"#94A3B8"}}>Obligations</p>
                      {j.obligations.length?(
                        <ul className="space-y-1.5">{j.obligations.map((o,i)=>{
                          const critical=/residency|in-country|domestically|prohibited|infrastructure|approved mechanism|local copy/i.test(o);
                          return critical?(
                            <li key={i} className="text-xs leading-relaxed flex items-start gap-1.5 px-2 py-1 rounded"
                              style={{color:"#FCD34D",background:"rgba(245,158,11,0.12)",border:"1px solid rgba(245,158,11,0.25)"}}>
                              <span style={{fontSize:"9px",fontWeight:700,letterSpacing:"0.05em",background:"#B45309",color:"#fff",padding:"1px 5px",borderRadius:"4px",marginTop:"1px",flexShrink:0}}>KEY</span>
                              <span>{o}</span>
                            </li>
                          ):(
                            <li key={i} className="text-xs leading-relaxed" style={{color:"#C4CCD9"}}>• {o}</li>
                          );
                        })}</ul>
                      ):<p className="text-xs" style={{color:"#94A3B8"}}>Standard safeguards only</p>}
                    </div>
                    <div>
                      <p className="text-xs font-semibold uppercase tracking-widest mb-1.5" style={{color:"#94A3B8"}}>Risks to address</p>
                      {j.risks.length?(
                        <div className="rounded-lg p-2.5" style={{background:"rgba(185,28,28,0.05)",border:"1px solid rgba(185,28,28,0.18)"}}>
                          <ul className="space-y-1.5">{j.risks.map((o,i)=>(
                            <li key={i} className="text-xs leading-relaxed flex items-start gap-1.5" style={{color:"#F87171"}}>
                              <span style={{marginTop:"1px",flexShrink:0}}>⚠</span><span>{o}</span>
                            </li>
                          ))}</ul>
                        </div>
                      ):<p className="text-xs" style={{color:"#94A3B8"}}>None flagged</p>}
                    </div>
                  </div>
                  {j.instruments.length>0&&(
                    <div className="mt-3 pt-3 flex flex-wrap gap-1.5" style={{borderTop:"1px solid #F1F5F9"}}>
                      {j.instruments.map((ins,i)=>(
                        <a key={i} href={ins.url} target="_blank" rel="noreferrer"
                          className="inline-flex items-center gap-1 text-xs px-2 py-1 rounded-md" style={{background:"rgba(15,23,42,0.04)",color:"#AEB6C6",textDecoration:"none"}}>
                          <Link size={10}/>{ins.instrument.length>34?ins.instrument.slice(0,33)+"…":ins.instrument}
                        </a>
                      ))}
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
