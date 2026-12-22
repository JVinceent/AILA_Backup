import React, { useState, useEffect, useRef } from "react";
import { FlaskConical, Globe, MessageSquare, Brain, ChevronRight, Send, FileText, Paperclip, Camera } from "lucide-react";
import { NAVY, VERDICT_STYLE } from "../constants";
import type { RagResult, RichResponse, SimResult } from "../types";
import { CrawlerGraphLoader } from "./CrawlerGraphLoader";

export type ArticleSnippet = { id:string; question:string; summary:string; verdict?:string; confidence?:number; sourcesAdded?:number };

export type ChatMsg = { role: "ai"|"user"; text?: string; rich?: RichResponse; article?: ArticleSnippet; result?: RagResult; sim?: { question:string; result:SimResult } };

export const INIT_MSGS: ChatMsg[] = [
  {role:"ai",text:"Hello! I'm AILA's SME Assistant. Ask me about regulatory requirements, cross-border data transfers, or compliance obligations across Southeast Asia."},
];

export function SMEAssistant({ onAsk, conversationId, setConversationId, seedQuestion, onSeedConsumed, onOpenSim }: { onAsk: (q: string, result: RagResult|null) => void; conversationId: string|null; setConversationId: (id:string|null)=>void; seedQuestion?:string|null; onSeedConsumed?:()=>void; onOpenSim?:(text:string)=>void }) {
  const base=(import.meta as any).env?.VITE_AILA_API_BASE_URL?.trim();
  const [msgs,setMsgs]=useState<ChatMsg[]>(INIT_MSGS);
  const [input,setInput]=useState("");
  const [pending,setPending]=useState(false);
  const [simming,setSimming]=useState(false);
  const [simEditor,setSimEditor]=useState<{i:number;text:string}|null>(null);  // customizable scenario per article
  const [uploading,setUploading]=useState(false);
  const [recent,setRecent]=useState<{id:string;title:string;articleCount?:number}[]>([]);
  const end=useRef<HTMLDivElement>(null);
  const fileRef=useRef<HTMLInputElement>(null);
  const cameraRef=useRef<HTMLInputElement>(null);
  const loadedRef=useRef<string|null>(null);   // which conversation is currently rendered in msgs
  useEffect(()=>{ end.current?.scrollIntoView({behavior:"smooth"}); },[msgs,pending]);

  // Load the list of recent conversations for the resume dropdown.
  useEffect(()=>{ if(base) fetch(`${base}/conversations`).then(r=>r.json()).then(d=>setRecent(Array.isArray(d)?d:[])).catch(()=>{}); },[base]);

  // Rebuild the conversation transcript (question + inline article-snippet) when a
  // conversation is resumed or the assistant is re-entered — but not for the one
  // we are actively building (loadedRef guards against clobbering fresh sends).
  useEffect(()=>{
    if(!base||!conversationId||loadedRef.current===conversationId) return;
    fetch(`${base}/conversations/${conversationId}`).then(r=>r.json()).then(d=>{
      if(!d?.articles) return;
      const rebuilt:ChatMsg[]=[INIT_MSGS[0]];
      for(const a of d.articles){
        if(a.kind==="simulation"&&a.payload?.overall){
          // saved compliance simulation — rebuild the inline twin card
          rebuilt.push({role:"user",text:`🧪 Simulate: ${a.question}`});
          rebuilt.push({role:"ai",sim:{question:a.question,result:a.payload}});
        }else{
          rebuilt.push({role:"user",text:a.question});
          rebuilt.push({role:"ai",article:{id:a.id,question:a.question,summary:a.summary,verdict:a.verdict,confidence:a.confidence},result:a.payload});
        }
      }
      setMsgs(rebuilt);
      loadedRef.current=conversationId;
    }).catch(()=>{});
  },[base,conversationId]);

  const send=async(qOverride?:string)=>{
    const q=(qOverride??input).trim();
    if (!q||pending) return;
    setInput("");
    setMsgs(m=>[...m,{role:"user",text:q}]);
    setPending(true);
    // RAG: retrieve (+ live web fallback) + grounded answer, rendered inline as an article snippet.
    let result:RagResult|null=null;
    try{
      if(base){
        const r=await fetch(`${base}/rag/query`,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({question:q,conversationId})});
        if(r.ok) result=await r.json();
      }
    }catch{ /* fall back to static answer */ }
    setPending(false);
    if(result){
      if(result.conversationId){ setConversationId(result.conversationId); loadedRef.current=result.conversationId; }
      setMsgs(m=>[...m,{role:"ai",result,article:{id:result!.articleId||"",question:q,summary:result!.summary||result!.answer||"",verdict:result!.verdict,confidence:result!.confidence,sourcesAdded:result!.sourcesAdded}}]);
      fetch(`${base}/conversations`).then(r=>r.json()).then(d=>setRecent(Array.isArray(d)?d:[])).catch(()=>{}); // refresh resume list
    }else{
      setMsgs(m=>[...m,{role:"ai",text:"I can't reach your request. Please try again."}]);
    }
  };

  const openArticle=async(m:ChatMsg)=>{
    if(m.result){ onAsk(m.article!.question,m.result); return; }
    const id=m.article?.id; if(!base||!id) return;
    try{ const a=await fetch(`${base}/articles/${id}`).then(r=>r.json()); if(a?.payload) onAsk(a.question,a.payload); }catch{ /* ignore */ }
  };

  const newChat=()=>{ setConversationId(null); loadedRef.current=null; setMsgs(INIT_MSGS); };

  // Run the question through the compliance digital twin, rendered inline + saved to the conversation.
  const runSim=async(question:string)=>{
    if(!base||simming) return;
    setSimming(true);
    setMsgs(m=>[...m,{role:"user",text:`🧪 Simulate: ${question}`}]);
    try{
      const r=await fetch(`${base}/simulate/parse`,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({text:question,conversationId})});
      const d=await r.json();
      if(r.ok){
        if(d.conversationId){ setConversationId(d.conversationId); loadedRef.current=d.conversationId; }
        setMsgs(m=>[...m,{role:"ai",sim:{question,result:d}}]);
        fetch(`${base}/conversations`).then(x=>x.json()).then(x=>setRecent(Array.isArray(x)?x:[])).catch(()=>{}); // refresh resume list
      }else{
        setMsgs(m=>[...m,{role:"ai",text:`Simulation failed: ${d?.error||"error"}.`}]);
      }
    }catch{ setMsgs(m=>[...m,{role:"ai",text:"Couldn't reach the simulation engine."}]); }
    setSimming(false);
  };

  // When opened from the twin ("Ask AILA"), auto-send the seeded question once.
  useEffect(()=>{ if(seedQuestion){ send(seedQuestion); onSeedConsumed?.(); } /* eslint-disable-next-line */ },[seedQuestion]);

  const onUpload=async(e:React.ChangeEvent<HTMLInputElement>)=>{
    const f=e.target.files?.[0]; if(!f||!base) return;
    e.target.value="";
    setUploading(true);
    setMsgs(m=>[...m,{role:"user",text:`📎 ${f.name}`}]);
    try{
      const fd=new FormData(); fd.append("file",f);
      const r=await fetch(`${base}/upload`,{method:"POST",body:fd});
      const d=await r.json();
      const n=d?.clauses?.length ?? d?.pipeline?.extraction?.clauseCount ?? 0;
      setMsgs(m=>[...m,{role:"ai",text:r.ok?`Indexed "${f.name}" — ${n} clause${n===1?"":"s"} extracted. It's now part of the corpus and I can cite it in answers.`:"I can't reach your request. Please try again."}]);
    }catch{ setMsgs(m=>[...m,{role:"ai",text:"I can't reach your request. Please try again."}]); }
    setUploading(false);
  };

  return (
    <div className="max-w-3xl mx-auto px-6 py-8 flex flex-col" style={{height:"calc(100vh - 56px)"}}>
      <div className="flex items-center gap-3 mb-4">
        <MessageSquare size={18} style={{color:"#60A5FA"}}/>
        <h1 className="text-xl font-semibold" style={{color:"#EEF1F7"}}>Legal Research Assistant</h1>
        <div className="ml-auto flex items-center gap-2">
          {recent.length>0&&(
            <select value={conversationId||""} onChange={e=>{ if(e.target.value){ setConversationId(e.target.value); setMsgs(INIT_MSGS); } else newChat(); }}
              className="text-xs px-2 py-1 rounded-lg outline-none" style={{border:"1px solid rgba(255,255,255,0.1)",color:"#AEB6C6",background:"#0B0F17",maxWidth:"180px"}}>
              <option value="">＋ New conversation</option>
              {recent.map(c=><option key={c.id} value={c.id}>{c.title.slice(0,32)}{c.articleCount?` (${c.articleCount})`:""}</option>)}
            </select>
          )}
          <div className="flex items-center gap-2 text-xs px-2.5 py-1 rounded-full"
            style={{background:"rgba(16,185,129,0.1)",border:"1px solid rgba(16,185,129,0.2)",color:"#10B981"}}>
            <span className="w-1.5 h-1.5 rounded-full bg-green-400 animate-pulse"/>Live research on
          </div>
        </div>
      </div>

      <div className="flex gap-2 mb-4 flex-wrap">
        {["Can I store health data offshore?","Cross-border transfer rules","Fintech licensing in SG","AI regulation requirements"].map(q=>(
          <button key={q} onClick={()=>setInput(q)}
            className="text-xs px-3 py-1.5 rounded-full transition-colors"
            style={{background:"rgba(30,58,95,0.08)",border:"1px solid rgba(30,58,95,0.2)",color:"#60A5FA"}}>
            {q}
          </button>
        ))}
      </div>

      <div className="flex-1 overflow-y-auto space-y-4 pr-1" style={{minHeight:0}}>
        {msgs.map((m,i)=>(
          <div key={i} className={`flex gap-3 ${m.role==="user"?"justify-end":""}`}>
            {m.role==="ai"&&(
              <div className="w-7 h-7 rounded-full flex items-center justify-center shrink-0 mt-0.5"
                style={{background:"rgba(30,58,95,0.15)",border:"1px solid rgba(30,58,95,0.3)"}}>
                <Brain size={13} style={{color:"#AEB6C6"}}/>
              </div>
            )}
            {m.article ? (
              <div className="flex flex-col gap-1.5 max-w-lg w-full">
                {/* inline article snippet — a preview of the generated brief, click to open */}
                <button onClick={()=>openArticle(m)} className="text-left rounded-2xl rounded-tl-sm overflow-hidden w-full transition-shadow"
                  style={{background:"#0B0F17",border:"1px solid rgba(0,0,0,0.09)",cursor:"pointer",boxShadow:"0 1px 2px rgba(15,23,42,0.04)"}}>
                  <div style={{background:"#2563EB",padding:"10px 14px"}}>
                    <div className="flex items-center gap-2 mb-1">
                      <FileText size={12} style={{color:"rgba(255,255,255,0.85)"}}/>
                      <span className="text-xs font-semibold uppercase tracking-wider" style={{color:"rgba(255,255,255,0.85)",letterSpacing:"0.05em"}}>Research Brief</span>
                      <span className="ml-auto text-xs" style={{color:"rgba(255,255,255,0.7)",fontFamily:"JetBrains Mono, monospace"}}>{Math.round((m.article.confidence??0)*100)}%</span>
                    </div>
                    <p className="text-sm font-semibold" style={{color:"#fff",fontFamily:"Georgia, 'Times New Roman', serif",lineHeight:1.35}}>{m.article.question}</p>
                  </div>
                  <div style={{padding:"12px 14px"}}>
                    <p className="text-xs leading-relaxed" style={{color:"#AEB6C6",display:"-webkit-box",WebkitLineClamp:3,WebkitBoxOrient:"vertical",overflow:"hidden"}}>{m.article.summary}</p>
                    <div className="flex items-center gap-1.5 mt-2 flex-wrap">
                      {m.article.verdict&&<span className="text-xs px-1.5 py-0.5 rounded-full" style={{background:"rgba(30,58,95,0.08)",color:"#60A5FA",fontSize:"10px"}}>{m.article.verdict}</span>}
                      {!!m.article.sourcesAdded&&<span className="text-xs px-1.5 py-0.5 rounded-full inline-flex items-center gap-1" style={{background:"rgba(4,120,87,0.1)",color:"#34D399",fontSize:"10px"}}><Globe size={9}/>{m.article.sourcesAdded} scraped live</span>}
                      <span className="ml-auto text-xs font-semibold inline-flex items-center gap-1" style={{color:"#60A5FA"}}>Read full brief <ChevronRight size={12}/></span>
                    </div>
                  </div>
                </button>
                {/* bridge to the digital twin — customize the scenario before running */}
                {simEditor?.i===i ? (
                  <div className="self-stretch rounded-xl p-2.5" style={{background:"rgba(30,58,95,0.04)",border:"1px solid rgba(30,58,95,0.15)"}}>
                    <p className="text-xs font-semibold mb-1.5" style={{color:"#60A5FA"}}>Customize the compliance scenario</p>
                    <textarea value={simEditor.text} onChange={e=>setSimEditor({i,text:e.target.value})} rows={2}
                      placeholder="e.g. storing Malaysian KYC data on AWS US, with consent but no local copy"
                      className="w-full rounded-lg px-2.5 py-1.5 text-xs outline-none resize-none" style={{border:"1px solid rgba(30,58,95,0.2)",color:"#EEF1F7",background:"#0B0F17",lineHeight:1.5}}/>
                    <div className="flex items-center gap-1.5 mt-1.5">
                      <button onClick={()=>{const t=simEditor.text.trim(); if(t){ runSim(t); setSimEditor(null); }}} disabled={simming||!simEditor.text.trim()}
                        className="flex items-center gap-1.5 text-xs font-semibold rounded-full px-3 py-1.5" style={{background:simming||!simEditor.text.trim()?"#94A3B8":"#2563EB",color:"#fff",border:"none",cursor:simming?"default":"pointer"}}>
                        <FlaskConical size={12}/> Run simulation
                      </button>
                      <button onClick={()=>setSimEditor(null)} className="text-xs font-medium rounded-full px-3 py-1.5" style={{background:"#0B0F17",color:"#9AA3B4",border:"1px solid rgba(255,255,255,0.1)",cursor:"pointer"}}>Cancel</button>
                    </div>
                  </div>
                ) : (
                  <button onClick={()=>setSimEditor({i,text:m.article!.question})} disabled={simming}
                    className="self-start flex items-center gap-1.5 text-xs font-medium rounded-full px-3 py-1.5"
                    style={{background:"rgba(30,58,95,0.06)",color:"#60A5FA",border:"1px solid rgba(30,58,95,0.18)",cursor:simming?"default":"pointer"}}>
                    <FlaskConical size={12}/> Simulate a scenario…
                  </button>
                )}
              </div>
            ) : m.sim ? (
              <div className="rounded-2xl rounded-tl-sm overflow-hidden max-w-lg w-full" style={{background:"#0B0F17",border:"1px solid rgba(0,0,0,0.09)",boxShadow:"0 1px 2px rgba(15,23,42,0.04)"}}>
                <div className="flex items-center gap-2" style={{background:"#0F2A43",padding:"10px 14px"}}>
                  <FlaskConical size={12} style={{color:"rgba(255,255,255,0.85)"}}/>
                  <span className="text-xs font-semibold uppercase tracking-wider" style={{color:"rgba(255,255,255,0.85)",letterSpacing:"0.05em"}}>Compliance Simulation</span>
                  <span className="ml-auto text-xs font-bold uppercase px-2 py-0.5 rounded-full" style={{color:VERDICT_STYLE[m.sim.result.overall.verdict].color,background:VERDICT_STYLE[m.sim.result.overall.verdict].bg}}>{VERDICT_STYLE[m.sim.result.overall.verdict].label} · {m.sim.result.overall.score}</span>
                </div>
                <div style={{padding:"12px 14px"}}>
                  <p className="text-xs leading-relaxed mb-3" style={{color:"#AEB6C6"}}>{m.sim.result.narrative||m.sim.result.overall.summary}</p>
                  <div className="flex flex-col gap-1.5">
                    {m.sim.result.jurisdictions.map(j=>(
                      <div key={j.jurisdiction} className="flex items-center gap-2 text-xs">
                        <span style={{fontSize:"13px",lineHeight:1}}>{j.flag}</span>
                        <span className="flex-1 truncate font-medium" style={{color:"#C4CCD9"}}>{j.jurisdiction}</span>
                        <span className="px-1.5 py-0.5 rounded-full font-semibold uppercase" style={{fontSize:"9px",letterSpacing:"0.03em",color:VERDICT_STYLE[j.verdict].color,background:VERDICT_STYLE[j.verdict].bg}}>{VERDICT_STYLE[j.verdict].label}</span>
                        <span style={{color:"#94A3B8",fontFamily:"JetBrains Mono, monospace",minWidth:"24px",textAlign:"right"}}>{j.score}</span>
                      </div>
                    ))}
                  </div>
                  {onOpenSim&&<button onClick={()=>onOpenSim(m.sim!.question)} className="mt-3 flex items-center gap-1 text-xs font-semibold" style={{color:NAVY,background:"none",border:"none",cursor:"pointer",padding:0}}>Open full simulator <ChevronRight size={12}/></button>}
                </div>
              </div>
            ) : (
              <div className={`rounded-2xl px-4 py-2.5 text-sm leading-relaxed ${m.role==="user"?"max-w-sm rounded-tr-sm":"max-w-lg rounded-tl-sm"}`}
                style={{background:m.role==="user"?"rgba(96,165,250,0.14)":"rgba(255,255,255,0.05)",border:`1px solid ${m.role==="user"?"rgba(96,165,250,0.28)":"rgba(255,255,255,0.09)"}`,color:"#DCE2EC"}}>
                {m.text}
              </div>
            )}
          </div>
        ))}
        {pending&&(
          <div className="flex gap-3">
            <div className="w-7 h-7 rounded-full flex items-center justify-center shrink-0 mt-0.5"
              style={{background:"rgba(30,58,95,0.15)",border:"1px solid rgba(30,58,95,0.3)"}}>
              <Brain size={13} style={{color:"#AEB6C6"}}/>
            </div>
            <div className="rounded-2xl rounded-tl-sm px-4 py-3.5"
              style={{background:"#0B0F17",border:"1px solid rgba(255,255,255,0.09)"}}>
              <CrawlerGraphLoader/>
            </div>
          </div>
        )}
        <div ref={end}/>
      </div>

      <div className="mt-4 flex gap-2">
        <input ref={fileRef} type="file" accept=".pdf,.png,.jpg,.jpeg,.tiff,.txt" onChange={onUpload} style={{display:"none"}}/>
        {/* capture="environment" opens the rear camera on phones; on desktop it falls back to a file picker */}
        <input ref={cameraRef} type="file" accept="image/*" capture="environment" onChange={onUpload} style={{display:"none"}}/>
        <button onClick={()=>fileRef.current?.click()} disabled={uploading} title="Upload a document (PDF, image, or text) to add it to the corpus"
          className="px-3 py-3 rounded-xl flex items-center justify-center shrink-0"
          style={{background:"#0B0F17",border:"1px solid rgba(255,255,255,0.12)",cursor:uploading?"default":"pointer"}}>
          {uploading?<span className="w-4 h-4 rounded-full animate-spin" style={{border:"2px solid #CBD5E1",borderTopColor:"#2563EB"}}/>:<Paperclip size={16} style={{color:"#9AA3B4"}}/>}
        </button>
        <button onClick={()=>cameraRef.current?.click()} disabled={uploading} title="Scan a document with your camera (mobile) or capture an image"
          className="px-3 py-3 rounded-xl flex items-center justify-center shrink-0"
          style={{background:"#0B0F17",border:"1px solid rgba(255,255,255,0.12)",cursor:uploading?"default":"pointer"}}>
          <Camera size={16} style={{color:"#9AA3B4"}}/>
        </button>
        <input value={input} onChange={e=>setInput(e.target.value)} onKeyDown={e=>e.key==="Enter"&&send()}
          placeholder="Ask about regulatory requirements, compliance obligations, or specific laws..."
          className="flex-1 rounded-xl px-4 py-3 text-sm outline-none"
          style={{background:"#0B0F17",border:"1px solid rgba(255,255,255,0.12)",color:"#EEF1F7",fontFamily:"Inter, sans-serif"}}/>
        <button onClick={()=>send()}
          className="px-4 py-3 rounded-xl flex items-center justify-center"
          style={{background:"#2563EB",border:"1px solid rgba(29,78,216,0.5)"}}>
          <Send size={16} style={{color:"#fff"}}/>
        </button>
      </div>
    </div>
  );
}
