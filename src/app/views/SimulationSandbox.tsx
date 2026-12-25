import React, { useState, useEffect, useRef } from "react";
import { FlaskConical, MessageSquare, Sparkles, ExternalLink, AlertTriangle, ChevronRight, Info } from "lucide-react";
import { VERDICT_STYLE } from "../constants";
import { useIsMobile } from "../lib/useIsMobile";
import type { SimResult } from "../types";
import { CrawlerGraphLoader } from "./CrawlerGraphLoader";
import { API_BASE } from "../lib/api";

export type SimOptions = { jurisdictions:string[]; dataCategories:string[]; storageRegions:string[]; controls:string[] };

export function SimulationSandbox({ seedText, onSeedConsumed, onAskAI }: { seedText?:string|null; onSeedConsumed?:()=>void; onAskAI?:(q:string)=>void }={}) {
  const base=API_BASE;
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
    const q=`My compliance simulation (${businessType||"my business"} storing ${[...cats].join(", ")||"data"} in ${region}, serving ${[...targets].join(", ")}) returned ${result.overall.verdict==="review"?"needs review":`${result.overall.verdict} (score ${result.overall.score})`}${notPermitted?`, with issues in ${notPermitted}`:""}. What concrete steps would make this compliant?`;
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

  // ── presentation ──
  const [openJur,setOpenJur]=useState<string|null>(null);
  const CONTROL_LABELS:Array<[string,string]>=[["consent","User consent"],["dpa","Data processing agreement"],["encryption","Encryption at rest and in transit"],["localCopy","Copy kept in-country"]];
  const andList=(xs:string[])=>xs.length<=1?(xs[0]??""):`${xs.slice(0,-1).join(", ")} and ${xs[xs.length-1]}`;
  const missingNames=CONTROL_LABELS.filter(([k])=>!controls[k]).map(([,l])=>l);
  const missing=missingNames.map(l=>l.toLowerCase());
  const scenarioLine=`${businessType||"A business"} storing ${cats.size?andList([...cats].map(c=>c.toLowerCase().replace(/ data$/,"").replace(" / ","/")))+" data":"data"} in ${region}, serving ${andList([...targets])||"no jurisdictions yet"}${crossBorder?", with data crossing borders":""}.`;
  const verdictColor=(v:keyof typeof VERDICT_STYLE)=>v==="permitted"?"var(--ui-ok)":v==="conditional"?"var(--ui-warn)":v==="review"?"var(--ui-muted)":"var(--ui-restriction)";
  const tint=(c:string,p=12)=>`color-mix(in srgb, ${c} ${p}%, transparent)`;
  // server texts join clauses with a spaced dash; show a colon instead
  const tidy=(s:string)=>s.replace(/\s+[\u2014\u2013]\s+/g,": ");
  const isKey=(o:string)=>/residency|in-country|domestically|prohibited|infrastructure|approved mechanism|local copy/i.test(o);

  const chip=(active:boolean):React.CSSProperties=>({fontSize:"12px",padding:"5px 10px",cursor:"pointer",userSelect:"none",
    border:`1px solid ${active?"var(--ui-accent)":"var(--ui-line-2)"}`,background:active?tint("var(--ui-accent)"):"transparent",
    color:active?"var(--ui-accent)":"var(--ui-text-2)",fontWeight:active?600:500});
  const label=(t:string)=><p className="text-xs font-medium mb-1.5" style={{color:"var(--ui-muted)"}}>{t}</p>;
  const panel:React.CSSProperties={background:"var(--ui-surface)",border:"1px solid var(--ui-line)"};
  const ScoreBar=({v,c}:{v:number;c:string})=>(
    <div style={{height:4,background:"var(--ui-line)",width:"100%"}}><div style={{height:4,width:`${Math.max(2,Math.min(100,v))}%`,background:c}}/></div>
  );
  const RANK={restricted:0,review:1,conditional:2,permitted:3};
  const sortedJur=result?[...result.jurisdictions].sort((a,b)=>RANK[a.verdict]-RANK[b.verdict]||a.score-b.score):[];
  const scoreText=(v:string,n:number)=>v==="review"?"–":n;

  // Results must always match the scenario on screen: remember what was last run,
  // and flag the results as out of date as soon as the form differs from it.
  const scenarioKey=JSON.stringify([businessType.trim(),[...cats].sort(),region,[...targets].sort(),crossBorder,controls]);
  const sampleKey=useRef(scenarioKey);
  const [testedKey,setTestedKey]=useState<string|null>(null);
  useEffect(()=>{ if(result) setTestedKey(scenarioKey); /* eslint-disable-next-line */ },[result]);
  const stale=!!result&&!loading&&testedKey!==null&&testedKey!==scenarioKey;
  const isSample=!result&&scenarioKey===sampleKey.current;
  const VERDICT_HELP:Record<string,string>={
    permitted:"Works as set up.",
    conditional:"Allowed, but only after you add the safeguards listed.",
    review:"AILA can't tell from its data. Check the law before relying on this.",
    restricted:"Blocked by local rules as set up. See the problems below.",
  };
  const canRun=!loading&&targets.size>0;

  return (
    <div className="max-w-6xl mx-auto px-6 py-6 flex flex-col" style={{fontFamily:"Inter, sans-serif",height:isMobile?undefined:"calc(100vh - 56px)"}}>
      <h1 className="text-xl font-semibold mb-4 shrink-0" style={{color:"var(--ui-text)"}}>Compliance Simulation</h1>

      {/* on desktop each column scrolls on its own, so the Run button never leaves the screen */}
      <div className="grid gap-6 flex-1" style={{gridTemplateColumns:isMobile?"1fr":"340px 1fr",minHeight:0}}>
        {/* ===== scenario ===== */}
        <aside className="flex flex-col" style={{...panel,minHeight:0}}>
          <div className="p-4 overflow-y-auto flex-1" style={{minHeight:0}}>
          {label("Describe your scenario")}
          <textarea value={nl} onChange={e=>setNl(e.target.value)} rows={2}
            onKeyDown={e=>{ if(e.key==="Enter"&&!e.shiftKey){ e.preventDefault(); runFromText(nl); } }}
            placeholder="e.g. Fintech storing Malaysian KYC data on AWS US"
            className="w-full px-3 py-2 text-sm outline-none resize-none" style={{border:"1px solid var(--ui-line-2)",color:"var(--ui-text)",background:"transparent",lineHeight:1.5}}/>
          <button onClick={()=>runFromText(nl)} disabled={loading||!nl.trim()}
            className="mt-2 w-full flex items-center justify-center gap-1.5 py-2 text-sm font-medium"
            style={{border:"1px solid var(--ui-accent)",color:nl.trim()?"var(--ui-accent)":"var(--ui-faint)",borderColor:nl.trim()?"var(--ui-accent)":"var(--ui-line-2)",background:"transparent",cursor:loading||!nl.trim()?"default":"pointer"}}>
            <Sparkles size={14}/>Fill in and run
          </button>

          <div className="flex items-center gap-2 my-4">
            <span className="flex-1" style={{height:1,background:"var(--ui-line)"}}/>
            <span className="text-xs" style={{color:"var(--ui-faint)"}}>or set the details</span>
            <span className="flex-1" style={{height:1,background:"var(--ui-line)"}}/>
          </div>

          <div className="space-y-4">
            <div>
              {label("Business")}
              <input value={businessType} onChange={e=>setBusinessType(e.target.value)}
                className="w-full px-3 py-2 text-sm outline-none" style={{border:"1px solid var(--ui-line-2)",color:"var(--ui-text)",background:"transparent"}}/>
            </div>
            <div>
              {label("Data it handles")}
              <div className="flex flex-wrap gap-1.5">
                {(opt?.dataCategories??["Personal","Health / Sensitive","Financial","Biometric"]).map(c=>(
                  <button key={c} style={chip(cats.has(c))} aria-pressed={cats.has(c)} onClick={()=>toggleSet(cats,c,setCats)}>{c}</button>
                ))}
              </div>
            </div>
            <div>
              {label("Stored in")}
              <select value={region} onChange={e=>setRegion(e.target.value)}
                className="w-full px-3 py-2 text-sm outline-none" style={{border:"1px solid var(--ui-line-2)",color:"var(--ui-text)",background:"var(--ui-surface)"}}>
                {(opt?.storageRegions??["In-country","AWS Singapore"]).map(r=> <option key={r} value={r}>{r}</option>)}
              </select>
            </div>
            <div>
              {label("Serving customers in")}
              <div className="flex flex-wrap gap-1.5">
                {(opt?.jurisdictions??["Philippines","Singapore","Malaysia"]).map(j=>(
                  <button key={j} style={chip(targets.has(j))} aria-pressed={targets.has(j)} onClick={()=>toggleSet(targets,j,setTargets)}>{j}</button>
                ))}
              </div>
            </div>
            <label className="flex items-center gap-2.5 text-sm cursor-pointer" style={{color:"var(--ui-text-2)"}}>
              <input type="checkbox" checked={crossBorder} onChange={()=>setCrossBorder(!crossBorder)} style={{accentColor:"var(--ui-accent-solid)",width:15,height:15}}/>
              Data is sent to other countries
            </label>
            <div>
              {label("Safeguards already in place")}
              <div className="flex flex-col gap-1.5">
                {CONTROL_LABELS.map(([k,lbl])=>{
                  const on = k==="crossBorder"?crossBorder:!!controls[k];
                  const set = ()=> k==="crossBorder"?setCrossBorder(!crossBorder):setControls(c=>({...c,[k]:!c[k]}));
                  return (
                    <label key={k} className="flex items-center gap-2.5 text-sm cursor-pointer" style={{color:"var(--ui-text-2)"}}>
                      <input type="checkbox" checked={on} onChange={set} style={{accentColor:"var(--ui-accent-solid)",width:15,height:15}}/>
                      {lbl}
                    </label>
                  );
                })}
              </div>
            </div>
          </div>
          </div>

          {/* pinned so it stays reachable however long the form gets */}
          <div className="p-4" style={{borderTop:"1px solid var(--ui-line)"}}>
          <button onClick={run} disabled={!canRun}
            className="w-full flex items-center justify-center gap-2 py-2.5 text-sm font-semibold"
            style={{background:canRun?"var(--ui-accent-solid)":"var(--ui-line-2)",color:canRun?"#FFFFFF":"var(--ui-muted)",border:"none",cursor:canRun?"pointer":"default"}}>
            <FlaskConical size={15}/>{loading?"Running…":targets.size===0?"Pick a jurisdiction first":stale?"Run again":"Run simulation"}
          </button>
          {err&&<p className="text-xs mt-2" style={{color:"var(--ui-restriction)"}}>{err}</p>}
          </div>
        </aside>

        {/* ===== results ===== */}
        <section className="min-w-0 overflow-y-auto pr-1 flex flex-col" style={{minHeight:0}}>
          {/* once a run starts, the scenario sits on top so the result reads against it */}
          {(result||loading)&&<div className="px-4 py-3 mb-4 shrink-0" style={panel}>
            {/* one line: what was tested, as tags; the full sentence is in the tooltip */}
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1.5" title={scenarioLine}>
              <span className="text-[11px] font-semibold uppercase tracking-wider mr-1" style={{color:"var(--ui-faint)"}}>{result&&!loading&&!stale?"Tested":"Your scenario"}</span>
              <span className="text-sm font-semibold mr-1" style={{color:"var(--ui-text)"}}>{businessType||"Your business"}</span>
              {[[...cats].join(", ")||"No data picked",region,`${targets.size} ${targets.size===1?"jurisdiction":"jurisdictions"}`,crossBorder?"Cross-border":"Stays in country"].map(t=>(
                <span key={t} className="text-xs px-2 py-0.5" style={{background:"var(--ui-hover)",color:"var(--ui-text-2)"}}>{t}</span>
              ))}
              {missingNames.length>0&&(
                <span className="text-xs px-2 py-0.5 inline-flex items-center gap-1" title={`Missing: ${andList(missing)}`}
                  style={{background:tint("var(--ui-warn)",12),color:"var(--ui-warn)",fontWeight:600}}>
                  <AlertTriangle size={11}/>{missingNames.length} {missingNames.length===1?"safeguard":"safeguards"} missing
                </span>
              )}
            </div>
            {stale&&(
              <div className="mt-3 flex items-center gap-3 px-3 py-2 text-sm" style={{background:tint("var(--ui-warn)",10),color:"var(--ui-text-2)"}}>
                <AlertTriangle size={14} style={{color:"var(--ui-warn)",flexShrink:0}}/>
                <span className="flex-1">You changed the scenario. The results below are from the last run.</span>
                <button onClick={run} disabled={!canRun} className="text-sm font-semibold shrink-0" style={{color:"var(--ui-accent)",background:"transparent",border:"none",cursor:canRun?"pointer":"default"}}>Run again</button>
              </div>
            )}
          </div>}

          {loading&&(
            <div className="flex-1 p-8 flex items-center justify-center" style={{...panel,minHeight:"360px"}}>
              <CrawlerGraphLoader/>
            </div>
          )}

          {/* before a run: just the scenario in one sentence and what to do next */}
          {!result&&!loading&&(
            <div className="flex-1 flex flex-col items-center justify-center text-center px-10 py-10" style={{...panel,minHeight:320}}>
              {targets.size===0?(
                <p className="text-sm" style={{color:"var(--ui-muted)"}}>Pick at least one jurisdiction on the left.</p>
              ):(
                // a short brief: what it is, the facts at a glance, then what is missing
                <div className="w-full text-left" style={{maxWidth:520}}>
                  <div className="flex items-center gap-3">
                    <span className="flex items-center justify-center shrink-0" style={{width:40,height:40,background:tint("var(--ui-accent)",12),color:"var(--ui-accent)"}}>
                      <FlaskConical size={18}/>
                    </span>
                    <div className="min-w-0">
                      <p className="text-[11px] font-semibold uppercase tracking-wider" style={{color:"var(--ui-accent)"}}>{isSample?"Sample scenario":"Your scenario"}</p>
                      <p className="text-2xl font-semibold leading-tight truncate" style={{color:"var(--ui-text)"}}>{businessType||"Your business"}</p>
                    </div>
                  </div>

                  <dl className="mt-6" style={{borderTop:"1px solid var(--ui-line)"}}>
                    {([
                      ["Data", cats.size?[...cats]:["None picked"]],
                      ["Stored in", [region]],
                      ["Serving", [...targets]],
                      ["Cross-border", [crossBorder?"Yes, data leaves the country":"No"]],
                    ] as Array<[string,string[]]>).map(([k,vals])=>(
                      <div key={k} className="grid items-center gap-4 py-3" style={{gridTemplateColumns:"110px 1fr",borderBottom:"1px solid var(--ui-line)"}}>
                        <dt className="text-[11px] font-semibold uppercase tracking-wider" style={{color:"var(--ui-faint)"}}>{k}</dt>
                        <dd className="flex flex-wrap gap-1.5">
                          {vals.map(v=>(
                            <span key={v} className="text-sm px-2 py-0.5" style={{background:"var(--ui-hover)",color:"var(--ui-text)"}}>{v}</span>
                          ))}
                        </dd>
                      </div>
                    ))}
                  </dl>

                  {missingNames.length>0?(
                    <div className="mt-5 px-4 py-3" style={{background:tint("var(--ui-warn)",10),borderLeft:"3px solid var(--ui-warn)"}}>
                      <p className="flex items-center gap-2 text-sm font-semibold" style={{color:"var(--ui-warn)"}}>
                        <AlertTriangle size={14}/>{missingNames.length} {missingNames.length===1?"safeguard":"safeguards"} missing
                      </p>
                      <p className="text-sm mt-1" style={{color:"var(--ui-text-2)"}}>{(s=>s.charAt(0).toUpperCase()+s.slice(1))(andList(missing))}.</p>
                    </div>
                  ):(
                    <div className="mt-5 px-4 py-3 text-sm font-semibold" style={{background:tint("var(--ui-ok)",10),borderLeft:"3px solid var(--ui-ok)",color:"var(--ui-ok)"}}>
                      All safeguards in place
                    </div>
                  )}

                  <p className="text-sm mt-6" style={{color:"var(--ui-faint)"}}>Press <span className="font-medium" style={{color:"var(--ui-text-2)"}}>Run simulation</span> to check it against each jurisdiction.</p>
                </div>
              )}
            </div>
          )}

          {result&&!loading&&(
            <div className="space-y-3" style={{opacity:stale?0.45:1,transition:"opacity 0.2s"}} aria-live="polite">
              {/* ── overall: the answer first, then each jurisdiction at a glance ── */}
              <div style={panel}>
                <div className="flex items-start gap-6 px-6 pt-5 pb-4">
                  <div className="flex-1 min-w-0">
                    <p className="text-[11px] font-semibold uppercase tracking-wider" style={{color:"var(--ui-faint)"}}>Overall result</p>
                    <p className="text-3xl font-semibold leading-tight mt-1" style={{color:verdictColor(result.overall.verdict)}}>{VERDICT_STYLE[result.overall.verdict].label}</p>
                    <p className="text-sm mt-1" style={{color:"var(--ui-text-2)"}}>{VERDICT_HELP[result.overall.verdict]}</p>
                  </div>
                  <div className="text-right shrink-0 cursor-help" title="Readiness score, higher is better. It averages the jurisdictions below; the verdict follows the strictest one.">
                    <p className="text-4xl font-semibold leading-none" style={{color:"var(--ui-text)",fontFamily:"JetBrains Mono, monospace"}}>
                      {scoreText(result.overall.verdict,result.overall.score)}<span className="text-base font-normal" style={{color:"var(--ui-faint)"}}>/100</span>
                    </p>
                    <p className="text-xs mt-1.5 inline-flex items-center gap-1" style={{color:"var(--ui-faint)"}}><Info size={11}/>Readiness score</p>
                  </div>
                </div>

                {/* scoreboard: one row per jurisdiction, worst first; click to jump to its card */}
                <div className="px-3 pb-2" style={{borderTop:"1px solid var(--ui-line)"}}>
                  {sortedJur.map(j=>{
                    const c=verdictColor(j.verdict);
                    return (
                      <button key={j.jurisdiction} onClick={()=>document.getElementById(`sim-${j.jurisdiction}`)?.scrollIntoView({behavior:"smooth",block:"start"})}
                        className="w-full grid items-center gap-3 px-3 py-2.5 text-left ui-hover"
                        style={{gridTemplateColumns:"26px minmax(90px,1fr) 2fr 52px 100px",background:"transparent",border:"none",borderBottom:"1px solid var(--ui-line)",cursor:"pointer"}}>
                        <span className="text-xs font-semibold" style={{color:"var(--ui-faint)"}}>{j.flag}</span>
                        <span className="text-sm font-medium truncate" style={{color:"var(--ui-text)"}}>{j.jurisdiction}</span>
                        <ScoreBar v={j.score} c={j.verdict==="review"?"transparent":c}/>
                        <span className="text-sm text-right" style={{color:"var(--ui-text)",fontFamily:"JetBrains Mono, monospace"}}>{scoreText(j.verdict,j.score)}</span>
                        <span className="justify-self-end text-[11px] font-semibold uppercase tracking-wide px-1.5 py-0.5" style={{color:c,background:tint(c)}}>{VERDICT_STYLE[j.verdict].label}</span>
                      </button>
                    );
                  })}
                </div>

                {(result.narrative||onAskAI)&&(
                  <div className="px-6 pt-2 pb-5">
                    {result.narrative&&<p className="text-sm leading-relaxed mb-4" style={{color:"var(--ui-text-2)"}}>{tidy(result.narrative)}</p>}
                    {onAskAI&&(
                      <button onClick={askAI} className="flex items-center gap-2 px-3.5 py-2 text-sm font-semibold"
                        style={{color:"#FFFFFF",background:"var(--ui-accent-solid)",border:"none",cursor:"pointer"}}>
                        <MessageSquare size={14}/> Ask AILA how to fix this
                      </button>
                    )}
                  </div>
                )}
              </div>

              {/* ── per jurisdiction, worst first ── */}
              {sortedJur.map(j=>{
                const c=verdictColor(j.verdict), open=openJur===j.jurisdiction;
                const ok=j.verdict==="permitted";
                const keyFixes=ok?[]:j.obligations.filter(isKey).slice(0,3);
                return (
                  <div key={j.jurisdiction} id={`sim-${j.jurisdiction}`} style={{...panel,borderLeft:`3px solid ${c}`,scrollMarginTop:8}}>
                    <div className="flex items-center gap-3 px-5 pt-4 pb-3">
                      <span className="text-xs font-semibold" style={{color:"var(--ui-faint)"}}>{j.flag}</span>
                      <h3 className="text-base font-semibold" style={{color:"var(--ui-text)"}}>{j.jurisdiction}</h3>
                      <span className="text-[11px] font-semibold uppercase tracking-wide px-1.5 py-0.5" style={{color:c,background:tint(c)}}>{VERDICT_STYLE[j.verdict].label}</span>
                      <span className="ml-auto text-sm" title="Readiness score, higher is better" style={{color:"var(--ui-text)",fontFamily:"JetBrains Mono, monospace"}}>{scoreText(j.verdict,j.score)}<span className="text-xs" style={{color:"var(--ui-faint)"}}>/100</span></span>
                    </div>

                    <div className="px-5 pb-4 grid gap-5" style={{gridTemplateColumns:!isMobile&&keyFixes.length?"1fr 1fr":"1fr"}}>
                      {/* why: the problems (or, when it works, the things still worth knowing) */}
                      <div>
                        <p className="text-[11px] font-semibold uppercase tracking-wider mb-2" style={{color:"var(--ui-faint)"}}>
                          {ok?(j.risks.length?"Worth knowing":"Result"):j.verdict==="review"?"Why it needs review":"Why it is "+VERDICT_STYLE[j.verdict].label.toLowerCase()}
                        </p>
                        {j.risks.length>0?(
                          <ul className="space-y-1.5">
                            {j.risks.map((o,i)=>(
                              <li key={i} className="text-sm leading-snug flex items-start gap-2" style={{color:"var(--ui-text-2)"}}>
                                {ok
                                  ? <Info size={13} style={{color:"var(--ui-faint)",marginTop:3,flexShrink:0}}/>
                                  : <AlertTriangle size={13} style={{color:c,marginTop:3,flexShrink:0}}/>}
                                <span>{tidy(o)}</span>
                              </li>
                            ))}
                          </ul>
                        ):<p className="text-sm" style={{color:"var(--ui-text-2)"}}>No problems found with this setup.</p>}
                      </div>

                      {/* what to do first: the obligations that block this setup */}
                      {keyFixes.length>0&&(
                        <div className="px-4 py-3" style={{background:tint("var(--ui-accent)",6)}}>
                          <p className="text-[11px] font-semibold uppercase tracking-wider mb-2" style={{color:"var(--ui-accent)"}}>{j.verdict==="review"?"Check first":"Fix first"}</p>
                          <ol className="space-y-1.5">
                            {keyFixes.map((o,i)=>(
                              <li key={i} className="text-sm leading-snug flex items-start gap-2.5" style={{color:"var(--ui-text)"}}>
                                <span className="shrink-0 text-[11px] font-semibold flex items-center justify-center"
                                  style={{width:18,height:18,marginTop:1,background:"var(--ui-accent-solid)",color:"#FFFFFF"}}>{i+1}</span>
                                <span>{tidy(o)}</span>
                              </li>
                            ))}
                          </ol>
                        </div>
                      )}
                    </div>

                    {(j.obligations.length>0||j.instruments.length>0)&&(
                      <div style={{borderTop:"1px solid var(--ui-line)"}}>
                        <button onClick={()=>setOpenJur(open?null:j.jurisdiction)} aria-expanded={open}
                          className="w-full flex items-center gap-1.5 px-5 py-2.5 text-xs font-medium ui-hover" style={{color:"var(--ui-accent)",background:"transparent",border:"none",cursor:"pointer"}}>
                          <ChevronRight size={13} style={{transform:open?"rotate(90deg)":"none",transition:"transform 0.15s"}}/>
                          {open?"Hide":"Show"} {[j.obligations.length&&`all ${j.obligations.length} steps`,j.instruments.length&&`${j.instruments.length} ${j.instruments.length===1?"law":"laws"} cited`].filter(Boolean).join(" and ")}
                        </button>
                        {open&&(
                          <div className="px-5 pb-4 grid gap-6" style={{gridTemplateColumns:isMobile?"1fr":"1fr 240px"}}>
                            {j.obligations.length>0&&(
                              <ul className="space-y-1.5">
                                <li className="text-[11px] font-semibold uppercase tracking-wider mb-1" style={{color:"var(--ui-faint)"}}>All steps</li>
                                {j.obligations.map((o,i)=>(
                                  <li key={i} className="text-sm leading-snug flex items-start gap-2" style={{color:"var(--ui-text-2)"}}>
                                    <span style={{width:5,height:5,marginTop:7,flexShrink:0,background:isKey(o)?"var(--ui-accent)":"var(--ui-faint)"}}/>
                                    <span style={isKey(o)?{fontWeight:600,color:"var(--ui-text)"}:undefined}>{tidy(o)}</span>
                                  </li>
                                ))}
                              </ul>
                            )}
                            {j.instruments.length>0&&(
                              <div>
                                <p className="text-[11px] font-semibold uppercase tracking-wider mb-2" style={{color:"var(--ui-faint)"}}>Laws cited</p>
                                <ul className="space-y-1.5">
                                  {j.instruments.map((ins,i)=>(
                                    <li key={i}>
                                      <a href={ins.url} target="_blank" rel="noreferrer" className="text-xs inline-flex items-start gap-1 leading-snug" style={{color:"var(--ui-accent)"}}>
                                        <span>{ins.instrument}</span><ExternalLink size={10} style={{marginTop:3,flexShrink:0}}/>
                                      </a>
                                    </li>
                                  ))}
                                </ul>
                              </div>
                            )}
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
