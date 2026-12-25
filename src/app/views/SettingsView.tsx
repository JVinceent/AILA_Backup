import { useState } from "react";
import { API_BASE } from "../lib/api";
import { Settings, Sun, Moon } from "lucide-react";
import { useTheme, setTheme, type Theme } from "../lib/theme";

export function SettingsView() {
  const [vals,setVals]=useState({aiModel:"gemini-2.5-flash",crawlInterval:"6h",notifications:true,memoryAuto:true,semanticDiff:true});
  const toggle=(k:keyof typeof vals)=>setVals(v=>({...v,[k]:!v[k]}));
  const theme=useTheme();
  // clause extraction (moved here from the Document Archive: it re-runs the pipeline)
  const [batch,setBatch]=useState<any>(null);
  const runBatch=async()=>{
    if(!API_BASE) return;
    const r=await fetch(`${API_BASE}/extract/all`,{method:"POST"});
    if(!r.ok){ const e=await r.json().catch(()=>({})); setBatch({error:e.error||`HTTP ${r.status}`}); return; }
    const poll=async()=>{
      const s=await fetch(`${API_BASE}/extract/status`).then(x=>x.json());
      setBatch(s);
      if(s.running) setTimeout(poll,3000);
    };
    poll();
  };
  const batchNote=batch?.error?batch.error:batch?.running?`Extracting ${batch.processed}/${batch.total}…`:batch?.processed>0?`Done: ${batch.clauses} clauses from ${batch.processed} sources`:"";
  const themeBtn=(t:Theme,label:string,Icon:typeof Sun)=>(
    <button key={t} onClick={()=>setTheme(t)} aria-pressed={theme===t}
      className="flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium transition-colors"
      style={{background:theme===t?"var(--c-2563eb-bg)":"transparent",color:theme===t?"#FFFFFF":"var(--c-c4ccd9-text)"}}>
      <Icon size={12}/>{label}
    </button>
  );

  return (
    <div className="max-w-3xl mx-auto px-6 py-8">
      <div className="flex items-center gap-3 mb-6">
        <Settings size={18} style={{color:"var(--c-9aa3b4-text)"}}/>
        <h1 className="text-xl font-semibold" style={{color:"var(--c-eef1f7-text)"}}>System Configuration</h1>
      </div>
      <div className="space-y-4">
        {[
          {title:"Appearance",items:[
            {l:"Theme",v:<div className="flex rounded overflow-hidden" style={{border:"1px solid var(--c-ffffff-120-border)"}}>{themeBtn("dark","Dark",Moon)}{themeBtn("light","Light",Sun)}</div>},
          ]},
          {title:"AI Engine",items:[
            {l:"Model",v:<select value={vals.aiModel} onChange={e=>setVals(v=>({...v,aiModel:e.target.value}))} className="rounded px-2 py-1 text-xs outline-none" style={{background:"var(--c-0f1522-bg)",border:"1px solid var(--c-ffffff-120-border)",color:"var(--c-c4ccd9-text)"}}><option value="gemini-2.5-flash">Gemini 2.5 Flash</option><option value="gemini-2.0-flash">Gemini 2.0 Flash</option></select>},
            {l:"Semantic Diff Engine",v:<button onClick={()=>toggle("semanticDiff")} className="w-9 h-5 rounded-full transition-colors relative" style={{background:vals.semanticDiff?"var(--c-2563eb-bg)":"var(--c-e2e8f0-bg)"}}><span className="absolute top-0.5 w-4 h-4 rounded-full transition-all" style={{background:"var(--c-0b0f17-bg)",left:vals.semanticDiff?"calc(100% - 18px)":"2px"}}/></button>},
          ]},
          {title:"Data",items:[
            {l:"Clause extraction",v:<div className="flex items-center gap-3">
              {batchNote&&<span className="text-xs" style={{color:batch?.error?"var(--c-f87171-text)":"var(--c-9aa3b4-text)"}}>{batchNote}</span>}
              <button onClick={runBatch} disabled={batch?.running} className="rounded px-2.5 py-1 text-xs font-medium"
                style={{background:"var(--c-0f1522-bg)",border:"1px solid var(--c-ffffff-120-border)",color:"var(--c-c4ccd9-text)",cursor:batch?.running?"default":"pointer"}}>
                {batch?.running?"Running…":"Re-extract all sources"}
              </button>
            </div>},
          ]},
          {title:"Crawler Settings",items:[
            {l:"Crawl Interval",v:<select value={vals.crawlInterval} onChange={e=>setVals(v=>({...v,crawlInterval:e.target.value}))} className="rounded px-2 py-1 text-xs outline-none" style={{background:"var(--c-0f1522-bg)",border:"1px solid var(--c-ffffff-120-border)",color:"var(--c-c4ccd9-text)"}}><option value="1h">Every 1 hour</option><option value="6h">Every 6 hours</option><option value="24h">Daily</option></select>},
            {l:"Auto Memory Growth",v:<button onClick={()=>toggle("memoryAuto")} className="w-9 h-5 rounded-full transition-colors relative" style={{background:vals.memoryAuto?"var(--c-2563eb-bg)":"var(--c-e2e8f0-bg)"}}><span className="absolute top-0.5 w-4 h-4 rounded-full transition-all" style={{background:"var(--c-0b0f17-bg)",left:vals.memoryAuto?"calc(100% - 18px)":"2px"}}/></button>},
          ]},
          {title:"Notifications",items:[
            {l:"Amendment Alerts",v:<button onClick={()=>toggle("notifications")} className="w-9 h-5 rounded-full transition-colors relative" style={{background:vals.notifications?"var(--c-2563eb-bg)":"var(--c-e2e8f0-bg)"}}><span className="absolute top-0.5 w-4 h-4 rounded-full transition-all" style={{background:"var(--c-0b0f17-bg)",left:vals.notifications?"calc(100% - 18px)":"2px"}}/></button>},
          ]},
        ].map(section=>(
          <div key={section.title} className="rounded-xl overflow-hidden" style={{background:"var(--c-0b0f17-bg)",border:"1px solid var(--c-ffffff-100-border)"}}>
            <div className="px-4 py-2.5 border-b" style={{borderColor:"var(--c-ffffff-080-border)"}}>
              <p className="text-xs font-semibold uppercase tracking-widest" style={{color:"var(--c-9aa3b4-text)",fontFamily:"IBM Plex Sans, sans-serif"}}>{section.title}</p>
            </div>
            {section.items.map(item=>(
              <div key={item.l} className="flex items-center justify-between px-4 py-3 border-b last:border-0"
                style={{borderColor:"var(--c-ffffff-070-border)"}}>
                <span className="text-sm" style={{color:"var(--c-c4ccd9-text)"}}>{item.l}</span>
                {item.v}
              </div>
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}
