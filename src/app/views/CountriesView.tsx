import { useState, useEffect } from "react";
import { Globe } from "lucide-react";
import { flagFor } from "../lib/format";
import { API_BASE } from "../lib/api";

export function CountriesView() {
  const base=API_BASE;
  const [countries,setCountries]=useState<any[]>([]);
  useEffect(()=>{ if(base) fetch(`${base}/countries`).then(r=>r.json()).then(d=>setCountries(Array.isArray(d?.countries)?d.countries:[])).catch(()=>{}); },[base]);
  const maxReg=Math.max(1,...countries.map(c=>c.regulations));
  return (
    <div className="max-w-6xl mx-auto px-6 py-8">
      <div className="flex items-center gap-3 mb-6">
        <Globe size={18} style={{color:"var(--c-60a5fa-text)"}}/>
        <h1 className="text-xl font-semibold" style={{color:"var(--c-eef1f7-text)"}}>Jurisdiction Overview</h1>
        <span className="text-xs" style={{color:"var(--c-94a3b8-text)"}}>{countries.length} economies · live corpus</span>
      </div>
      {countries.length===0&&<p className="text-sm" style={{color:"var(--c-94a3b8-text)"}}>Loading jurisdictions…</p>}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {countries.map((c)=>{
          const coverage=Math.round((c.regulations/maxReg)*100);  // relative corpus coverage
          return (
            <div key={c.country} className="rounded-xl p-4 transition-all"
              style={{background:"var(--c-0b0f17-bg)",border:"1px solid var(--c-ffffff-100-border)"}}>
              <div className="flex items-center gap-3 mb-3">
                <span className="text-3xl">{flagFor(c.country)}</span>
                <div className="min-w-0">
                  <h3 className="font-semibold text-sm truncate" style={{color:"var(--c-eef1f7-text)"}}>{c.country}</h3>
                  <p className="text-xs" style={{color:"var(--c-9aa3b4-text)"}}>{c.region} · {c.regulations} sources</p>
                </div>
                <div className="ml-auto text-right">
                  <div className="text-lg font-bold" style={{color:"var(--c-60a5fa-text)",fontFamily:"JetBrains Mono, monospace"}}>{coverage}%</div>
                  <div className="text-xs" style={{color:"var(--c-9aa3b4-text)"}}>coverage</div>
                </div>
              </div>
              <div className="h-1 rounded-full overflow-hidden mb-3" style={{background:"var(--c-ffffff-090-bg)"}}>
                <div className="h-full rounded-full" style={{width:`${coverage}%`,background:"var(--c-2563eb-bg)"}}/>
              </div>
              <div className="grid grid-cols-3 gap-2">
                {[{l:"Sources",v:c.regulations},{l:"Clauses",v:c.clauses},{l:"Validated",v:c.validations}].map(s=>(
                  <div key={s.l} className="text-center">
                    <div className="text-sm font-bold" style={{color:"var(--c-94a3b8-text)",fontFamily:"JetBrains Mono, monospace"}}>{s.v}</div>
                    <div className="text-xs" style={{color:"var(--c-9aa3b4-text)"}}>{s.l}</div>
                  </div>
                ))}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
