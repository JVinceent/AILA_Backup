import React from "react";
import { Database, Settings, Brain, Link, FileText, Download } from "lucide-react";
import { ColumnPickerModal } from "../components/ColumnPickerModal";
import { h2r } from "../lib/colors";
import { sourceTier } from "../lib/format";
import { API_BASE } from "../lib/api";

export const CLAUSE_TYPE_COLOR: Record<string,string> = {
  obligation:"var(--c-2563eb-text)", restriction:"var(--c-b91c1c-text)", exception:"var(--c-b45309-text)",
  penalty:"var(--c-7c2d12-text)", right:"var(--c-047857-text)", definition:"var(--c-aeb6c6-text)",
};

export function MemoryLayer({ initialJurisdiction = "" }: { initialJurisdiction?: string } = {}) {
  const API = API_BASE;
  const [health,setHealth]=React.useState<any>(null);
  const [clauses,setClauses]=React.useState<any[]>([]);
  const [loading,setLoading]=React.useState(true);
  const [error,setError]=React.useState<string|null>(null);
  const [jur,setJur]=React.useState(initialJurisdiction);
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
          <Database size={18} style={{color:"var(--c-c4ccd9-text)"}}/>
          <h1 className="text-xl font-semibold" style={{color:"var(--c-eef1f7-text)"}}>Document Archive</h1>
        </div>
        <div className="flex gap-2 text-xs">
          {[{l:"Sources",v:health?.sources},{l:"Text chunks",v:health?.chunks},{l:"Clauses",v:health?.clauses}].map(s=>(
            <div key={s.l} className="text-center px-3 py-1.5 rounded-lg" style={{background:"var(--c-1e3a5f-080-bg)",border:"1px solid var(--c-1e3a5f-180-border)"}}>
              <div className="font-bold" style={{color:"var(--c-60a5fa-text)",fontFamily:"JetBrains Mono, monospace"}}>{s.v??"—"}</div>
              <div style={{color:"var(--c-9aa3b4-text)"}}>{s.l}</div>
            </div>
          ))}
        </div>
      </div>
      <p className="text-sm mb-5" style={{color:"var(--c-9aa3b4-text)"}}>Structured regulatory atoms extracted from the live corpus — each with its type, citation, and verbatim source evidence.</p>

      {/* controls */}
      <div className="flex items-center gap-2 mb-4 flex-wrap">
        <select value={jur} onChange={e=>setJur(e.target.value)} className="rounded-lg px-3 py-1.5 text-sm outline-none" style={{border:"1px solid var(--c-ffffff-100-border)",color:"var(--c-c4ccd9-text)",background:"var(--c-0b0f17-bg)"}}>
          <option value="">All jurisdictions</option>
          {jurisdictions.map(j=><option key={j} value={j}>{j}</option>)}
        </select>
        <select value={ctype} onChange={e=>setCtype(e.target.value)} className="rounded-lg px-3 py-1.5 text-sm outline-none" style={{border:"1px solid var(--c-ffffff-100-border)",color:"var(--c-c4ccd9-text)",background:"var(--c-0b0f17-bg)"}}>
          <option value="">All types</option>
          {types.map(t=><option key={t} value={t}>{t}</option>)}
        </select>
        <button onClick={()=>setReviewOnly(v=>!v)} title="Show only low-confidence clauses (confidence < 0.80) for human review"
          className="flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-medium"
          style={reviewOnly?{background:"var(--c-d97706-120-bg)",color:"var(--c-fbbf24-text)",border:"1px solid var(--c-b45309-border)"}:{background:"var(--c-0b0f17-bg)",color:"var(--c-9aa3b4-text)",border:"1px solid var(--c-ffffff-100-border)"}}>
          ⚑ Needs review{clauses.filter(c=>c.reviewNeeded).length?` (${clauses.filter(c=>c.reviewNeeded).length})`:""}
        </button>
        <button onClick={()=>setShowVal(v=>!v)} title="Validated legal provisions — with confidence < 0.80 auto-flagged for review"
          className="flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-medium"
          style={showVal?{background:"var(--c-1e3a5f-100-bg)",color:"var(--c-60a5fa-text)",border:"1px solid var(--c-2563eb-border)"}:{background:"var(--c-0b0f17-bg)",color:"var(--c-9aa3b4-text)",border:"1px solid var(--c-ffffff-100-border)"}}>
          ⚖ Validated provisions{val?` (${val})`:""}
        </button>
        <div className="flex-1"/>
        <a href={`${API}/export/round1.csv`} title="Primary export — the 13-column validated-provisions CSV"
          className="flex items-center gap-2 rounded-lg px-4 py-1.5 text-sm font-semibold"
          style={{background:"var(--c-2563eb-bg)",color:"var(--c-ffffff-on)",border:"1px solid var(--c-2563eb-border)",textDecoration:"none"}}>
          <Download size={14}/>Export CSV{val!=null?` (${val})`:""}
        </a>
        <a href={`${API}/export/round1.json`} title="Supplementary JSON — richer metadata + provisions[] per law"
          className="flex items-center gap-2 rounded-lg px-3 py-1.5 text-sm font-semibold"
          style={{background:"var(--c-0b0f17-bg)",color:"var(--c-a78bfa-text)",border:"1px solid var(--c-6d28d9-border)",textDecoration:"none"}}>
          <Download size={14}/>JSON
        </a>
        <button onClick={()=>openPicker("clauses")} title="Choose which columns to export (clauses or validated provisions)"
          className="flex items-center gap-2 rounded-lg px-3 py-1.5 text-sm font-semibold"
          style={{background:"var(--c-0b0f17-bg)",color:"var(--c-c4ccd9-text)",border:"1px solid var(--c-ffffff-100-border)"}}>
          <Settings size={14}/>Columns…
        </button>
        <button onClick={runBatch} disabled={batch?.running}
          className="flex items-center gap-2 rounded-lg px-4 py-1.5 text-sm font-semibold"
          style={{background:batch?.running?"var(--c-94a3b8-bg)":"var(--c-2563eb-bg)",color:"var(--c-ffffff-on)",border:"none",cursor:batch?.running?"default":"pointer"}}>
          <Brain size={14}/>{batch?.running?`Extracting ${batch.processed}/${batch.total}…`:"Extract clauses (all sources)"}
        </button>
      </div>
      {batch?.error&&<p className="text-xs mb-3" style={{color:"var(--c-f87171-text)"}}>{batch.error}</p>}
      {batch&&!batch.running&&batch.processed>0&&<p className="text-xs mb-3" style={{color:"var(--c-34d399-text)"}}>✓ Extracted {batch.clauses} clauses from {batch.processed} sources.</p>}

      {/* Round-1 validated provisions (review) — the actual submission rows */}
      {showVal&&(
        <div className="space-y-2 mb-6">
          {vals.length===0&&(
            <div className="rounded-xl p-8 text-center" style={{background:"var(--c-0b0f17-bg)",border:"1px dashed var(--c-ffffff-100-border)"}}>
              <p className="text-sm" style={{color:"var(--c-94a3b8-text)"}}>No validated provisions yet. Run the engine (<span style={{fontFamily:"JetBrains Mono, monospace"}}>server: npm run seed -- --fill</span>) to populate the Round-1 rows.</p>
            </div>
          )}
          {vals.map((v,i)=>{
            const flag=v.confidence!=null&&v.confidence<0.8;
            return (
              <div key={i} className="rounded-xl px-4 py-3" style={{background:"var(--c-0b0f17-bg)",border:`1px solid ${flag?"var(--c-fbbf24-border)":"var(--c-ffffff-100-border)"}`}}>
                <div className="flex items-center gap-2 mb-1 flex-wrap">
                  <span className="text-xs font-bold uppercase tracking-wider px-1.5 py-0.5 rounded" style={{color:v.discoveryTag==="NEW"?"var(--c-b45309-text)":"var(--c-2563eb-text)",background:v.discoveryTag==="NEW"?"var(--c-b45309-100-bg)":"var(--c-1e3a5f-080-bg)"}}>{v.discoveryTag==="NEW"?"NEW":"KNOWN"}</span>
                  <span className="text-sm font-semibold" style={{color:"var(--c-eef1f7-text)"}}>{v.economy}</span>
                  {v.indicatorId&&<span className="text-xs px-1.5 py-0.5 rounded-full" style={{background:"var(--c-1e3a5f-100-bg)",color:"var(--c-60a5fa-text)",fontFamily:"JetBrains Mono, monospace",fontWeight:700,fontSize:"9px"}}>{v.indicatorId}</span>}
                  {v.articleSection&&<span className="text-xs" style={{color:"var(--c-94a3b8-text)",fontFamily:"JetBrains Mono, monospace"}}>{v.articleSection}</span>}
                  {v.confidence!=null&&<span className="text-xs" style={{color:flag?"var(--c-b45309-text)":"var(--c-94a3b8-text)",fontFamily:"JetBrains Mono, monospace"}}>{v.confidence.toFixed(2)}</span>}
                  {flag&&<span className="text-xs px-1.5 py-0.5 rounded-full" style={{background:"var(--c-d97706-120-bg)",color:"var(--c-fbbf24-text)"}} title="Confidence < 0.80 — human review recommended">⚑ review</span>}
                  {v.dbRow&&<span className="text-xs" style={{color:"var(--c-cbd5e1-text)"}}>{v.dbRow}</span>}
                  {v.sourceUrl&&<a href={v.sourceUrl} target="_blank" rel="noreferrer" className="ml-auto"><Link size={12} style={{color:"var(--c-94a3b8-text)"}}/></a>}
                </div>
                <p className="text-sm font-semibold mb-0.5" style={{color:"var(--c-dce2ec-text)"}}>{v.lawName}{v.lawNumber?` · ${v.lawNumber}`:""}</p>
                {v.verbatim?(
                  <p className="text-xs leading-snug pl-2" style={{color:"var(--c-c4ccd9-text)",fontFamily:"Georgia, serif",fontStyle:"italic",borderLeft:"2px solid var(--c-ffffff-100-border)"}}>&ldquo;{v.verbatim}&rdquo;</p>
                ):(
                  <p className="text-xs" style={{color:"var(--c-fbbf24-text)"}}>⚑ Verbatim not populated — flagged for manual fetch (see Notes).</p>
                )}
                {v.mappingRationale&&<p className="text-xs mt-1" style={{color:"var(--c-9aa3b4-text)"}}><span style={{fontWeight:600}}>Why:</span> {v.mappingRationale}</p>}
              </div>
            );
          })}
        </div>
      )}

      {/* clause list */}
      {!showVal&&<div className="space-y-2">
        {loading&&<p style={{color:"var(--c-9aa3b4-text)",textAlign:"center",padding:"2rem"}}>Loading…</p>}
        {error&&<p style={{color:"var(--c-ef4444-text)",textAlign:"center",padding:"2rem"}}>{error}</p>}
        {!loading&&!error&&clauses.length===0&&(
          <div className="rounded-xl p-8 text-center" style={{background:"var(--c-0b0f17-bg)",border:"1px dashed var(--c-ffffff-100-border)"}}>
            <FileText size={24} style={{color:"var(--c-cbd5e1-text)",margin:"0 auto 10px"}}/>
            <p className="text-sm" style={{color:"var(--c-94a3b8-text)"}}>No clauses extracted yet. Click &ldquo;Extract clauses (all sources)&rdquo; to populate the archive.</p>
          </div>
        )}
        {!loading&&!error&&reviewOnly&&clauses.length>0&&clauses.filter(c=>c.reviewNeeded).length===0&&(
          <div className="rounded-xl p-8 text-center" style={{background:"var(--c-0b0f17-bg)",border:"1px dashed var(--c-ffffff-100-border)"}}>
            <p className="text-sm" style={{color:"var(--c-34d399-text)"}}>✓ No clauses need review — every extracted clause has confidence ≥ 0.80.</p>
          </div>
        )}
        {(reviewOnly?clauses.filter(c=>c.reviewNeeded):clauses).map((c,i)=>{
          const col=CLAUSE_TYPE_COLOR[c.type]||"var(--c-aeb6c6-text)";
          return (
            <div key={i} className="rounded-xl px-4 py-3" style={{background:"var(--c-0b0f17-bg)",border:reviewOnly?"1px solid var(--c-fbbf24-border)":"1px solid var(--c-ffffff-100-border)"}}>
              <div className="flex items-center gap-2 mb-1">
                <span className="text-xs font-bold uppercase tracking-wider px-1.5 py-0.5 rounded" style={{color:col,background:h2r(col,0.1)}}>{c.type}</span>
                <span className="text-sm font-semibold" style={{color:"var(--c-eef1f7-text)"}}>{c.instrument}</span>
                <span className="text-xs" style={{color:"var(--c-94a3b8-text)"}}>{c.jurisdiction}</span>
                {c.level&&<span className="text-xs px-1.5 py-0.5 rounded" style={{background:"var(--c-1e3a5f-060-bg)",color:"var(--c-aeb6c6-text)"}}>{c.level}</span>}
                {c.lawNumber&&<span className="text-xs" style={{color:"var(--c-94a3b8-text)",fontFamily:"JetBrains Mono, monospace"}}>{c.lawNumber}</span>}
                {c.citation&&<span className="text-xs" style={{color:"var(--c-94a3b8-text)",fontFamily:"JetBrains Mono, monospace"}}>{c.citation}{c.locationReference?` · ${c.locationReference}`:""}</span>}
                {c.discoveryTag&&<span className="text-xs px-1.5 py-0.5 rounded-full" style={{background:"var(--c-b45309-100-bg)",color:"var(--c-fbbf24-text)"}}>🔎 new find</span>}
                {c.reviewNeeded&&<span className="text-xs px-1.5 py-0.5 rounded-full" style={{background:"var(--c-d97706-120-bg)",color:"var(--c-fbbf24-text)"}} title={`Low confidence (${c.confidence?.toFixed(2)}) — human review recommended`}>⚑ review{c.confidence!=null?` · ${c.confidence.toFixed(2)}`:""}</span>}
                {(()=>{const t=sourceTier(c.url);return t?(<span className="text-xs px-1.5 py-0.5 rounded-full" title={t==="primary"?"Official / primary source":"Secondary source — verify against an official publisher"} style={t==="primary"?{background:"var(--c-047857-100-bg)",color:"var(--c-34d399-text)"}:{background:"var(--c-64748b-120-bg)",color:"var(--c-9aa3b4-text)"}}>{t==="primary"?"✓ primary":"secondary"}</span>):null;})()}
                <a href={c.url} target="_blank" rel="noreferrer" className="ml-auto"><Link size={12} style={{color:"var(--c-94a3b8-text)"}}/></a>
              </div>
              {reviewOnly?(
                <div className="grid gap-3 mt-1" style={{gridTemplateColumns:"1fr 1fr"}}>
                  <div>
                    <p className="text-xs font-semibold mb-1" style={{color:"var(--c-fbbf24-text)"}}>AI-extracted rule</p>
                    <p className="text-sm leading-relaxed" style={{color:"var(--c-dce2ec-text)"}}>{c.text}</p>
                    {c.mappingRationale&&<p className="text-xs mt-1" style={{color:"var(--c-9aa3b4-text)"}}><span style={{fontWeight:600}}>Why:</span> {c.mappingRationale}</p>}
                  </div>
                  <div style={{borderLeft:"2px solid var(--c-fde68a-border)",paddingLeft:"0.75rem"}}>
                    <p className="text-xs font-semibold mb-1" style={{color:"var(--c-9aa3b4-text)"}}>Source evidence {c.citation?`· ${c.citation}`:""}</p>
                    {c.sourceQuote
                      ? <p className="text-xs leading-snug" style={{color:"var(--c-c4ccd9-text)",fontFamily:"Georgia, serif",fontStyle:"italic"}}>&ldquo;{c.sourceQuote}&rdquo;</p>
                      : <p className="text-xs" style={{color:"var(--c-94a3b8-text)"}}>No verbatim quote captured — open the source to verify.</p>}
                    <a href={c.url} target="_blank" rel="noreferrer" className="text-xs inline-flex items-center gap-1 mt-1.5" style={{color:"var(--c-60a5fa-text)"}}><Link size={11}/>Open source</a>
                  </div>
                </div>
              ):(<>
                <p className="text-sm leading-relaxed mb-1" style={{color:"var(--c-dce2ec-text)"}}>{c.text}</p>
                {c.sourceQuote&&<p className="text-xs leading-snug pl-2" style={{color:"var(--c-9aa3b4-text)",fontFamily:"Georgia, serif",fontStyle:"italic",borderLeft:"2px solid var(--c-ffffff-100-border)"}}>&ldquo;{c.sourceQuote}&rdquo;</p>}
                {c.mappingRationale&&<p className="text-xs mt-1" style={{color:"var(--c-9aa3b4-text)"}}><span style={{fontWeight:600}}>Why:</span> {c.mappingRationale}</p>}
              </>)}
              {((c.indicators&&c.indicators.length)||c.penalty)&&(
                <div className="flex flex-wrap items-center gap-1.5 mt-1.5">
                  {(c.indicators||[]).map((id:string,k:number)=>(<span key={id} className="text-xs px-1.5 py-0.5 rounded-full inline-flex items-center gap-1" style={{background:"var(--c-1e3a5f-100-bg)",color:"var(--c-60a5fa-text)",border:"1px solid var(--c-1e3a5f-220-border)"}}><span style={{fontFamily:"JetBrains Mono, monospace",fontWeight:700,fontSize:"9px"}}>{id}</span>{c.rdtii?.[k]?<span style={{opacity:0.75}}>{c.rdtii[k]}</span>:null}</span>))}
                  {c.penalty&&<span className="text-xs px-1.5 py-0.5 rounded-full" style={{background:"var(--c-b91c1c-080-bg)",color:"var(--c-f87171-text)"}}>⚠ {c.penalty}</span>}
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
