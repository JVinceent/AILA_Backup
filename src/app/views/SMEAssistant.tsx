import React, { useState, useEffect, useRef } from "react";
import { FlaskConical, Globe, Brain, ChevronRight, Send, FileText, Paperclip, Camera, Plus, MessageSquare } from "lucide-react";
import { NAVY, VERDICT_STYLE } from "../constants";
import type { RagResult, RichResponse, SimResult } from "../types";
import { CrawlerGraphLoader } from "./CrawlerGraphLoader";
import { API_BASE } from "../lib/api";

export type ArticleSnippet = { id:string; question:string; summary:string; verdict?:string; confidence?:number; sourcesAdded?:number };

export type ChatMsg = { role: "ai"|"user"; text?: string; rich?: RichResponse; article?: ArticleSnippet; result?: RagResult; sim?: { question:string; result:SimResult } };

export const INIT_MSGS: ChatMsg[] = [
  {role:"ai",text:"Hello! I'm AILA's SME Assistant. Ask me about regulatory requirements, cross-border data transfers, or compliance obligations across Southeast Asia."},
];

// Starter questions shown on an empty chat: a short chip label, and the full question it asks.
const SUGGESTIONS: Array<[string, string]> = [
  ["Health data offshore", "Can I store health data offshore?"],
  ["ASEAN data transfers", "What are the cross-border data transfer rules in ASEAN?"],
  ["Fintech licensing in SG", "Does a fintech need a licence in Singapore?"],
  ["AI regulation", "What rules apply to AI systems in Southeast Asia?"],
];

// Greetings and other small talk carry no question: ask what the reader wants instead of writing a brief.
const SMALL_TALK = /^(?:(?:hi+|hello+|hey+|yo|sup|good (?:morning|afternoon|evening)|how are you|thanks?|thank you|ok(?:ay)?|test(?:ing)?|help)(?: (?:there|aila|po))?)?[\s!.?,]*$/i;
const CLARIFY = "What would you like to find out? Name a country and what you want to do, or pick one of these:";
// A lone word (or random typing) is not a question yet. Latin letters only, so Thai or Chinese still go through.
const isUnclear = (q: string) => SMALL_TALK.test(q) || /^[a-z0-9'’.,!?-]+$/i.test(q);
// Say what went wrong in plain words; the server passes the model's error through.
const failureText = (status: number, error = "") =>
  !status ? "AILA's server isn't responding. Check that it is running, then try again."
  : /429|quota|exhausted/i.test(error) ? "The AI service has reached its usage limit. Please try again later."
  : /503|overload|unavailable/i.test(error) ? "The AI service is busy right now. Please try again in a minute."
  : "Something went wrong while answering. Please try again.";
// An answer that found nothing to cite is treated the same way.
const foundNothing = (r?: Partial<RagResult>) => !!r && !r.citations?.length && /unclear/i.test(r.verdict ?? "");

// Conversation titles from simulations start with a test-tube emoji; show an icon instead.
const recentLabel = (t: string) => {
  const sim = t.startsWith("🧪");
  const clean = t.replace(/^🧪\s*(Simulate:\s*)?/, "").trim();
  return { sim, title: clean.charAt(0).toUpperCase() + clean.slice(1) };
};

export function SMEAssistant({ onAsk, conversationId, setConversationId, seedQuestion, onSeedConsumed, onOpenSim }: { onAsk: (q: string, result: RagResult|null) => void; conversationId: string|null; setConversationId: (id:string|null)=>void; seedQuestion?:string|null; onSeedConsumed?:()=>void; onOpenSim?:(text:string)=>void }) {
  const base=API_BASE;
  const [msgs,setMsgs]=useState<ChatMsg[]>(INIT_MSGS);
  const [input,setInput]=useState("");
  const [pending,setPending]=useState(false);
  const [simming,setSimming]=useState(false);
  const [simEditor,setSimEditor]=useState<{i:number;text:string}|null>(null);  // customizable scenario per article
  const [uploading,setUploading]=useState(false);
  const [showHistory,setShowHistory]=useState(false);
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
          if(foundNothing(a.payload)){ rebuilt.push({role:"ai",text:CLARIFY}); continue; }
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
    if(isUnclear(q)){ setMsgs(m=>[...m,{role:"ai",text:CLARIFY}]); return; }
    setPending(true);
    // RAG: retrieve (+ live web fallback) + grounded answer, rendered inline as an article snippet.
    let result:RagResult|null=null;
    let failure=failureText(0);
    try{
      if(base){
        const r=await fetch(`${base}/rag/query`,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({question:q,conversationId})});
        if(r.ok) result=await r.json();
        else failure=failureText(r.status,(await r.json().catch(()=>null))?.error);
      }
    }catch{ /* fall back to static answer */ }
    setPending(false);
    if(result){
      if(result.conversationId){ setConversationId(result.conversationId); loadedRef.current=result.conversationId; }
      if(foundNothing(result)) setMsgs(m=>[...m,{role:"ai",text:CLARIFY}]);
      else setMsgs(m=>[...m,{role:"ai",result,article:{id:result!.articleId||"",question:q,summary:result!.summary||result!.answer||"",verdict:result!.verdict,confidence:result!.confidence,sourcesAdded:result!.sourcesAdded}}]);
      fetch(`${base}/conversations`).then(r=>r.json()).then(d=>setRecent(Array.isArray(d)?d:[])).catch(()=>{}); // refresh resume list
    }else{
      setMsgs(m=>[...m,{role:"ai",text:failure}]);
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
      setMsgs(m=>[...m,{role:"ai",text:r.ok?`Indexed "${f.name}": ${n} clause${n===1?"":"s"} extracted. It's now in the archive and I can cite it in answers.`:"I can't reach your request. Please try again."}]);
    }catch{ setMsgs(m=>[...m,{role:"ai",text:"I can't reach your request. Please try again."}]); }
    setUploading(false);
  };

  // the greeting message is replaced by the empty-state prompt, so a chat has started once anything else is in it
  const isGreeting=(m:ChatMsg)=>m.role==="ai"&&!m.article&&!m.sim&&m.text===INIT_MSGS[0].text;
  const started=pending||msgs.some(m=>!isGreeting(m));
  const canSend=!!input.trim()&&!pending;
  const iconBtn:React.CSSProperties={width:34,height:34,display:"flex",alignItems:"center",justifyContent:"center",background:"transparent",border:"none",color:"var(--ui-muted)",cursor:uploading?"default":"pointer",flexShrink:0};
  const composer=(
    <div>
      <input ref={fileRef} type="file" accept=".pdf,.png,.jpg,.jpeg,.tiff,.txt" onChange={onUpload} style={{display:"none"}}/>
      {/* capture="environment" opens the rear camera on phones; on desktop it falls back to a file picker */}
      <input ref={cameraRef} type="file" accept="image/*" capture="environment" onChange={onUpload} style={{display:"none"}}/>
      <div className="flex items-center gap-1 p-1.5"
        style={{background:"var(--ui-surface)",border:"1px solid var(--ui-line-2)",boxShadow:"0 1px 3px var(--ui-shadow)"}}>
        <button onClick={()=>fileRef.current?.click()} disabled={uploading} className="ui-hover" style={iconBtn}
          title="Attach a PDF, image, or text file to add it to the archive" aria-label="Attach a document">
          {uploading?<span className="w-4 h-4 rounded-full animate-spin" style={{border:"2px solid var(--ui-line-2)",borderTopColor:"var(--ui-accent)"}}/>:<Paperclip size={16}/>}
        </button>
        <button onClick={()=>cameraRef.current?.click()} disabled={uploading} className="ui-hover" style={iconBtn}
          title="Scan a document with your camera" aria-label="Scan a document">
          <Camera size={16}/>
        </button>
        <input value={input} onChange={e=>setInput(e.target.value)} onKeyDown={e=>e.key==="Enter"&&send()} autoFocus
          placeholder="Ask about a law, obligation, or cross-border transfer"
          className="flex-1 min-w-0 bg-transparent px-2 py-2 text-sm outline-none" style={{color:"var(--ui-text)",fontFamily:"Inter, sans-serif"}}/>
        <button onClick={()=>send()} disabled={!canSend} aria-label="Send"
          style={{width:36,height:36,display:"flex",alignItems:"center",justifyContent:"center",flexShrink:0,border:"none",
            background:canSend?"var(--ui-accent-solid)":"var(--ui-line)",color:canSend?"#FFFFFF":"var(--ui-faint)",cursor:canSend?"pointer":"default",transition:"background 0.15s"}}>
          <Send size={15}/>
        </button>
      </div>
    </div>
  );

  return (
    <div className="max-w-3xl mx-auto px-6 pt-6 pb-6 flex flex-col" style={{height:"calc(100vh - 56px)"}}>
      {/* slim top row: conversation history and a way back to a fresh chat */}
      {started&&(
        <div className="flex items-center justify-end gap-2 mb-3">
          {recent.length>0&&(
            <select value={conversationId||""} onChange={e=>{ if(e.target.value){ setConversationId(e.target.value); setMsgs(INIT_MSGS); } else newChat(); }}
              aria-label="Recent conversations" className="text-xs px-2 py-1.5 outline-none"
              style={{border:"1px solid var(--ui-line-2)",color:"var(--ui-text-2)",background:"var(--ui-surface)",maxWidth:"220px"}}>
              <option value="">Recent conversations</option>
              {recent.map(c=><option key={c.id} value={c.id}>{c.title.slice(0,40)}{c.articleCount?` (${c.articleCount})`:""}</option>)}
            </select>
          )}
          {started&&(
            <button onClick={newChat} className="flex items-center gap-1 text-xs px-2.5 py-1.5 ui-hover"
              style={{border:"1px solid var(--ui-line-2)",color:"var(--ui-text-2)",background:"var(--ui-surface)",cursor:"pointer"}}>
              <Plus size={12}/>New chat
            </button>
          )}
        </div>
      )}

      {!started&&(
        // the whole group (heading to Recent) sits slightly above the middle
        <div className="flex-1 flex flex-col items-center overflow-y-auto" style={{minHeight:0}}>
          <div style={{flex:"1 1 0"}}/>
          <h1 className="text-[28px] font-semibold text-center mb-8" style={{color:"var(--ui-text)"}}>What do you need to know?</h1>
          <div className="w-full">{composer}</div>
          <div className="w-full flex flex-wrap justify-center gap-2.5 mt-5">
            {SUGGESTIONS.map(([lbl,q])=>(
              <button key={lbl} onClick={()=>send(q)} title={q} className="text-[13px] px-3 py-1.5 ui-hover"
                style={{border:"1px solid var(--ui-line-2)",color:"var(--ui-text-2)",background:"transparent",cursor:"pointer"}}>
                {lbl}
              </button>
            ))}
          </div>
          {recent.length>0&&(
            <div className="w-full mt-14">
              <div className="flex items-center justify-between mb-3 px-1">
                <p className="text-xs font-medium" style={{color:"var(--ui-faint)"}}>{showHistory?"Recent":"Continue where you left off"}</p>
                {recent.length>1&&(
                  <button onClick={()=>setShowHistory(v=>!v)} aria-expanded={showHistory} className="text-xs font-medium"
                    style={{color:"var(--ui-text-2)",background:"transparent",border:"none",cursor:"pointer"}}>
                    {showHistory?"Show less":"View history"}
                  </button>
                )}
              </div>
              <div style={{borderTop:"1px solid var(--ui-line)"}}>
                {recent.slice(0,showHistory?8:1).map(c=>{ const r=recentLabel(c.title); return (
                  <button key={c.id} onClick={()=>{ setConversationId(c.id); setMsgs(INIT_MSGS); }}
                    className="w-full flex items-center gap-2.5 text-left text-sm py-3.5 px-1 ui-hover"
                    style={{borderBottom:"1px solid var(--ui-line)",color:"var(--ui-text-2)",background:"transparent",cursor:"pointer"}}>
                    {r.sim?<FlaskConical size={13} style={{color:"var(--ui-faint)",flexShrink:0}}/>:<MessageSquare size={13} style={{color:"var(--ui-faint)",flexShrink:0}}/>}
                    <span className="flex-1 truncate">{r.title}</span>
                    {!!c.articleCount&&<span className="text-xs" style={{color:"var(--ui-faint)"}}>{c.articleCount} {c.articleCount===1?"brief":"briefs"}</span>}
                  </button>
                ); })}
              </div>
            </div>
          )}
          <div style={{flex:"1.6 1 0"}}/>
        </div>
      )}

      {started&&<div className="flex-1 overflow-y-auto space-y-4 pr-1" style={{minHeight:0}}>
        {msgs.map((m,i)=>isGreeting(m)?null:(
          <div key={i} className={`flex gap-3 ${m.role==="user"?"justify-end":""}`}>
            {m.role==="ai"&&(
              <div className="w-7 h-7 rounded-full flex items-center justify-center shrink-0 mt-0.5"
                style={{background:"var(--c-1e3a5f-150-bg)",border:"1px solid var(--c-1e3a5f-300-border)"}}>
                <Brain size={13} style={{color:"var(--c-aeb6c6-text)"}}/>
              </div>
            )}
            {m.article ? (
              <div className="flex flex-col gap-1.5 max-w-lg w-full">
                {/* inline article snippet — a preview of the generated brief, click to open */}
                <button onClick={()=>openArticle(m)} className="text-left rounded-2xl rounded-tl-sm overflow-hidden w-full transition-shadow"
                  style={{background:"var(--c-0b0f17-bg)",border:"1px solid var(--c-000000-090-border)",cursor:"pointer",boxShadow:"0 1px 2px var(--c-0f172a-040-shadow)"}}>
                  <div style={{background:"var(--c-2563eb-bg)",padding:"10px 14px"}}>
                    <div className="flex items-center gap-2 mb-1">
                      <FileText size={12} style={{color:"var(--c-ffffff-850-on)"}}/>
                      <span className="text-xs font-semibold uppercase tracking-wider" style={{color:"var(--c-ffffff-850-on)",letterSpacing:"0.05em"}}>Research Brief</span>
                      <span className="ml-auto text-xs" style={{color:"var(--c-ffffff-700-on)",fontFamily:"JetBrains Mono, monospace"}}>{Math.round((m.article.confidence??0)*100)}%</span>
                    </div>
                    <p className="text-sm font-semibold" style={{color:"var(--c-ffffff-on)",fontFamily:"Georgia, 'Times New Roman', serif",lineHeight:1.35}}>{m.article.question}</p>
                  </div>
                  <div style={{padding:"12px 14px"}}>
                    <p className="text-xs leading-relaxed" style={{color:"var(--c-aeb6c6-text)",display:"-webkit-box",WebkitLineClamp:3,WebkitBoxOrient:"vertical",overflow:"hidden"}}>{m.article.summary}</p>
                    <div className="flex items-center gap-1.5 mt-2 flex-wrap">
                      {m.article.verdict&&<span className="text-xs px-1.5 py-0.5 rounded-full" style={{background:"var(--c-1e3a5f-080-bg)",color:"var(--c-60a5fa-text)",fontSize:"10px"}}>{m.article.verdict}</span>}
                      {!!m.article.sourcesAdded&&<span className="text-xs px-1.5 py-0.5 rounded-full inline-flex items-center gap-1" style={{background:"var(--c-047857-100-bg)",color:"var(--c-34d399-text)",fontSize:"10px"}}><Globe size={9}/>{m.article.sourcesAdded} scraped live</span>}
                      <span className="ml-auto text-xs font-semibold inline-flex items-center gap-1" style={{color:"var(--c-60a5fa-text)"}}>Read full brief <ChevronRight size={12}/></span>
                    </div>
                  </div>
                </button>
                {/* bridge to the digital twin — customize the scenario before running */}
                {simEditor?.i===i ? (
                  <div className="self-stretch rounded-xl p-2.5" style={{background:"var(--c-1e3a5f-040-bg)",border:"1px solid var(--c-1e3a5f-150-border)"}}>
                    <p className="text-xs font-semibold mb-1.5" style={{color:"var(--c-60a5fa-text)"}}>Customize the compliance scenario</p>
                    <textarea value={simEditor.text} onChange={e=>setSimEditor({i,text:e.target.value})} rows={2}
                      placeholder="e.g. storing Malaysian KYC data on AWS US, with consent but no local copy"
                      className="w-full rounded-lg px-2.5 py-1.5 text-xs outline-none resize-none" style={{border:"1px solid var(--c-1e3a5f-200-border)",color:"var(--c-eef1f7-text)",background:"var(--c-0b0f17-bg)",lineHeight:1.5}}/>
                    <div className="flex items-center gap-1.5 mt-1.5">
                      <button onClick={()=>{const t=simEditor.text.trim(); if(t){ runSim(t); setSimEditor(null); }}} disabled={simming||!simEditor.text.trim()}
                        className="flex items-center gap-1.5 text-xs font-semibold rounded-full px-3 py-1.5" style={{background:simming||!simEditor.text.trim()?"var(--c-94a3b8-bg)":"var(--c-2563eb-bg)",color:"var(--c-ffffff-on)",border:"none",cursor:simming?"default":"pointer"}}>
                        <FlaskConical size={12}/> Run simulation
                      </button>
                      <button onClick={()=>setSimEditor(null)} className="text-xs font-medium rounded-full px-3 py-1.5" style={{background:"var(--c-0b0f17-bg)",color:"var(--c-9aa3b4-text)",border:"1px solid var(--c-ffffff-100-border)",cursor:"pointer"}}>Cancel</button>
                    </div>
                  </div>
                ) : (
                  <button onClick={()=>setSimEditor({i,text:m.article!.question})} disabled={simming}
                    className="self-start flex items-center gap-1.5 text-xs font-medium rounded-full px-3 py-1.5"
                    style={{background:"var(--c-1e3a5f-060-bg)",color:"var(--c-60a5fa-text)",border:"1px solid var(--c-1e3a5f-180-border)",cursor:simming?"default":"pointer"}}>
                    <FlaskConical size={12}/> Simulate a scenario…
                  </button>
                )}
              </div>
            ) : m.sim ? (
              <div className="rounded-2xl rounded-tl-sm overflow-hidden max-w-lg w-full" style={{background:"var(--c-0b0f17-bg)",border:"1px solid var(--c-000000-090-border)",boxShadow:"0 1px 2px var(--c-0f172a-040-shadow)"}}>
                <div className="flex items-center gap-2" style={{background:"var(--c-0f2a43-bg)",padding:"10px 14px"}}>
                  <FlaskConical size={12} style={{color:"var(--c-ffffff-850-text)"}}/>
                  <span className="text-xs font-semibold uppercase tracking-wider" style={{color:"var(--c-ffffff-850-text)",letterSpacing:"0.05em"}}>Compliance Simulation</span>
                  <span className="ml-auto text-xs font-bold uppercase px-2 py-0.5 rounded-full" style={{color:VERDICT_STYLE[m.sim.result.overall.verdict].color,background:VERDICT_STYLE[m.sim.result.overall.verdict].bg}}>{VERDICT_STYLE[m.sim.result.overall.verdict].label}{m.sim.result.overall.verdict!=="review"&&` · ${m.sim.result.overall.score}`}</span>
                </div>
                <div style={{padding:"12px 14px"}}>
                  <p className="text-xs leading-relaxed mb-3" style={{color:"var(--c-aeb6c6-text)"}}>{m.sim.result.narrative||m.sim.result.overall.summary}</p>
                  <div className="flex flex-col gap-1.5">
                    {m.sim.result.jurisdictions.map(j=>(
                      <div key={j.jurisdiction} className="flex items-center gap-2 text-xs">
                        <span style={{fontSize:"13px",lineHeight:1}}>{j.flag}</span>
                        <span className="flex-1 truncate font-medium" style={{color:"var(--c-c4ccd9-text)"}}>{j.jurisdiction}</span>
                        <span className="px-1.5 py-0.5 rounded-full font-semibold uppercase" style={{fontSize:"9px",letterSpacing:"0.03em",color:VERDICT_STYLE[j.verdict].color,background:VERDICT_STYLE[j.verdict].bg}}>{VERDICT_STYLE[j.verdict].label}</span>
                        <span style={{color:"var(--c-94a3b8-text)",fontFamily:"JetBrains Mono, monospace",minWidth:"24px",textAlign:"right"}}>{j.verdict==="review"?"-":j.score}</span>
                      </div>
                    ))}
                  </div>
                  {onOpenSim&&<button onClick={()=>onOpenSim(m.sim!.question)} className="mt-3 flex items-center gap-1 text-xs font-semibold" style={{color:NAVY,background:"none",border:"none",cursor:"pointer",padding:0}}>Open full simulator <ChevronRight size={12}/></button>}
                </div>
              </div>
            ) : (
              <div className={`rounded-2xl px-4 py-2.5 text-sm leading-relaxed ${m.role==="user"?"max-w-sm rounded-tr-sm":"max-w-lg rounded-tl-sm"}`}
                style={{background:m.role==="user"?"var(--c-60a5fa-140-bg)":"var(--c-ffffff-050-bg)",border:`1px solid ${m.role==="user"?"var(--c-60a5fa-280-border)":"var(--c-ffffff-090-border)"}`,color:"var(--c-dce2ec-text)"}}>
                {m.text}
                {m.text===CLARIFY&&(
                  <div className="flex flex-wrap gap-2 mt-3">
                    {SUGGESTIONS.map(([lbl,q])=>(
                      <button key={lbl} onClick={()=>send(q)} title={q} disabled={pending} className="text-xs px-2.5 py-1.5 ui-hover"
                        style={{border:"1px solid var(--ui-line-2)",color:"var(--ui-text-2)",background:"var(--ui-surface)",cursor:"pointer"}}>
                        {lbl}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        ))}
        {pending&&(
          <div className="flex gap-3">
            <div className="w-7 h-7 rounded-full flex items-center justify-center shrink-0 mt-0.5"
              style={{background:"var(--c-1e3a5f-150-bg)",border:"1px solid var(--c-1e3a5f-300-border)"}}>
              <Brain size={13} style={{color:"var(--c-aeb6c6-text)"}}/>
            </div>
            <div className="rounded-2xl rounded-tl-sm px-4 py-3.5"
              style={{background:"var(--c-0b0f17-bg)",border:"1px solid var(--c-ffffff-090-border)"}}>
              <CrawlerGraphLoader/>
            </div>
          </div>
        )}
        <div ref={end}/>
      </div>}

      {started&&<div className="mt-4">{composer}</div>}
    </div>
  );
}
