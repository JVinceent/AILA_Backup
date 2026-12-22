import { useState, useEffect } from "react";
import { Globe } from "lucide-react";
import { flagFor } from "../lib/format";

export function CountriesView() {
  const base=(import.meta as any).env?.VITE_AILA_API_BASE_URL?.trim();
  const [countries,setCountries]=useState<any[]>([]);
  useEffect(()=>{ if(base) fetch(`${base}/countries`).then(r=>r.json()).then(d=>setCountries(Array.isArray(d?.countries)?d.countries:[])).catch(()=>{}); },[base]);
  const maxReg=Math.max(1,...countries.map(c=>c.regulations));
  return (
    <div className="max-w-6xl mx-auto px-6 py-8">
      <div className="flex items-center gap-3 mb-6">
        <Globe size={18} style={{color:"#60A5FA"}}/>
        <h1 className="text-xl font-semibold" style={{color:"#EEF1F7"}}>Jurisdiction Overview</h1>
        <span className="text-xs" style={{color:"#94A3B8"}}>{countries.length} economies · live corpus</span>
      </div>
      {countries.length===0&&<p className="text-sm" style={{color:"#94A3B8"}}>Loading jurisdictions…</p>}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {countries.map((c)=>{
          const coverage=Math.round((c.regulations/maxReg)*100);  // relative corpus coverage
          return (
            <div key={c.country} className="rounded-xl p-4 transition-all"
              style={{background:"#0B0F17",border:"1px solid rgba(255,255,255,0.1)"}}>
              <div className="flex items-center gap-3 mb-3">
                <span className="text-3xl">{flagFor(c.country)}</span>
                <div className="min-w-0">
                  <h3 className="font-semibold text-sm truncate" style={{color:"#EEF1F7"}}>{c.country}</h3>
                  <p className="text-xs" style={{color:"#9AA3B4"}}>{c.region} · {c.regulations} sources</p>
                </div>
                <div className="ml-auto text-right">
                  <div className="text-lg font-bold" style={{color:"#60A5FA",fontFamily:"JetBrains Mono, monospace"}}>{coverage}%</div>
                  <div className="text-xs" style={{color:"#9AA3B4"}}>coverage</div>
                </div>
              </div>
              <div className="h-1 rounded-full overflow-hidden mb-3" style={{background:"rgba(255,255,255,0.09)"}}>
                <div className="h-full rounded-full" style={{width:`${coverage}%`,background:"#2563EB"}}/>
              </div>
              <div className="grid grid-cols-3 gap-2">
                {[{l:"Sources",v:c.regulations},{l:"Clauses",v:c.clauses},{l:"Validated",v:c.validations}].map(s=>(
                  <div key={s.l} className="text-center">
                    <div className="text-sm font-bold" style={{color:"#94A3B8",fontFamily:"JetBrains Mono, monospace"}}>{s.v}</div>
                    <div className="text-xs" style={{color:"#9AA3B4"}}>{s.l}</div>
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
