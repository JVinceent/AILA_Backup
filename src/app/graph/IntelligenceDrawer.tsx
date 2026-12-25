import { useState } from "react";
import { motion } from "motion/react";
import { GitBranch, X, Brain, Radio, Link, FileText, Download } from "lucide-react";
import { COUNTRY_DATA, NAVY } from "../constants";
import { h2r, withAlpha } from "../lib/colors";
import type { Clause, GNode } from "../types";
import { API_BASE } from "../lib/api";

export type AIClass = { rdtii?:Array<{code:string;name:string}>; pillars:string[]; policyFocus:string[]; coverage:string; rationale:string; model:string };

export function IntelligenceDrawer({node,onClose,side="right"}:{node:GNode;onClose:()=>void;side?:"right"|"left"}) {
  const details=node.details;
  const isC=node.type==="country";
  const cd=node.countryId?COUNTRY_DATA[node.countryId]:null;
  const ci=isC?COUNTRY_DATA[node.id]:null;
  const NAVY=node.glowColor;  // dark-modal accent (was brand navy on the light panel)
  const [aiState,setAiState]=useState<"idle"|"loading"|"done"|"error">("idle");
  const [ai,setAi]=useState<AIClass|null>(null);
  const [aiErr,setAiErr]=useState("");
  const [clState,setClState]=useState<"idle"|"loading"|"done"|"error">("idle");
  const [clauses,setClauses]=useState<Clause[]>([]);
  const [clErr,setClErr]=useState("");
  const [dfState,setDfState]=useState<"idle"|"loading"|"done"|"error">("idle");
  const [diff,setDiff]=useState<any>(null);
  const [dfErr,setDfErr]=useState("");
  const [engState,setEngState]=useState<"idle"|"loading"|"done"|"error">("idle");
  const [eng,setEng]=useState<any>(null);
  const [engErr,setEngErr]=useState("");

  const reclassify=async()=>{
    const base=API_BASE;
    if(!base){ setAiState("error"); setAiErr("Backend not configured"); return; }
    setAiState("loading"); setAiErr("");
    try{
      const r=await fetch(`${base}/classify`,{method:"POST",headers:{"Content-Type":"application/json"},
        body:JSON.stringify({instrument:node.label,jurisdiction:details?.coverage,url:node.url})});
      if(!r.ok){ const e=await r.json().catch(()=>({})); throw new Error(e.error||`HTTP ${r.status}`); }
      setAi(await r.json()); setAiState("done");
    }catch(err){ setAiErr(err instanceof Error?err.message:String(err)); setAiState("error"); }
  };

  const extractClauses=async()=>{
    const base=API_BASE;
    if(!base||!node.url){ setClState("error"); setClErr("Backend not configured"); return; }
    setClState("loading"); setClErr("");
    try{
      const r=await fetch(`${base}/extract`,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({url:node.url})});
      if(!r.ok){ const e=await r.json().catch(()=>({})); throw new Error(e.error||`HTTP ${r.status}`); }
      const d=await r.json(); setClauses(d.clauses||[]); setClState("done");
    }catch(err){ setClErr(err instanceof Error?err.message:String(err)); setClState("error"); }
  };

  const checkDiff=async()=>{
    const base=API_BASE;
    if(!base||!node.url){ setDfState("error"); setDfErr("Backend not configured"); return; }
    setDfState("loading"); setDfErr("");
    try{
      const r=await fetch(`${base}/diff`,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({url:node.url})});
      if(!r.ok){ const e=await r.json().catch(()=>({})); throw new Error(e.error||`HTTP ${r.status}`); }
      setDiff(await r.json()); setDfState("done");
    }catch(err){ setDfErr(err instanceof Error?err.message:String(err)); setDfState("error"); }
  };

  const runEngine=async()=>{
    const base=API_BASE;
    if(!base||!node.url){ setEngState("error"); setEngErr("Backend not configured"); return; }
    setEngState("loading"); setEngErr("");
    try{
      const r=await fetch(`${base}/engine/analyze`,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({url:node.url})});
      if(!r.ok){ const e=await r.json().catch(()=>({})); throw new Error(e.error||`HTTP ${r.status}`); }
      const out=await r.json(); setEng(out); setEngState("done");
    }catch(err){ setEngErr(err instanceof Error?err.message:String(err)); setEngState("error"); }
  };
  const downloadEngine=()=>{
    if(!eng) return;
    const blob=new Blob([JSON.stringify(eng,null,2)],{type:"application/json"});
    const a=document.createElement("a"); a.href=URL.createObjectURL(blob);
    a.download=`aila-output-${eng.document.id}.json`; a.click(); URL.revokeObjectURL(a.href);
  };

  if (!details) return null;
  const conf=details.confidence;
  const confC=conf>0.9?"var(--c-10b981-text)":conf>0.75?"var(--c-f59e0b-text)":"var(--c-ef4444-text)";

  // Dark modal theme tokens — matched to the graph field (pure black + indigo accent)
  const ACC=node.glowColor;
  const SURF="var(--c-101725-bg)", SURFA="var(--c-818cf8-060-text)";
  const BORD="var(--c-818cf8-160-text)", BORD2="var(--c-ffffff-080-text)";
  const TXT="var(--c-f1f4fa-text)", TXT2="var(--c-a6aec0-text)", TXT3="var(--c-cbd2de-text)";

  return (
    <motion.div initial={{opacity:0}} animate={{opacity:1}} exit={{opacity:0}} transition={{duration:0.18}}
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-center justify-center p-6"
      style={{background:"var(--c-02040a-720-bg)",backdropFilter:"blur(6px)"}}>
    <motion.div initial={{scale:0.94,opacity:0,y:10}} animate={{scale:1,opacity:1,y:0}} exit={{scale:0.96,opacity:0,y:8}}
      transition={{type:"spring",damping:26,stiffness:300}}
      onClick={e=>e.stopPropagation()}
      className="relative w-full max-w-md max-h-[86vh] overflow-y-auto flex flex-col"
      style={{background:"var(--c-080b14-bg)",border:`1px solid ${BORD}`,borderRadius:"14px",boxShadow:`0 24px 80px var(--c-000000-600-shadow), 0 0 0 1px var(--c-000000-400-shadow), 0 0 40px ${h2r(ACC,0.12)}`}}>

      <div className="sticky top-0 z-10 flex items-start justify-between p-4"
        style={{borderBottom:`1px solid ${BORD2}`,background:"var(--c-080b14-920-bg)",backdropFilter:"blur(12px)"}}>
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 mb-1.5">
            {node.flag&&<span className="text-xl">{node.flag}</span>}
            <span className="text-xs font-semibold uppercase tracking-widest px-2 py-0.5 rounded"
              style={{background:h2r(ACC,0.16),color:ACC,fontFamily:"IBM Plex Sans, sans-serif"}}>{node.type}</span>
            {node.alerting&&<span className="text-xs px-1.5 py-0.5 rounded animate-pulse" style={{background:"var(--c-ef4444-180-bg)",color:"var(--c-f87171-text)"}}>ALERT</span>}
          </div>
          <h3 className="font-semibold text-sm leading-snug" style={{color:TXT,fontFamily:"Inter, sans-serif"}}>{node.label}</h3>
          {cd&&!isC&&<p className="text-xs mt-0.5" style={{color:TXT2}}>{cd.flag} {cd.name}</p>}
        </div>
        <button onClick={onClose} className="p-1.5 rounded-md ml-2 transition-colors"
          style={{color:TXT2}} onMouseEnter={e=>(e.currentTarget.style.color=TXT)} onMouseLeave={e=>(e.currentTarget.style.color=TXT2)}>
          <X size={15}/>
        </button>
      </div>

      <div className="p-4 space-y-4 flex-1">
        <p className="text-xs leading-relaxed whitespace-pre-line" style={{color:TXT3}}>{details.description}</p>

        {node.url&&(
          <a href={node.url} target="_blank" rel="noreferrer"
            className="flex items-center gap-2 px-3 py-2 rounded-lg text-xs font-medium transition-all"
            style={{background:h2r(ACC,0.12),border:`1px solid ${h2r(ACC,0.34)}`,color:ACC,textDecoration:"none"}}
            onMouseEnter={e=>(e.currentTarget.style.background=h2r(ACC,0.2))}
            onMouseLeave={e=>(e.currentTarget.style.background=h2r(ACC,0.12))}>
            <Link size={13}/>
            <span className="truncate flex-1">{(()=>{try{return new URL(node.url).hostname;}catch{return "Open source";}})()}</span>
            <span style={{opacity:0.7}}>↗</span>
          </a>
        )}

        {node.type==="regulation"&&(
          <div className="rounded-lg overflow-hidden" style={{border:`1px solid ${BORD2}`}}>
            <button onClick={reclassify} disabled={aiState==="loading"}
              className="w-full flex items-center gap-2 px-3 py-2.5 text-xs font-semibold transition-colors"
              style={{background:aiState==="loading"?SURF:NAVY,color:aiState==="loading"?TXT2:"var(--c-0a0e18-text)",cursor:aiState==="loading"?"default":"pointer"}}>
              <Brain size={13}/>
              {aiState==="loading"?"Classifying with Gemini…":aiState==="done"?"Re-classify with AI":"Classify with AI"}
            </button>
            {aiState==="error"&&(
              <div className="px-3 py-2 text-xs" style={{color:"var(--c-f87171-text)",background:"var(--c-ef4444-100-bg)"}}>{aiErr}</div>
            )}
            {aiState==="done"&&ai&&(
              <div className="px-3 py-3 space-y-2.5" style={{background:SURF}}>
                <div>
                  <div className="text-xs font-semibold uppercase tracking-widest mb-1" style={{color:TXT2,fontFamily:"IBM Plex Sans, sans-serif"}}>RDTII Categories</div>
                  <div className="flex flex-wrap gap-1.5">
                    {ai.rdtii&&ai.rdtii.length?ai.rdtii.map(c=>(
                      <span key={c.code} className="text-xs px-2 py-0.5 rounded-full inline-flex items-center gap-1" style={{background:h2r(NAVY,0.14),color:NAVY,border:`1px solid ${h2r(NAVY,0.3)}`}}>
                        <span style={{fontFamily:"JetBrains Mono, monospace",fontSize:"9px",opacity:0.7}}>{c.code}</span>{c.name}
                      </span>
                    )):<span className="text-xs" style={{color:TXT2}}>—</span>}
                  </div>
                </div>
                <div>
                  <div className="text-xs font-semibold uppercase tracking-widest mb-1" style={{color:TXT2,fontFamily:"IBM Plex Sans, sans-serif"}}>Pillars</div>
                  <div className="flex flex-wrap gap-1.5">
                    {ai.pillars.length?ai.pillars.map(p=>(
                      <span key={p} className="text-xs px-2 py-0.5 rounded-full" style={{background:h2r(NAVY,0.1),color:NAVY,border:`1px solid ${h2r(NAVY,0.24)}`}}>{p}</span>
                    )):<span className="text-xs" style={{color:TXT2}}>—</span>}
                  </div>
                </div>
                <div>
                  <div className="text-xs font-semibold uppercase tracking-widest mb-1" style={{color:TXT2,fontFamily:"IBM Plex Sans, sans-serif"}}>Policy focus</div>
                  <div className="flex flex-wrap gap-1.5">
                    {ai.policyFocus.length?ai.policyFocus.map(p=>(
                      <span key={p} className="text-xs px-2 py-0.5 rounded-full" style={{background:SURFA,color:TXT3,border:`1px solid ${BORD2}`}}>{p}</span>
                    )):<span className="text-xs" style={{color:TXT2}}>—</span>}
                  </div>
                </div>
                <div className="flex items-center gap-2 text-xs" style={{color:TXT2}}>
                  <span className="font-medium" style={{color:TXT3}}>Coverage:</span> {ai.coverage}
                </div>
                {ai.rationale&&<p className="text-xs italic leading-relaxed" style={{color:TXT2}}>{ai.rationale}</p>}
                <p className="text-xs" style={{color:"var(--c-7a8398-text)"}}>via {ai.model}</p>
              </div>
            )}
          </div>
        )}

        {node.type==="regulation"&&node.url&&(
          <div className="rounded-lg overflow-hidden" style={{border:`1px solid ${BORD2}`}}>
            <button onClick={extractClauses} disabled={clState==="loading"}
              className="w-full flex items-center gap-2 px-3 py-2.5 text-xs font-semibold transition-colors"
              style={{background:clState==="loading"?SURF:SURFA,color:clState==="loading"?TXT2:NAVY,cursor:clState==="loading"?"default":"pointer"}}>
              <FileText size={13}/>
              {clState==="loading"?"Extracting clauses…":clState==="done"?"Re-extract clauses":"Extract clauses"}
            </button>
            {clState==="error"&&(
              <div className="px-3 py-2 text-xs" style={{color:"var(--c-f87171-text)",background:"var(--c-ef4444-100-bg)"}}>{clErr}</div>
            )}
            {clState==="done"&&(
              <div className="px-3 py-3" style={{background:SURF}}>
                {clauses.length===0?(
                  <p className="text-xs" style={{color:TXT2}}>No extractable clauses (page may be JS-rendered or scanned).</p>
                ):(
                  <div className="space-y-2.5">
                    <div className="text-xs font-semibold uppercase tracking-widest" style={{color:TXT2,fontFamily:"IBM Plex Sans, sans-serif"}}>{clauses.length} clauses extracted</div>
                    {clauses.map((c,i)=>{
                      const tc:Record<string,string>={obligation:"var(--c-818cf8-text)",restriction:"var(--c-f87171-text)",exception:"var(--c-fbbf24-text)",penalty:"var(--c-fb923c-text)",right:"var(--c-34d399-text)",definition:"var(--c-94a3b8-text)"};
                      const col=tc[c.type]||"var(--c-94a3b8-text)";
                      return (
                        <div key={i} className="rounded-lg p-2.5" style={{background:"var(--c-0b1120-bg)",border:`1px solid ${BORD2}`}}>
                          <div className="flex items-center gap-2 mb-1">
                            <span className="text-xs font-bold uppercase tracking-wider px-1.5 py-0.5 rounded" style={{color:col,background:h2r(col,0.14)}}>{c.type}</span>
                            {c.citation&&<span className="text-xs" style={{color:TXT2,fontFamily:"JetBrains Mono, monospace"}}>{c.citation}</span>}
                            {c.actor&&<span className="text-xs ml-auto" style={{color:TXT2}}>{c.actor}</span>}
                          </div>
                          <p className="text-xs leading-relaxed mb-1.5" style={{color:TXT}}>{c.text}</p>
                          {c.sourceQuote&&(
                            <p className="text-xs leading-snug pl-2" style={{color:TXT2,fontFamily:"Georgia, serif",fontStyle:"italic",borderLeft:`2px solid ${BORD}`}}>&ldquo;{c.sourceQuote}&rdquo;</p>
                          )}
                          {((c.indicators&&c.indicators.length)||c.penalty)&&(
                            <div className="flex flex-wrap items-center gap-1.5 mt-1.5">
                              {(c.indicators||[]).map((id,k)=>(<span key={id} className="text-xs px-1.5 py-0.5 rounded-full inline-flex items-center gap-1" style={{background:h2r(NAVY,0.14),color:NAVY,border:`1px solid ${h2r(NAVY,0.28)}`}}><span style={{fontFamily:"JetBrains Mono, monospace",fontWeight:700,fontSize:"9px"}}>{id}</span>{c.rdtii?.[k]?<span style={{opacity:0.75}}>{c.rdtii[k]}</span>:null}</span>))}
                              {c.penalty&&<span className="text-xs px-1.5 py-0.5 rounded-full" style={{background:"var(--c-ef4444-120-bg)",color:"var(--c-f87171-text)"}}>⚠ {c.penalty}</span>}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {node.type==="regulation"&&node.url&&(
          <div className="rounded-lg overflow-hidden" style={{border:`1px solid ${BORD2}`}}>
            <button onClick={checkDiff} disabled={dfState==="loading"}
              className="w-full flex items-center gap-2 px-3 py-2.5 text-xs font-semibold transition-colors"
              style={{background:dfState==="loading"?SURF:SURFA,color:dfState==="loading"?TXT2:NAVY,cursor:dfState==="loading"?"default":"pointer"}}>
              <GitBranch size={13}/>
              {dfState==="loading"?"Checking versions…":dfState==="done"?"Re-check amendments":"Check amendments (semantic diff)"}
            </button>
            {dfState==="error"&&<div className="px-3 py-2 text-xs" style={{color:"var(--c-f87171-text)",background:"var(--c-ef4444-100-bg)"}}>{dfErr}</div>}
            {dfState==="done"&&diff&&(
              <div className="px-3 py-3" style={{background:SURF}}>
                {diff.versions<2?(
                  <p className="text-xs" style={{color:TXT2}}>{diff.note||`${diff.versions||0} version(s) captured — a diff appears once the regulation changes between crawls.`}</p>
                ):(
                  <>
                    <div className="flex items-center gap-3 mb-2 text-xs">
                      <span style={{color:"var(--c-34d399-text)"}}>+{diff.summary.added} added</span>
                      <span style={{color:"var(--c-f87171-text)"}}>−{diff.summary.removed} removed</span>
                      <span style={{color:"var(--c-fbbf24-text)"}}>~{diff.summary.modified} modified</span>
                      {diff.summary.high>0&&<span className="ml-auto px-1.5 py-0.5 rounded" style={{background:"var(--c-ef4444-140-bg)",color:"var(--c-f87171-text)",fontWeight:700}}>{diff.summary.high} high-severity</span>}
                    </div>
                    <div className="space-y-1.5">
                      {diff.changes.slice(0,8).map((ch:any,i:number)=>{
                        const kc:Record<string,string>={added:"var(--c-34d399-text)",removed:"var(--c-f87171-text)",modified:"var(--c-fbbf24-text)"};
                        const sc:Record<string,string>={high:"var(--c-f87171-text)",medium:"var(--c-fbbf24-text)",low:"var(--c-94a3b8-text)"};
                        return (
                          <div key={i} className="text-xs" style={{borderLeft:`2px solid ${kc[ch.kind]}`,paddingLeft:"8px"}}>
                            <div className="flex items-center gap-1.5">
                              <span style={{color:kc[ch.kind],fontWeight:700,textTransform:"uppercase",fontSize:"10px"}}>{ch.kind}</span>
                              <span style={{color:sc[ch.severity],fontSize:"10px"}}>{ch.severity}</span>
                            </div>
                            <p style={{color:TXT3,marginTop:"1px"}}>{ch.text}</p>
                            {ch.from&&<p style={{color:TXT2,fontStyle:"italic"}}>was: {ch.from}</p>}
                          </div>
                        );
                      })}
                    </div>
                  </>
                )}
              </div>
            )}
          </div>
        )}

        {node.type==="regulation"&&node.url&&(
          <div className="rounded-lg overflow-hidden" style={{border:`1px solid ${h2r(NAVY,0.4)}`}}>
            <button onClick={runEngine} disabled={engState==="loading"}
              className="w-full flex items-center gap-2 px-3 py-2.5 text-xs font-bold transition-colors"
              style={{background:engState==="loading"?SURF:NAVY,color:engState==="loading"?TXT2:"var(--c-0a0e18-text)",cursor:engState==="loading"?"default":"pointer"}}>
              <Radio size={13}/>
              {engState==="loading"?"Running engine (discovery → extraction → mapping)…":engState==="done"?"Re-run full engine":"Run full engine → Output Sample"}
            </button>
            {engState==="error"&&<div className="px-3 py-2 text-xs" style={{color:"var(--c-f87171-text)",background:"var(--c-ef4444-100-bg)"}}>{engErr}</div>}
            {engState==="done"&&eng&&(
              <div className="px-3 py-3 space-y-2" style={{background:SURF}}>
                <div className="grid grid-cols-3 gap-1.5 text-center">
                  {[["discovery",`${eng.pipeline.discovery.ms}ms`],["extraction",`${eng.pipeline.extraction.clauseCount} clauses`],["mapping",`${eng.pipeline.mapping.rdtii.length} indicators`]].map(([l,v]:any)=>(
                    <div key={l} className="rounded-md py-1.5" style={{background:"var(--c-0b1120-bg)",border:`1px solid ${BORD2}`}}>
                      <div className="text-xs font-bold" style={{color:NAVY,fontFamily:"JetBrains Mono, monospace"}}>{v}</div>
                      <div className="text-xs" style={{color:TXT2}}>{l}</div>
                    </div>
                  ))}
                </div>
                <div>
                  <div className="text-xs font-semibold uppercase tracking-widest mb-1" style={{color:TXT2,fontFamily:"IBM Plex Sans, sans-serif"}}>Discovery tags</div>
                  <div className="flex flex-wrap gap-1">
                    {eng.document.discoveryTags.slice(0,8).map((t:string)=>(<span key={t} className="text-xs px-1.5 py-0.5 rounded-full" style={{background:h2r(NAVY,0.1),color:NAVY}}>{t}</span>))}
                  </div>
                </div>
                <button onClick={downloadEngine} className="w-full flex items-center justify-center gap-2 rounded-md py-2 text-xs font-semibold" style={{background:SURFA,border:`1px solid ${h2r(NAVY,0.34)}`,color:NAVY,cursor:"pointer"}}>
                  <FileText size={12}/> Download Output Sample (JSON)
                </button>
              </div>
            )}
          </div>
        )}

        <div className="grid grid-cols-2 gap-2">
          {[{l:"Category",v:details.category},{l:"Status",v:details.status,c:details.status==="Active"?"var(--c-34d399-text)":details.status==="Proposed"?"var(--c-fbbf24-text)":"var(--c-f87171-text)"},{l:"Enacted",v:details.enacted},{l:"Coverage",v:details.coverage}]
            .filter(m=>m.v&&m.v!=="N/A").map(m=>(
            <div key={m.l} className="rounded-lg p-2.5" style={{background:SURFA,border:`1px solid ${BORD2}`}}>
              <div className="text-xs mb-0.5" style={{color:TXT2}}>{m.l}</div>
              <div className="text-xs font-medium truncate" style={{color:(m as any).c||TXT,fontFamily:"JetBrains Mono, monospace"}}>{m.v}</div>
            </div>
          ))}
        </div>

        {!isC&&(
          <div className="flex gap-3">
            {[{v:details.clauses,l:"Clauses",c:ACC,bg:h2r(ACC,0.1),br:h2r(ACC,0.24)},
              {v:details.amendments,l:"Amendments",c:"var(--c-fbbf24-text)",bg:"var(--c-fbbf24-100-bg)",br:"var(--c-fbbf24-240-text)"}].map(s=>(
              <div key={s.l} className="flex-1 rounded-lg p-2.5 text-center" style={{background:s.bg,border:`1px solid ${s.br}`}}>
                <div className="text-xl font-bold" style={{color:s.c,fontFamily:"JetBrains Mono, monospace"}}>{s.v}</div>
                <div className="text-xs mt-0.5" style={{color:TXT2}}>{s.l}</div>
              </div>
            ))}
          </div>
        )}

        {isC&&ci&&(
          <>
            <div className="flex gap-3">
              <div className="flex-1 rounded-lg p-2.5 text-center" style={{background:h2r(ACC,0.1),border:`1px solid ${h2r(ACC,0.24)}`}}>
                <div className="text-xl font-bold" style={{color:ACC,fontFamily:"JetBrains Mono, monospace"}}>{ci.regulations.length}</div>
                <div className="text-xs mt-0.5" style={{color:TXT2}}>Regulations</div>
              </div>
              <div className="flex-1 rounded-lg p-2.5 text-center" style={{background:"var(--c-34d399-100-bg)",border:"1px solid var(--c-34d399-240-border)"}}>
                <div className="text-xl font-bold" style={{color:"var(--c-34d399-text)",fontFamily:"JetBrains Mono, monospace"}}>{Math.round((details.complianceScore||0.85)*100)}%</div>
                <div className="text-xs mt-0.5" style={{color:TXT2}}>Compliance</div>
              </div>
            </div>
            <div className="space-y-1.5">
              <p className="text-xs font-semibold uppercase tracking-widest" style={{color:TXT2,fontFamily:"IBM Plex Sans, sans-serif"}}>Tracked Regulations</p>
              {ci.regulations.map(r=>(
                <div key={r.id} className="flex items-center gap-2 px-2.5 py-2 rounded-lg" style={{background:SURFA,border:`1px solid ${BORD2}`}}>
                  <div className="w-1.5 h-1.5 rounded-full shrink-0" style={{background:ACC}}/>
                  <span className="text-xs flex-1 truncate" style={{color:TXT3}}>{r.label}</span>
                  <span className="text-xs shrink-0" style={{color:TXT2,fontFamily:"JetBrains Mono, monospace"}}>{r.clauses}§</span>
                </div>
              ))}
            </div>
          </>
        )}

        <div className="space-y-1.5">
          <div className="flex justify-between items-center">
            <span className="text-xs font-semibold uppercase tracking-widest" style={{color:TXT2,fontFamily:"IBM Plex Sans, sans-serif"}}>AI Confidence</span>
            <span className="text-xs font-bold" style={{color:confC,fontFamily:"JetBrains Mono, monospace"}}>{(conf*100).toFixed(1)}%</span>
          </div>
          <div className="h-1.5 rounded-full overflow-hidden" style={{background:"var(--c-ffffff-080-bg)"}}>
            <motion.div initial={{width:0}} animate={{width:`${conf*100}%`}} transition={{duration:0.9,delay:0.2}}
              className="h-full rounded-full" style={{background:`linear-gradient(90deg,${withAlpha(confC,"70")},${confC})`}}/>
          </div>
        </div>

        {node.url&&(
          <p className="text-xs leading-relaxed" style={{color:TXT2}}>
            Details above are extracted live from the linked official source. Use the actions to run
            classification, clause extraction, or a semantic amendment diff against fresh crawls.
          </p>
        )}
      </div>
    </motion.div>
    </motion.div>
  );
}
