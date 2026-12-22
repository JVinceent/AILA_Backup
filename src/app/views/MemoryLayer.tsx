import React from "react";
import { Database, Settings, Brain, Link, FileText, Download } from "lucide-react";
import { ColumnPickerModal } from "../components/ColumnPickerModal";
import { h2r } from "../lib/colors";
import { sourceTier } from "../lib/format";

export const CLAUSE_TYPE_COLOR: Record<string,string> = {
  obligation:"#2563EB", restriction:"#B91C1C", exception:"#B45309",
  penalty:"#7C2D12", right:"#047857", definition:"#AEB6C6",
};

export function MemoryLayer() {
  const API = (import.meta as any).env?.VITE_AILA_API_BASE_URL?.trim();
  const [health,setHealth]=React.useState<any>(null);
  const [clauses,setClauses]=React.useState<any[]>([]);
  const [loading,setLoading]=React.useState(true);
  const [error,setError]=React.useState<string|null>(null);
  const [jur,setJur]=React.useState("");
  const [ctype,setCtype]=React.useState("");
  const [reviewOnly,setReviewOnly]=React.useState(false);
  const [val,setVal]=React.useState<number|null>(null);
  const [batch,setBatch]=React.useState<any>(null);

  // column picker: registry fetched from the backend (single source of truth for
  // ids/labels/groups/default order — never hardcoded on the frontend).
  const [columnMeta,setColumnMeta]=React.useState<{id:string;label:string;group:string;defaultChecked?:boolean}[]>([]);
  const [defaultColumns,setDefaultColumns]=React.useState<string[]>([]);
  const [maxColumns,setMaxColumns]=React.useState(25);
  const [pickerOpen,setPickerOpen]=React.useState(false);
  const [pickerSource,setPickerSource]=React.useState<"clauses"|"validations">("clauses");
  const [selectedCols,setSelectedCols]=React.useState<string[]>([]);
  const [showVal,setShowVal]=React.useState(false);           // Round-1 review mode
  const [vals,setVals]=React.useState<any[]>([]);             // validated provisions

  const loadClauses=React.useCallback(()=>{
    if(!API) return;
    const qs=new URLSearchParams();
    if(jur) qs.set("jurisdiction",jur);
    if(ctype) qs.set("type",ctype);
    fetch(`${API}/clauses?${qs.toString()}`).then(r=>r.json()).then(d=>{setClauses(Array.isArray(d)?d:[]);setLoading(false);}).catch(()=>{setError("Failed to load clauses.");setLoading(false);});
  },[API,jur,ctype]);

  React.useEffect(()=>{
    if(!API){ setError("Backend URL not configured."); setLoading(false); return; }
    fetch(`${API}/health`).then(r=>r.json()).then(setHealth).catch(()=>{});
    fetch(`${API}/validations`).then(r=>r.json()).then(d=>{ setVal(d?.stats?.total ?? 0); setVals(Array.isArray(d?.validations)?d.validations:[]); }).catch(()=>{});
    fetch(`${API}/export/columns`).then(r=>r.json()).then(d=>{
      setColumnMeta(Array.isArray(d?.columns)?d.columns:[]);
      setDefaultColumns(Array.isArray(d?.defaultColumns)?d.defaultColumns:[]);
      setSelectedCols(Array.isArray(d?.defaultColumns)?d.defaultColumns:[]);
      if(typeof d?.maxColumns==="number") setMaxColumns(d.maxColumns);
    }).catch(()=>{});
    loadClauses();
  },[API,loadClauses]);

  // Column ids in the order the picker displays them (registry/section order) — used
  // so a custom selection always exports in a stable, predictable column order.
  const orderedSelectedCols=React.useMemo(
    ()=>columnMeta.filter(c=>selectedCols.includes(c.id)).map(c=>c.id),
    [columnMeta,selectedCols],
  );

  const toggleCol=(id:string)=>{
    setSelectedCols(prev=>{
      if(prev.includes(id)) return prev.filter(x=>x!==id);
      if(prev.length>=maxColumns) return prev; // hard cap — silently ignore further checks
      return [...prev,id];
    });
  };

  const openPicker=(source:"clauses"|"validations")=>{
    setPickerSource(source);
    setPickerOpen(true);
  };

  const customExportUrl=(format:"csv"|"json")=>{
    const qs=new URLSearchParams();
    qs.set("source",pickerSource);
    qs.set("columns",orderedSelectedCols.join(","));
    if(pickerSource==="clauses"){
      if(jur) qs.set("jurisdiction",jur);
      if(ctype) qs.set("type",ctype);
    }
    return `${API}/export/custom.${format}?${qs.toString()}`;
  };

  // batch extraction progress polling
  const runBatch=async()=>{
    if(!API) return;
    const r=await fetch(`${API}/extract/all`,{method:"POST"});
    if(!r.ok){ const e=await r.json().catch(()=>({})); setBatch({error:e.error||`HTTP ${r.status}`}); return; }
    const poll=async()=>{
      const s=await fetch(`${API}/extract/status`).then(x=>x.json());
      setBatch(s);
      if(s.running) setTimeout(poll,3000); else { loadClauses(); fetch(`${API}/health`).then(x=>x.json()).then(setHealth); }
    };
    poll();
  };

  const jurisdictions=[...new Set(clauses.map(c=>c.jurisdiction))].sort();
  const types=["obligation","restriction","exception","penalty","right","definition"];

  return (
    <div className="max-w-5xl mx-auto px-6 py-8">
      <div className="flex items-center justify-between mb-2">
        <div className="flex items-center gap-3">
          <Database size={18} style={{color:"#C4CCD9"}}/>
          <h1 className="text-xl font-semibold" style={{color:"#EEF1F7"}}>Document Archive</h1>
        </div>
        <div className="flex gap-2 text-xs">
          {[{l:"Sources",v:health?.sources},{l:"Text chunks",v:health?.chunks},{l:"Clauses",v:health?.clauses}].map(s=>(
            <div key={s.l} className="text-center px-3 py-1.5 rounded-lg" style={{background:"rgba(30,58,95,0.08)",border:"1px solid rgba(30,58,95,0.18)"}}>
              <div className="font-bold" style={{color:"#60A5FA",fontFamily:"JetBrains Mono, monospace"}}>{s.v??"—"}</div>
              <div style={{color:"#9AA3B4"}}>{s.l}</div>
            </div>
          ))}
        </div>
      </div>
      <p className="text-sm mb-5" style={{color:"#9AA3B4"}}>Structured regulatory atoms extracted from the live corpus — each with its type, citation, and verbatim source evidence.</p>

      {/* controls */}
      <div className="flex items-center gap-2 mb-4 flex-wrap">
        <select value={jur} onChange={e=>setJur(e.target.value)} className="rounded-lg px-3 py-1.5 text-sm outline-none" style={{border:"1px solid rgba(255,255,255,0.1)",color:"#C4CCD9",background:"#0B0F17"}}>
          <option value="">All jurisdictions</option>
          {jurisdictions.map(j=><option key={j} value={j}>{j}</option>)}
        </select>
        <select value={ctype} onChange={e=>setCtype(e.target.value)} className="rounded-lg px-3 py-1.5 text-sm outline-none" style={{border:"1px solid rgba(255,255,255,0.1)",color:"#C4CCD9",background:"#0B0F17"}}>
          <option value="">All types</option>
          {types.map(t=><option key={t} value={t}>{t}</option>)}
        </select>
        <button onClick={()=>setReviewOnly(v=>!v)} title="Show only low-confidence clauses (confidence < 0.80) for human review"
          className="flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-medium"
          style={reviewOnly?{background:"rgba(217,119,6,0.12)",color:"#FBBF24",border:"1px solid #B45309"}:{background:"#0B0F17",color:"#9AA3B4",border:"1px solid rgba(255,255,255,0.1)"}}>
          ⚑ Needs review{clauses.filter(c=>c.reviewNeeded).length?` (${clauses.filter(c=>c.reviewNeeded).length})`:""}
        </button>
        <button onClick={()=>setShowVal(v=>!v)} title="Validated legal provisions — with confidence < 0.80 auto-flagged for review"
          className="flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-medium"
          style={showVal?{background:"rgba(30,58,95,0.1)",color:"#60A5FA",border:"1px solid #2563EB"}:{background:"#0B0F17",color:"#9AA3B4",border:"1px solid rgba(255,255,255,0.1)"}}>
          ⚖ Validated provisions{val?` (${val})`:""}
        </button>
        <div className="flex-1"/>
        <a href={`${API}/export/round1.csv`} title="Primary export — the 13-column validated-provisions CSV"
          className="flex items-center gap-2 rounded-lg px-4 py-1.5 text-sm font-semibold"
          style={{background:"#2563EB",color:"#fff",border:"1px solid #2563EB",textDecoration:"none"}}>
          <Download size={14}/>Export CSV{val!=null?` (${val})`:""}
        </a>
        <a href={`${API}/export/round1.json`} title="Supplementary JSON — richer metadata + provisions[] per law"
          className="flex items-center gap-2 rounded-lg px-3 py-1.5 text-sm font-semibold"
          style={{background:"#0B0F17",color:"#A78BFA",border:"1px solid #6D28D9",textDecoration:"none"}}>
          <Download size={14}/>JSON
        </a>
        <button onClick={()=>openPicker("clauses")} title="Choose which columns to export (clauses or validated provisions)"
          className="flex items-center gap-2 rounded-lg px-3 py-1.5 text-sm font-semibold"
          style={{background:"#0B0F17",color:"#C4CCD9",border:"1px solid rgba(255,255,255,0.1)"}}>
          <Settings size={14}/>Columns…
        </button>
        <button onClick={runBatch} disabled={batch?.running}
          className="flex items-center gap-2 rounded-lg px-4 py-1.5 text-sm font-semibold"
          style={{background:batch?.running?"#94A3B8":"#2563EB",color:"#fff",border:"none",cursor:batch?.running?"default":"pointer"}}>
          <Brain size={14}/>{batch?.running?`Extracting ${batch.processed}/${batch.total}…`:"Extract clauses (all sources)"}
        </button>
      </div>
      {batch?.error&&<p className="text-xs mb-3" style={{color:"#F87171"}}>{batch.error}</p>}
      {batch&&!batch.running&&batch.processed>0&&<p className="text-xs mb-3" style={{color:"#34D399"}}>✓ Extracted {batch.clauses} clauses from {batch.processed} sources.</p>}

      {/* Round-1 validated provisions (review) — the actual submission rows */}
      {showVal&&(
        <div className="space-y-2 mb-6">
          {vals.length===0&&(
            <div className="rounded-xl p-8 text-center" style={{background:"#0B0F17",border:"1px dashed rgba(255,255,255,0.1)"}}>
              <p className="text-sm" style={{color:"#94A3B8"}}>No validated provisions yet. Run the engine (<span style={{fontFamily:"JetBrains Mono, monospace"}}>server: npm run seed -- --fill</span>) to populate the Round-1 rows.</p>
            </div>
          )}
          {vals.map((v,i)=>{
            const flag=v.confidence!=null&&v.confidence<0.8;
            return (
              <div key={i} className="rounded-xl px-4 py-3" style={{background:"#0B0F17",border:`1px solid ${flag?"#FBBF24":"rgba(255,255,255,0.1)"}`}}>
                <div className="flex items-center gap-2 mb-1 flex-wrap">
                  <span className="text-xs font-bold uppercase tracking-wider px-1.5 py-0.5 rounded" style={{color:v.discoveryTag==="NEW"?"#B45309":"#2563EB",background:v.discoveryTag==="NEW"?"rgba(180,83,9,0.1)":"rgba(30,58,95,0.08)"}}>{v.discoveryTag==="NEW"?"NEW":"KNOWN"}</span>
                  <span className="text-sm font-semibold" style={{color:"#EEF1F7"}}>{v.economy}</span>
                  {v.indicatorId&&<span className="text-xs px-1.5 py-0.5 rounded-full" style={{background:"rgba(30,58,95,0.1)",color:"#60A5FA",fontFamily:"JetBrains Mono, monospace",fontWeight:700,fontSize:"9px"}}>{v.indicatorId}</span>}
                  {v.articleSection&&<span className="text-xs" style={{color:"#94A3B8",fontFamily:"JetBrains Mono, monospace"}}>{v.articleSection}</span>}
                  {v.confidence!=null&&<span className="text-xs" style={{color:flag?"#B45309":"#94A3B8",fontFamily:"JetBrains Mono, monospace"}}>{v.confidence.toFixed(2)}</span>}
                  {flag&&<span className="text-xs px-1.5 py-0.5 rounded-full" style={{background:"rgba(217,119,6,0.12)",color:"#FBBF24"}} title="Confidence < 0.80 — human review recommended">⚑ review</span>}
                  {v.dbRow&&<span className="text-xs" style={{color:"#CBD5E1"}}>{v.dbRow}</span>}
                  {v.sourceUrl&&<a href={v.sourceUrl} target="_blank" rel="noreferrer" className="ml-auto"><Link size={12} style={{color:"#94A3B8"}}/></a>}
                </div>
                <p className="text-sm font-semibold mb-0.5" style={{color:"#DCE2EC"}}>{v.lawName}{v.lawNumber?` · ${v.lawNumber}`:""}</p>
                {v.verbatim?(
                  <p className="text-xs leading-snug pl-2" style={{color:"#C4CCD9",fontFamily:"Georgia, serif",fontStyle:"italic",borderLeft:"2px solid rgba(255,255,255,0.1)"}}>&ldquo;{v.verbatim}&rdquo;</p>
                ):(
                  <p className="text-xs" style={{color:"#FBBF24"}}>⚑ Verbatim not populated — flagged for manual fetch (see Notes).</p>
                )}
                {v.mappingRationale&&<p className="text-xs mt-1" style={{color:"#9AA3B4"}}><span style={{fontWeight:600}}>Why:</span> {v.mappingRationale}</p>}
              </div>
            );
          })}
        </div>
      )}

      {/* clause list */}
      {!showVal&&<div className="space-y-2">
        {loading&&<p style={{color:"#9AA3B4",textAlign:"center",padding:"2rem"}}>Loading…</p>}
        {error&&<p style={{color:"#EF4444",textAlign:"center",padding:"2rem"}}>{error}</p>}
        {!loading&&!error&&clauses.length===0&&(
          <div className="rounded-xl p-8 text-center" style={{background:"#0B0F17",border:"1px dashed rgba(255,255,255,0.1)"}}>
            <FileText size={24} style={{color:"#CBD5E1",margin:"0 auto 10px"}}/>
            <p className="text-sm" style={{color:"#94A3B8"}}>No clauses extracted yet. Click &ldquo;Extract clauses (all sources)&rdquo; to populate the archive.</p>
          </div>
        )}
        {!loading&&!error&&reviewOnly&&clauses.length>0&&clauses.filter(c=>c.reviewNeeded).length===0&&(
          <div className="rounded-xl p-8 text-center" style={{background:"#0B0F17",border:"1px dashed rgba(255,255,255,0.1)"}}>
            <p className="text-sm" style={{color:"#34D399"}}>✓ No clauses need review — every extracted clause has confidence ≥ 0.80.</p>
          </div>
        )}
        {(reviewOnly?clauses.filter(c=>c.reviewNeeded):clauses).map((c,i)=>{
          const col=CLAUSE_TYPE_COLOR[c.type]||"#AEB6C6";
          return (
            <div key={i} className="rounded-xl px-4 py-3" style={{background:"#0B0F17",border:reviewOnly?"1px solid #FBBF24":"1px solid rgba(255,255,255,0.1)"}}>
              <div className="flex items-center gap-2 mb-1">
                <span className="text-xs font-bold uppercase tracking-wider px-1.5 py-0.5 rounded" style={{color:col,background:h2r(col,0.1)}}>{c.type}</span>
                <span className="text-sm font-semibold" style={{color:"#EEF1F7"}}>{c.instrument}</span>
                <span className="text-xs" style={{color:"#94A3B8"}}>{c.jurisdiction}</span>
                {c.level&&<span className="text-xs px-1.5 py-0.5 rounded" style={{background:"rgba(30,58,95,0.06)",color:"#AEB6C6"}}>{c.level}</span>}
                {c.lawNumber&&<span className="text-xs" style={{color:"#94A3B8",fontFamily:"JetBrains Mono, monospace"}}>{c.lawNumber}</span>}
                {c.citation&&<span className="text-xs" style={{color:"#94A3B8",fontFamily:"JetBrains Mono, monospace"}}>{c.citation}{c.locationReference?` · ${c.locationReference}`:""}</span>}
                {c.discoveryTag&&<span className="text-xs px-1.5 py-0.5 rounded-full" style={{background:"rgba(180,83,9,0.1)",color:"#FBBF24"}}>🔎 new find</span>}
                {c.reviewNeeded&&<span className="text-xs px-1.5 py-0.5 rounded-full" style={{background:"rgba(217,119,6,0.12)",color:"#FBBF24"}} title={`Low confidence (${c.confidence?.toFixed(2)}) — human review recommended`}>⚑ review{c.confidence!=null?` · ${c.confidence.toFixed(2)}`:""}</span>}
                {(()=>{const t=sourceTier(c.url);return t?(<span className="text-xs px-1.5 py-0.5 rounded-full" title={t==="primary"?"Official / primary source":"Secondary source — verify against an official publisher"} style={t==="primary"?{background:"rgba(4,120,87,0.1)",color:"#34D399"}:{background:"rgba(100,116,139,0.12)",color:"#9AA3B4"}}>{t==="primary"?"✓ primary":"secondary"}</span>):null;})()}
                <a href={c.url} target="_blank" rel="noreferrer" className="ml-auto"><Link size={12} style={{color:"#94A3B8"}}/></a>
              </div>
              {reviewOnly?(
                <div className="grid gap-3 mt-1" style={{gridTemplateColumns:"1fr 1fr"}}>
                  <div>
                    <p className="text-xs font-semibold mb-1" style={{color:"#FBBF24"}}>AI-extracted rule</p>
                    <p className="text-sm leading-relaxed" style={{color:"#DCE2EC"}}>{c.text}</p>
                    {c.mappingRationale&&<p className="text-xs mt-1" style={{color:"#9AA3B4"}}><span style={{fontWeight:600}}>Why:</span> {c.mappingRationale}</p>}
                  </div>
                  <div style={{borderLeft:"2px solid #FDE68A",paddingLeft:"0.75rem"}}>
                    <p className="text-xs font-semibold mb-1" style={{color:"#9AA3B4"}}>Source evidence {c.citation?`· ${c.citation}`:""}</p>
                    {c.sourceQuote
                      ? <p className="text-xs leading-snug" style={{color:"#C4CCD9",fontFamily:"Georgia, serif",fontStyle:"italic"}}>&ldquo;{c.sourceQuote}&rdquo;</p>
                      : <p className="text-xs" style={{color:"#94A3B8"}}>No verbatim quote captured — open the source to verify.</p>}
                    <a href={c.url} target="_blank" rel="noreferrer" className="text-xs inline-flex items-center gap-1 mt-1.5" style={{color:"#60A5FA"}}><Link size={11}/>Open source</a>
                  </div>
                </div>
              ):(<>
                <p className="text-sm leading-relaxed mb-1" style={{color:"#DCE2EC"}}>{c.text}</p>
                {c.sourceQuote&&<p className="text-xs leading-snug pl-2" style={{color:"#9AA3B4",fontFamily:"Georgia, serif",fontStyle:"italic",borderLeft:"2px solid rgba(255,255,255,0.1)"}}>&ldquo;{c.sourceQuote}&rdquo;</p>}
                {c.mappingRationale&&<p className="text-xs mt-1" style={{color:"#9AA3B4"}}><span style={{fontWeight:600}}>Why:</span> {c.mappingRationale}</p>}
              </>)}
              {((c.indicators&&c.indicators.length)||c.penalty)&&(
                <div className="flex flex-wrap items-center gap-1.5 mt-1.5">
                  {(c.indicators||[]).map((id:string,k:number)=>(<span key={id} className="text-xs px-1.5 py-0.5 rounded-full inline-flex items-center gap-1" style={{background:"rgba(30,58,95,0.1)",color:"#60A5FA",border:"1px solid rgba(30,58,95,0.22)"}}><span style={{fontFamily:"JetBrains Mono, monospace",fontWeight:700,fontSize:"9px"}}>{id}</span>{c.rdtii?.[k]?<span style={{opacity:0.75}}>{c.rdtii[k]}</span>:null}</span>))}
                  {c.penalty&&<span className="text-xs px-1.5 py-0.5 rounded-full" style={{background:"rgba(185,28,28,0.08)",color:"#F87171"}}>⚠ {c.penalty}</span>}
                </div>
              )}
            </div>
          );
        })}
      </div>}
      {pickerOpen&&(
        <ColumnPickerModal
          columnMeta={columnMeta}
          selectedCols={selectedCols}
          maxColumns={maxColumns}
          defaultColumns={defaultColumns}
          source={pickerSource}
          onSourceChange={setPickerSource}
          onToggle={toggleCol}
          onReset={()=>setSelectedCols(defaultColumns)}
          onClear={()=>setSelectedCols([])}
          onClose={()=>setPickerOpen(false)}
          csvUrl={customExportUrl("csv")}
          jsonUrl={customExportUrl("json")}
        />
      )}
    </div>
  );
}
