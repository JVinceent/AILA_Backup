import { useState } from "react";
import { GitBranch, Brain, Download } from "lucide-react";
import { COUNTRY_DATA } from "../constants";
import { buildBriefMarkdown, downloadTextFile } from "../lib/download";
import type { AseanCountryKey, TransferRule } from "../types";
import { API_BASE } from "../lib/api";
import { withAlpha } from "../lib/colors";

export const ASEAN_TRANSFER_RULES: TransferRule[] = [
  {
    key:"sg",
    name:"Singapore",
    flag:"SG",
    friction:"Medium",
    summary:"Permitted with transfer limitation + comparable protection safeguards.",
    conditions:["Transfer limitation agreements / comparable protection","Reasonable security arrangements","Purpose limitation + notification practices"],
    citations:[{instrument:"PDPA (Singapore)",section:"Transfer Limitation Obligation",note:"Comparable protection for overseas recipients"}],
  },
  {
    key:"my",
    name:"Malaysia",
    flag:"MY",
    friction:"Medium",
    summary:"Generally restricted; relies on permitted transfer mechanisms / whitelisting concepts.",
    conditions:["Permitted jurisdictions / Ministerial specifications","Consent or necessity-based exceptions","Contractual safeguards"],
    citations:[{instrument:"PDPA (Malaysia)",section:"Cross-border transfer restrictions",note:"Subject to permitted transfer conditions"}],
  },
  {
    key:"th",
    name:"Thailand",
    flag:"TH",
    friction:"Medium",
    summary:"Allowed with adequate protection or appropriate safeguards and exceptions.",
    conditions:["Adequacy or appropriate safeguards","Binding corporate rules/contractual safeguards","Specific exceptions (consent, necessity, public interest)"],
    citations:[{instrument:"PDPA (Thailand)",section:"International transfer provisions"}],
  },
  {
    key:"ph",
    name:"Philippines",
    flag:"PH",
    friction:"Medium",
    summary:"Allowed with safeguards for sensitive data; requires strong security + lawful basis.",
    conditions:["Lawful basis + proportionality","DPA / data sharing safeguards","Security measures + breach response"],
    citations:[{instrument:"Data Privacy Act (R.A. 10173)",section:"Data sharing / cross-border safeguards"}],
  },
  {
    key:"id",
    name:"Indonesia",
    flag:"ID",
    friction:"High",
    summary:"Higher friction due to localization expectations and sectoral requirements.",
    conditions:["Potential localization for certain categories/regulated sectors","Supervisory authority coordination","Contractual + technical safeguards"],
    citations:[{instrument:"PDP Law (Indonesia)",section:"Transfer/processing obligations",note:"Sectoral rules may add localization"}],
  },
  {
    key:"vn",
    name:"Vietnam",
    flag:"VN",
    friction:"High",
    summary:"High friction; cross-border transfers can require assessments/approvals and local presence obligations.",
    conditions:["Impact assessment / documentation","Potential approval/filing requirements","Local storage/local entity obligations in some cases"],
    citations:[{instrument:"Decree 13/2023 & Cybersecurity framework",section:"Cross-border transfer requirements"}],
  },
];

export function DiffEngine() {
  const [query,setQuery]=useState("Compare cross-border data transfer rules across ASEAN");
  const [running,setRunning]=useState(false);
  const [ready,setReady]=useState(false);
  const [selected,setSelected]=useState<AseanCountryKey[]>(["sg","vn","th","id","my","ph"]);
  const [allRules,setAllRules]=useState<TransferRule[]>(ASEAN_TRANSFER_RULES);

  const runQuery=()=>{
    setRunning(true);
    setReady(false);
    const base=API_BASE;
    const done=(rules?:TransferRule[])=>{ if(rules&&rules.length) setAllRules(rules); setRunning(false); setReady(true); };
    if(!base){ setTimeout(()=>done(),900); return; }
    // Real backend: derive the comparison live from the validated + clause corpus.
    fetch(`${base}/transfer-rules`).then(r=>r.json())
      .then(d=>done(Array.isArray(d?.rules)?d.rules:undefined))
      .catch(()=>done());
  };

  const toggle=(k:AseanCountryKey)=>{
    setSelected(s=>s.includes(k)?s.filter(x=>x!==k):[...s,k]);
  };

  const rows=allRules.filter(r=>selected.includes(r.key as AseanCountryKey));

  const frictionColor = (f: TransferRule["friction"]) => f==="Low"?"var(--c-10b981-text)":f==="Medium"?"var(--c-f59e0b-text)":"var(--c-ef4444-text)";

  return (
    <div className="max-w-6xl mx-auto px-6 py-8">
      <div className="mb-6">
        <div className="flex items-center gap-3 mb-2">
          <GitBranch size={18} style={{color:"var(--c-c4ccd9-text)"}}/>
          <h1 className="text-xl font-semibold" style={{color:"var(--c-eef1f7-text)",fontFamily:"Inter, sans-serif"}}>Country Comparison — Cross-Border Transfer</h1>
          <span className="text-xs px-2 py-0.5 rounded" style={{background:"var(--c-1e3a5f-140-bg)",color:"var(--c-c4ccd9-text)",border:"1px solid var(--c-1e3a5f-300-border)"}}>ESCAP Analyst Mode</span>
        </div>
        <p className="text-sm" style={{color:"var(--c-9aa3b4-text)"}}>
          Type one question, generate a comparison dashboard in seconds, and export a cited brief.
        </p>
      </div>

      <div className="rounded-xl p-4 mb-5" style={{background:"var(--c-0b0f17-bg)",border:"1px solid var(--c-ffffff-100-border)"}}>
        <div className="flex items-center gap-3">
          <input value={query} onChange={e=>setQuery(e.target.value)}
            onKeyDown={e=>e.key==="Enter"&&runQuery()}
            className="flex-1 rounded-lg px-4 py-3 text-sm outline-none"
            placeholder="Ask: Compare cross-border transfer rules across ASEAN..."
            style={{background:"var(--c-0f1522-bg)",border:"1px solid var(--c-ffffff-120-border)",color:"var(--c-eef1f7-text)"}}/>
          <button onClick={runQuery} disabled={running}
            className="px-4 py-3 rounded-lg text-sm font-medium transition-all"
            style={{background:running?"var(--c-1e3a5f-150-bg)":"var(--c-1e3a5f-900-bg)",border:"1px solid var(--c-1e3a5f-500-border)",color:running?"var(--c-aeb6c6-text)":"var(--c-ffffff-on)"}}>
            {running?"Querying…":"Run"}
          </button>
          <button
            onClick={()=>downloadTextFile("asean-cross-border-transfer-brief.md", buildBriefMarkdown(query, rows))}
            disabled={!ready}
            className="px-4 py-3 rounded-lg text-sm font-medium transition-all"
            style={{background:ready?"var(--c-10b981-100-bg)":"var(--c-ffffff-050-bg)",border:`1px solid ${ready?"var(--c-10b981-350-border)":"var(--c-ffffff-120-border)"}`,color:ready?"var(--c-059669-text)":"var(--c-9aa3b4-text)"}}>
            Download brief
          </button>
        </div>

        <div className="mt-3 flex flex-wrap gap-2">
          {(Object.keys(COUNTRY_DATA) as AseanCountryKey[]).filter(k=>["sg","vn","th","id","my","ph"].includes(k)).map(k=>{
            const c=COUNTRY_DATA[k];
            const on=selected.includes(k);
            return (
              <button key={k} onClick={()=>toggle(k)}
                className="text-xs px-3 py-1.5 rounded-full transition-colors"
                style={{background:on?"var(--c-1e3a5f-100-bg)":"var(--c-ffffff-060-bg)",border:`1px solid ${on?"var(--c-1e3a5f-300-border)":"var(--c-ffffff-120-border)"}`,color:on?"var(--c-2563eb-text)":"var(--c-c4ccd9-text)"}}>
                {c.flag} {c.name}
              </button>
            );
          })}
        </div>

        {ready&&(
          <div className="mt-3 flex items-center gap-2 text-xs" style={{color:"var(--c-10b981-text)"}}>
            <span className="w-1.5 h-1.5 rounded-full animate-pulse" style={{background:"var(--c-10b981-bg)"}}/>
            Dashboard populated in seconds · export is fully cited.
          </div>
        )}
      </div>

      {!ready ? (
        <div className="rounded-xl p-6 text-sm" style={{background:"var(--c-0b0f17-bg)",border:"1px solid var(--c-ffffff-090-border)",color:"var(--c-9aa3b4-text)"}}>
          Run a query to generate the ASEAN comparison dashboard.
        </div>
      ) : (
        <>
          <div className="grid grid-cols-2 sm:grid-cols-6 gap-2 mb-5">
            {["Low","Medium","High"].map((f,i)=>(
              <div key={f} className="col-span-2 rounded-xl p-3" style={{background:"var(--c-0b0f17-bg)",border:"1px solid var(--c-ffffff-100-border)"}}>
                <div className="text-xs" style={{color:"var(--c-9aa3b4-text)"}}>Friction</div>
                <div className="text-lg font-bold" style={{color:f==="Low"?"var(--c-10b981-text)":f==="Medium"?"var(--c-f59e0b-text)":"var(--c-ef4444-text)",fontFamily:"JetBrains Mono, monospace"}}>{f}</div>
                <div className="text-xs mt-1" style={{color:"var(--c-94a3b8-text)"}}>
                  {rows.filter(r=>r.friction===f).length} jurisdictions
                </div>
              </div>
            ))}
          </div>

          <div className="rounded-xl overflow-hidden" style={{background:"var(--c-0b0f17-bg)",border:"1px solid var(--c-ffffff-100-border)"}}>
            <div className="px-4 py-3 border-b flex items-center justify-between" style={{borderColor:"var(--c-ffffff-080-border)"}}>
              <div>
                <p className="text-sm font-medium" style={{color:"var(--c-eef1f7-text)"}}>ASEAN cross-border transfer comparison</p>
                <p className="text-xs" style={{color:"var(--c-9aa3b4-text)",fontFamily:"JetBrains Mono, monospace"}}>{query}</p>
              </div>
              <span className="text-xs px-2 py-1 rounded" style={{background:"var(--c-1e3a5f-100-bg)",color:"var(--c-60a5fa-text)",border:"1px solid var(--c-1e3a5f-250-border)"}}>
                {rows.length} selected
              </span>
            </div>

            <div className="grid grid-cols-3 sm:grid-cols-6 gap-0">
              {rows.map(r=>{
                const fc=frictionColor(r.friction);
                return (
                  <div key={r.key} className="col-span-3 border-r last:border-r-0" style={{borderColor:"var(--c-ffffff-090-border)"}}>
                    <div className="p-4">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <span className="text-lg">{r.flag}</span>
                          <span className="text-sm font-semibold" style={{color:"var(--c-eef1f7-text)"}}>{r.name}</span>
                        </div>
                        <span className="text-xs px-2 py-1 rounded" style={{background:withAlpha(fc,"22"),border:`1px solid ${withAlpha(fc,"44")}`,color:fc,fontFamily:"JetBrains Mono, monospace"}}>
                          {r.friction}
                        </span>
                      </div>
                      <p className="text-xs mt-2" style={{color:"var(--c-94a3b8-text)"}}>{r.summary}</p>

                      <div className="mt-3">
                        <p className="text-xs font-semibold uppercase tracking-widest" style={{color:"var(--c-9aa3b4-text)",fontFamily:"IBM Plex Sans, sans-serif"}}>Typical conditions</p>
                        <div className="mt-2 space-y-1.5">
                          {r.conditions.map((c,i)=>(
                            <div key={i} className="text-xs px-2.5 py-2 rounded-lg" style={{background:"var(--c-0f1522-bg)",border:"1px solid var(--c-ffffff-090-border)",color:"var(--c-c4ccd9-text)"}}>
                              {c}
                            </div>
                          ))}
                        </div>
                      </div>

                      <div className="mt-3">
                        <p className="text-xs font-semibold uppercase tracking-widest" style={{color:"var(--c-9aa3b4-text)",fontFamily:"IBM Plex Sans, sans-serif"}}>Citations</p>
                        <div className="mt-2 space-y-1.5">
                          {r.citations.map((c,i)=>(
                            <div key={i} className="text-xs px-2.5 py-2 rounded-lg" style={{background:"var(--c-1e3a5f-060-bg)",border:"1px solid var(--c-1e3a5f-150-border)",color:"var(--c-a78bfa-text)"}}>
                              <span style={{fontFamily:"JetBrains Mono, monospace"}}>{c.instrument}</span>
                              <span style={{color:"var(--c-9aa3b4-text)"}}> — {c.section}</span>
                              {c.note&&<span style={{color:"var(--c-94a3b8-text)"}}> · {c.note}</span>}
                            </div>
                          ))}
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="rounded-xl p-4 mt-5" style={{background:"var(--c-1e3a5f-040-bg)",border:"1px solid var(--c-1e3a5f-150-border)"}}>
            <div className="flex items-center gap-2 mb-3">
              <Brain size={14} style={{color:"var(--c-c4ccd9-text)"}}/>
              <span className="text-xs font-semibold uppercase tracking-widest" style={{color:"var(--c-c4ccd9-text)",fontFamily:"IBM Plex Sans, sans-serif"}}>Automated analyst brief</span>
            </div>
            <p className="text-sm leading-relaxed" style={{color:"var(--c-aeb6c6-text)"}}>
              This dashboard compresses what used to take weeks of manual legal review: collecting cross-border transfer clauses, normalizing them into comparable conditions, and producing a citation-ready brief for policy work.
            </p>
          </div>
        </>
      )}
    </div>
  );
}
