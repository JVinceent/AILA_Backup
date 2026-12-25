import React, { useState, useEffect, useRef } from "react";
import { ExternalLink, ChevronRight } from "lucide-react";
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
  const [previous,setPrevious]=useState<SimResult|null>(null);   // the run before this one, for comparison
  const [describe,setDescribe]=useState(false);
  const latest=useRef<SimResult|null>(null);
  const showResult=(d:SimResult)=>{ setOpenJur(null); setPrevious(latest.current); latest.current=d; setResult(d); };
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
      showResult(d);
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
  useEffect(()=>{ if(seedText){ setNl(seedText); setDescribe(true); runFromText(seedText); onSeedConsumed?.(); } /* eslint-disable-next-line */ },[seedText]);

  const askAI=()=>{
    if(!result||!onAskAI) return;
    const names=(v:string)=>result.jurisdictions.filter(j=>j.verdict===v).map(j=>j.jurisdiction);
    const who=`my business (${businessType||"a business"}) storing ${[...cats].join(", ").toLowerCase()||"customer"} data in ${region}`;
    const unknown=names("review"), blocked=[...names("restricted"),...names("conditional")];
    onAskAI(unknown.length
      ? `What do the laws in ${unknown.join(", ")} require for ${who}?`
      : blocked.length
        ? `What concrete steps would make ${who} compliant in ${blocked.join(", ")}?`
        : `What should ${who} still check before serving customers in ${[...targets].join(", ")}?`);
  };

  const run=async()=>{
    if(!base){ setErr("Backend not configured (VITE_AILA_API_BASE_URL)."); return; }
    if(targets.size===0){ setErr("Pick at least one jurisdiction."); return; }
    setLoading(true); setErr("");
    try{
      const r=await fetch(`${base}/simulate`,{method:"POST",headers:{"Content-Type":"application/json"},
        body:JSON.stringify({businessType,dataCategories:[...cats],storageRegion:region,targetJurisdictions:[...targets],crossBorderTransfer:crossBorder,controls,explain:true})});
      if(!r.ok){ const e=await r.json().catch(()=>({})); throw new Error(e.error||`HTTP ${r.status}`); }
      showResult(await r.json());
    }catch(e){ setErr(e instanceof Error?e.message:String(e)); }
    finally{ setLoading(false); }
  };

  // ── presentation ──
  const [openJur,setOpenJur]=useState<string|null>(null);
  const CONTROL_LABELS:Array<[string,string]>=[["consent","User consent"],["dpa","Data processing agreement"],["encryption","Encryption at rest and in transit"],["localCopy","Copy kept in-country"]];
  const CONTROL_HINTS:Record<string,string>={consent:"People agree to how you use their data.",dpa:"A contract with whoever hosts the data.",encryption:"Scrambled when stored and when sent.",localCopy:"A copy stays in the customer's country."};
  const andList=(xs:string[])=>xs.length<=1?(xs[0]??""):`${xs.slice(0,-1).join(", ")} and ${xs[xs.length-1]}`;
  const verdictColor=(v:keyof typeof VERDICT_STYLE)=>v==="permitted"?"var(--ui-ok)":v==="conditional"?"var(--ui-warn)":v==="review"?"var(--ui-muted)":"var(--ui-restriction)";
  // server texts join clauses with a spaced dash; show a colon instead
  const tidy=(s:string)=>s.replace(/\s+[\u2014\u2013]\s+/g,": ");
  const isKey=(o:string)=>/residency|in-country|domestically|prohibited|infrastructure|approved mechanism|local copy/i.test(o);

  const chip=(active:boolean):React.CSSProperties=>({fontSize:"12.5px",padding:"6px 11px",cursor:"pointer",userSelect:"none",
    border:`1px solid ${active?"var(--ui-accent)":"var(--ui-line-2)"}`,background:"transparent",
    color:active?"var(--ui-accent)":"var(--ui-text-2)",fontWeight:active?600:400});
  // the form reads as five plain questions
  const question=(n:number,title:string,hint:string,body:React.ReactNode)=>(
    <div>
      <p className="text-sm font-semibold" style={{color:"var(--ui-text)"}}>{n}. {title}</p>
      <p className="text-xs mt-0.5 mb-2.5" style={{color:"var(--ui-muted)"}}>{hint}</p>
      {body}
    </div>
  );
  const check=(on:boolean,toggle:()=>void,title:string,hint:string,cls="")=>(
    <label className={`flex items-start gap-2.5 cursor-pointer ${cls}`}>
      <input type="checkbox" checked={on} onChange={toggle} className="shrink-0" style={{accentColor:"var(--ui-accent-solid)",width:15,height:15,marginTop:2}}/>
      <span>
        <span className="block text-sm" style={{color:"var(--ui-text-2)"}}>{title}</span>
        <span className="block text-xs mt-0.5" style={{color:"var(--ui-muted)"}}>{hint}</span>
      </span>
    </label>
  );
  const panel:React.CSSProperties={background:"var(--ui-surface)",border:"1px solid var(--ui-line)"};
  const field:React.CSSProperties={border:"1px solid var(--ui-line-2)",color:"var(--ui-text)",background:"var(--ui-surface)"};
  const RANK={restricted:0,review:1,conditional:2,permitted:3};
  const sortedJur=result?[...result.jurisdictions].sort((a,b)=>RANK[a.verdict]-RANK[b.verdict]||a.score-b.score):[];
  const names=(v:string)=>sortedJur.filter(j=>j.verdict===v).map(j=>j.jurisdiction);
  const the=(n:string)=>n==="Philippines"?"the Philippines":n;
  const headline=!result?"":names("restricted").length?`Blocked in ${andList(names("restricted").map(the))}`
    :names("review").length?`Check ${andList(names("review").map(the))} before relying on this`
    :names("conditional").length?`Allowed in ${andList(names("conditional").map(the))}, with conditions`
    :"Allowed as set up";
  const nextStep=!result?"":names("review").length?"AILA's data can't settle this. Ask what the law says, then check the source text."
    :names("restricted").length||names("conditional").length?"Add a missing safeguard or change where data is stored, then run again to compare."
    :"No blocker found in AILA's data. This is a first check, not legal advice.";
  const askLabel=names("review").length?"Ask what the law says":names("restricted").length||names("conditional").length?"Ask how to fix this":"Ask what else to check";

  // what differs between this run and the one before
  const changes=(()=>{
    const a=previous?.scenario, b=result?.scenario; if(!a||!b) return [] as string[];
    const out:string[]=[];
    for(const [k,l] of CONTROL_LABELS){ const was=!!a.controls?.[k], is=!!b.controls?.[k]; if(was!==is) out.push(`${is?"added":"removed"} ${l.toLowerCase()}`); }
    if(a.storageRegion!==b.storageRegion) out.push(`stored in ${b.storageRegion}`);
    if(a.crossBorderTransfer!==b.crossBorderTransfer) out.push(b.crossBorderTransfer?"data now sent abroad":"data no longer sent abroad");
    if([...(a.dataCategories??[])].sort().join()!==[...(b.dataCategories??[])].sort().join()) out.push("different data types");
    if((a.businessType??"")!==(b.businessType??"")) out.push("different business");
    return out;
  })();
  const before=(name:string)=>previous?.jurisdictions.find(j=>j.jurisdiction===name);
  const movement=(j:{jurisdiction:string;verdict:keyof typeof VERDICT_STYLE})=>{
    const p=before(j.jurisdiction); if(!p) return previous?"new":"";
    if(p.verdict!==j.verdict) return `was ${VERDICT_STYLE[p.verdict].label.toLowerCase()}`;
    return "no change";
  };

  // Results must always match the scenario on screen: remember what was last run,
  // and flag the results as out of date as soon as the form differs from it.
  const scenarioKey=JSON.stringify([businessType.trim(),[...cats].sort(),region,[...targets].sort(),crossBorder,controls]);
  const [testedKey,setTestedKey]=useState<string|null>(null);
  useEffect(()=>{ if(result) setTestedKey(scenarioKey); /* eslint-disable-next-line */ },[result]);
  const stale=!!result&&!loading&&testedKey!==null&&testedKey!==scenarioKey;
  // warnings every country shares are said once, not under each one
  const shared=result&&result.jurisdictions.length>1?result.jurisdictions[0].risks.filter(r=>result.jurisdictions.every(j=>j.risks.includes(r))):[];
  const meaning=(j:{verdict:keyof typeof VERDICT_STYLE;risks:string[]})=>
    j.verdict==="permitted"?"Nothing on file blocks this setup."
    :j.verdict==="conditional"?"You can go ahead once you meet the conditions."
    :j.verdict==="restricted"?"A rule for your type of business limits storing data abroad."
    :j.risks.some(r=>/not classified/.test(r))?"AILA has not sorted this country's rules yet."
    :"A general law may limit storing data abroad. AILA can't confirm it covers you.";
  const section=(title:string,items:string[])=>(
    <div>
      <p className="text-sm font-semibold mb-1.5" style={{color:"var(--ui-text)"}}>{title}</p>
      <ul className="space-y-1.5 list-disc pl-5">
        {items.map((o,i)=>(<li key={i} className="text-sm leading-snug" style={{color:"var(--ui-text-2)"}}>{tidy(o)}</li>))}
      </ul>
    </div>
  );
  const canRun=!loading&&targets.size>0;

  return (
    <div className="max-w-6xl mx-auto px-6 py-6 flex flex-col" style={{fontFamily:"Inter, sans-serif",height:isMobile?undefined:"calc(100vh - 56px)"}}>
      <h1 className="text-xl font-semibold shrink-0" style={{color:"var(--ui-text)"}}>Compliance Simulation</h1>
      <p className="text-sm mt-1 mb-4 shrink-0" style={{color:"var(--ui-muted)"}}>See which countries would be a problem for your setup, before you build it.</p>

      {/* on desktop each column scrolls on its own, so the Run button never leaves the screen */}
      <div className="grid gap-6 flex-1" style={{gridTemplateColumns:isMobile?"1fr":"380px 1fr",minHeight:0}}>
        {/* ===== scenario ===== */}
        <aside className="flex flex-col" style={{...panel,minHeight:0}}>
          <div className="px-5 py-5 overflow-y-auto flex-1 space-y-7" style={{minHeight:0}}>
            {question(1,"What is your business?","For example: online shop, clinic app, digital bank.",
              <input value={businessType} onChange={e=>setBusinessType(e.target.value)} aria-label="Business" className="w-full px-3 py-2 text-sm outline-none" style={field}/>
            )}
            {question(2,"What data do you keep about people?","Pick all that apply.",
              <div className="flex flex-wrap gap-2">
                {(opt?.dataCategories??["Personal","Health / Sensitive","Financial","Biometric"]).map(c=>(
                  <button key={c} style={chip(cats.has(c))} aria-pressed={cats.has(c)} onClick={()=>toggleSet(cats,c,setCats)}>{c}</button>
                ))}
              </div>
            )}
            {question(3,"Where is that data stored?","The location of your server.",<>
              <select value={region} onChange={e=>setRegion(e.target.value)} aria-label="Stored in" className="w-full px-3 py-2 text-sm outline-none" style={field}>
                {(opt?.storageRegions??["In-country","AWS Singapore"]).map(r=> <option key={r} value={r}>{r}</option>)}
              </select>
              {check(crossBorder,()=>setCrossBorder(!crossBorder),"Data is sent to other countries","It leaves the country your customer is in.","mt-3")}
            </>)}
            {question(4,"Where are your customers?","Each place you pick gets its own result.",
              <div className="flex flex-wrap gap-2">
                {(opt?.jurisdictions??["Philippines","Singapore","Malaysia"]).map(j=>(
                  <button key={j} style={chip(targets.has(j))} aria-pressed={targets.has(j)} onClick={()=>toggleSet(targets,j,setTargets)}>{j}</button>
                ))}
              </div>
            )}
            {question(5,"What protections do you already have?","Leave a box empty if you are not sure.",
              <div className="flex flex-col gap-3">
                {CONTROL_LABELS.map(([k,lbl])=>(
                  <React.Fragment key={k}>{check(!!controls[k],()=>setControls(c=>({...c,[k]:!c[k]})),lbl,CONTROL_HINTS[k])}</React.Fragment>
                ))}
              </div>
            )}

            {/* the form is the main way in; typing a sentence is the shortcut */}
            <button onClick={()=>setDescribe(!describe)} aria-expanded={describe} className="text-xs underline"
              style={{color:"var(--ui-accent)",background:"transparent",border:"none",padding:0,cursor:"pointer"}}>
              {describe?"Hide the text box":"Or describe it in one sentence"}
            </button>
            {describe&&<div>
              <textarea value={nl} onChange={e=>setNl(e.target.value)} rows={2} autoFocus
                onKeyDown={e=>{ if(e.key==="Enter"&&!e.shiftKey){ e.preventDefault(); runFromText(nl); } }}
                placeholder="e.g. Fintech storing Malaysian customer data on AWS US"
                className="w-full px-3 py-2 text-sm outline-none resize-none" style={{...field,lineHeight:1.5}}/>
              <button onClick={()=>runFromText(nl)} disabled={loading||!nl.trim()} className="mt-1.5 text-sm font-medium px-3 py-1.5"
                style={{border:"1px solid var(--ui-line-2)",color:nl.trim()?"var(--ui-accent)":"var(--ui-faint)",background:"transparent",cursor:loading||!nl.trim()?"default":"pointer"}}>
                Fill the form and run
              </button>
            </div>}
          </div>

          {/* pinned so it stays reachable however long the form gets */}
          <div className="p-4" style={{borderTop:"1px solid var(--ui-line)"}}>
            <button onClick={run} disabled={!canRun} className="w-full py-2.5 text-sm font-semibold"
              style={{background:canRun?"var(--ui-accent-solid)":"var(--ui-line-2)",color:canRun?"#FFFFFF":"var(--ui-muted)",border:"none",cursor:canRun?"pointer":"default"}}>
              {loading?"Running…":targets.size===0?"Pick a country first":stale?"Run again":"Run simulation"}
            </button>
            {err&&<p className="text-xs mt-2" style={{color:"var(--ui-restriction)"}}>{err}</p>}
          </div>
        </aside>

        {/* ===== results ===== */}
        <section className="min-w-0 overflow-y-auto pr-1 flex flex-col" style={{minHeight:0}}>
          {loading&&(
            <div className="flex-1 p-8 flex items-center justify-center" style={{...panel,minHeight:"360px"}}>
              <CrawlerGraphLoader/>
            </div>
          )}

          {!result&&!loading&&(
            <div className="p-6" style={panel}>
              <p className="text-base font-semibold" style={{color:"var(--ui-text)"}}>How to use this</p>
              <ol className="mt-3 space-y-2 text-sm list-decimal pl-5" style={{color:"var(--ui-text-2)"}}>
                <li>Answer the five questions on the left.</li>
                <li>Press Run simulation. The country that needs you most is listed first.</li>
                <li>Change one thing, such as a safeguard, and run again. You will see what changed.</li>
              </ol>
            </div>
          )}

          {result&&!loading&&(
            <div className="space-y-4" aria-live="polite">
              {stale&&(
                <p className="text-sm px-5 py-3" style={{...panel,color:"var(--ui-warn)"}}>You changed your answers. These results are from your last run.</p>
              )}

              {/* the answer, what to do about it, and one button */}
              <div className="px-6 py-6" style={{...panel,opacity:stale?0.55:1}}>
                <p className="text-2xl font-semibold leading-snug" style={{color:"var(--ui-text)"}}>{headline}</p>
                <p className="text-sm mt-2" style={{color:"var(--ui-text-2)"}}>{nextStep}</p>
                {previous&&<p className="text-sm mt-2" style={{color:"var(--ui-muted)"}}>
                  {changes.length?`Changed since your last run: ${changes.join(", ")}.`:"Same setup as your last run."}
                </p>}
                {onAskAI&&(
                  <button onClick={askAI} className="mt-5 px-4 py-2.5 text-sm font-semibold"
                    style={{color:"#FFFFFF",background:"var(--ui-accent-solid)",border:"none",cursor:"pointer"}}>{askLabel}</button>
                )}
              </div>

              {/* one row per country, worst first; a row opens to show why and what to do */}
              <div style={{...panel,opacity:stale?0.55:1}}>
                {sortedJur.map((j,n)=>{
                  const open=(openJur??sortedJur[0]?.jurisdiction)===j.jurisdiction;
                  const why=j.risks.filter(r=>!shared.includes(r));
                  // a copy kept in-country already covers the steps about where data lives
                  const todo=j.verdict==="permitted"?[]:j.obligations.filter(o=>isKey(o)&&!(result.scenario?.controls?.localCopy&&/residency|domestically|infrastructure/i.test(o))).slice(0,3);
                  const moved=movement(j);
                  return (
                    <div key={j.jurisdiction} style={{borderTop:n?"1px solid var(--ui-line)":"none"}}>
                      <button onClick={()=>setOpenJur(open?"":j.jurisdiction)} aria-expanded={open}
                        className="w-full flex items-start gap-3 px-6 py-4 text-left ui-hover" style={{background:"transparent",border:"none",cursor:"pointer"}}>
                        <span className="shrink-0" style={{width:9,height:9,borderRadius:"50%",marginTop:6,background:verdictColor(j.verdict)}}/>
                        <span className="flex-1 min-w-0">
                          <span className="flex flex-wrap items-baseline gap-x-3">
                            <span className="text-base font-semibold" style={{color:"var(--ui-text)"}}>{j.jurisdiction}</span>
                            <span className="text-sm font-semibold" style={{color:verdictColor(j.verdict)}}>{VERDICT_STYLE[j.verdict].label}</span>
                            {moved&&moved!=="no change"&&<span className="text-xs" style={{color:"var(--ui-muted)"}}>{moved}</span>}
                          </span>
                          <span className="block text-sm mt-1" style={{color:"var(--ui-muted)"}}>{meaning(j)}</span>
                        </span>
                        <ChevronRight size={16} className="shrink-0" style={{color:"var(--ui-muted)",marginTop:3,transform:open?"rotate(90deg)":"none",transition:"transform 0.15s"}}/>
                      </button>

                      {open&&(
                        <div className="pr-6 pb-5 space-y-4" style={{paddingLeft:45}}>
                          {why.length>0&&section("Why",why)}
                          {todo.length>0&&section(j.verdict==="review"?"What to check":"What to do",todo.map(o=>tidy(o).replace(/^Check whether this applies: /,"")))}
                          {j.instruments.length>0&&(
                            <div>
                              <p className="text-sm font-semibold mb-1.5" style={{color:"var(--ui-text)"}}>Laws to read</p>
                              <ul className="space-y-1.5">
                                {j.instruments.map((l,i)=>(
                                  <li key={i}>
                                    <a href={l.url} target="_blank" rel="noreferrer" className="text-sm inline-flex items-start gap-1.5" style={{color:"var(--ui-accent)"}}>
                                      <span>{l.instrument}</span><ExternalLink size={11} style={{marginTop:4,flexShrink:0}}/>
                                    </a>
                                  </li>
                                ))}
                              </ul>
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>

              {(shared.length>0||result.narrative)&&(
                <div className="px-6 py-5 space-y-4" style={{...panel,opacity:stale?0.55:1}}>
                  {shared.length>0&&section("Applies to every country you picked",shared)}
                  {result.narrative&&(
                    <div>
                      <p className="text-sm font-semibold mb-1.5" style={{color:"var(--ui-text)"}}>Summary</p>
                      <p className="text-sm leading-relaxed" style={{color:"var(--ui-text-2)"}}>{tidy(result.narrative)}</p>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
