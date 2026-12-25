import React, { useState } from "react";
import { motion, AnimatePresence } from "motion/react";
import { Network, Globe } from "lucide-react";
import { TopNav } from "./components/TopNav";
import { IntelligenceDrawer } from "./graph/IntelligenceDrawer";
import { RegulatoryGraphV2 } from "./graph/v2/RegulatoryGraphV2";
import type { GNode, RagResult, ViewId } from "./types";
import { APIView } from "./views/APIView";
import { AnswerPage } from "./views/AnswerPage";
import { CountriesView } from "./views/CountriesView";
import { DiffEngine } from "./views/DiffEngine";
import { ArchiveV2 } from "./views/ArchiveV2";
import { SMEAssistant } from "./views/SMEAssistant";
import { SettingsView } from "./views/SettingsView";
import { SimulationSandbox } from "./views/SimulationSandbox";

const GlobeView = React.lazy(() => import("./graph/GlobeView"));

export default function App() {
  const [view,setView]=useState<ViewId>("dashboard");
  const [selNode,setSelNode]=useState<GNode|null>(null);
  const [query,setQuery]=useState("");
  const [answer,setAnswer]=useState<RagResult|null>(null);
  const [conversationId,setConversationId]=useState<string|null>(null);
  const [simSeed,setSimSeed]=useState<string|null>(null);   // text sent from chat → twin
  const [chatSeed,setChatSeed]=useState<string|null>(null); // question sent from twin → chat
  const [viz,setViz]=useState<"graph"|"globe">("globe");
  const [archiveJur,setArchiveJur]=useState("");  // Document Archive pre-filter set from the graph
  const isDash=view==="dashboard"||view==="graph";

  const onNav=(v:ViewId)=>{
    setView(v);
    if (v==="memory") setArchiveJur("");
    if (v==="dashboard"||v==="graph") setSelNode(null);
  };

  const onAsk=(q:string,result:RagResult|null)=>{ setQuery(q); setAnswer(result); setView("answer"); };

  const onGraphSelect=(n:GNode|null)=>{
    if (!isDash) return;
    setSelNode(n);
  };

  return (
    <div className="relative w-full h-screen overflow-hidden" style={{background:"var(--c-000000-bg)",fontFamily:"Inter, sans-serif"}}>
      {/* Sharp edges on every inner page (no border-radius), scoped so the nav island /
          view-switch keep their rounded glass look. */}
      <style>{`.aila-dark-page *{border-radius:0 !important}
        .aila-dark-page ::placeholder{color:var(--c-6b7488-text) !important;opacity:1}
        .aila-dark-page input,.aila-dark-page textarea{color:var(--c-eef1f7-text)}
        .aila-dark-page ::-webkit-scrollbar{width:10px;height:10px}
        .aila-dark-page ::-webkit-scrollbar-thumb{background:var(--c-ffffff-100-bg)}
        .aila-dark-page ::-webkit-scrollbar-track{background:transparent}`}</style>
      {viz==="globe" ? (
        <React.Suspense fallback={<div className="absolute inset-0 flex items-center justify-center"><span className="text-xs tracking-widest uppercase" style={{color:"var(--c-94a3b8-text)"}}>Loading globe…</span></div>}>
          <GlobeView onSelect={onGraphSelect} dimmed={!isDash}/>
        </React.Suspense>
      ) : (
        <RegulatoryGraphV2 dimmed={!isDash}
          onOpenArchive={j=>{ setArchiveJur(j); setView("memory"); }}
          onConsult={q=>{ setChatSeed(q); setView("sme"); }}/>
      )}

      <TopNav cur={view} onNav={onNav}/>

      {/* Globe / Graph view switch — floating glass segmented control, bottom-center */}
      {isDash && (
        <div className="fixed z-40 flex items-center gap-1 p-1"
          style={{
            bottom:"24px", left:"50%", transform:"translateX(-50%)",
            borderRadius:"999px",
            border:"1px solid var(--c-ffffff-100-border)",
            background:"var(--c-10121b-550-bg)",
            backdropFilter:"blur(22px) saturate(170%)",
            WebkitBackdropFilter:"blur(22px) saturate(170%)",
            boxShadow:"0 10px 36px var(--c-000000-450-shadow), inset 0 1px 0 var(--c-ffffff-070-shadow)",
          }}>
          {(["globe","graph"] as const).map(m=>{
            const on=viz===m;
            return (
              <button key={m} onClick={()=>{setViz(m); setSelNode(null);}}
                className="flex items-center gap-2 px-5 py-2 text-xs font-semibold transition-all"
                style={{
                  borderRadius:"999px",
                  background:on?"var(--c-60a5fa-900-bg)":"transparent",
                  color:on?"var(--c-0b0f14-text)":"var(--c-a6aec0-text)",
                  boxShadow:on?"0 2px 12px var(--c-60a5fa-400-shadow)":"none",
                  cursor:"pointer",letterSpacing:"0.03em",
                }}>
                {m==="globe"?<Globe size={13}/>:<Network size={13}/>}{m==="globe"?"Globe":"Network"}
              </button>
            );
          })}
        </div>
      )}

      <AnimatePresence>
        {isDash && selNode &&(
          <IntelligenceDrawer key={selNode.id} node={selNode} onClose={()=>setSelNode(null)}/>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {!isDash&&view!=="answer"&&(
          <motion.div key={view}
            initial={{opacity:0,y:16}} animate={{opacity:1,y:0}} exit={{opacity:0,y:-12}}
            transition={{duration:0.28,ease:"easeOut"}}
            className="absolute inset-0 z-40 overflow-auto aila-dark-page"
            style={{background:"var(--c-05070d-bg)",paddingTop:"56px"}}>
            {view==="simulation"&&<SimulationSandbox seedText={simSeed} onSeedConsumed={()=>setSimSeed(null)} onAskAI={q=>{setChatSeed(q);setView("sme");}}/>}
            {view==="memory"&&<ArchiveV2 initialJurisdiction={archiveJur}/>}
            {view==="sme"&&<SMEAssistant onAsk={onAsk} conversationId={conversationId} setConversationId={setConversationId} seedQuestion={chatSeed} onSeedConsumed={()=>setChatSeed(null)} onOpenSim={text=>{setSimSeed(text);setView("simulation");}}/>}
            {view==="settings"&&<SettingsView/>}
            {view==="diff"&&<DiffEngine/>}
            {view==="countries"&&<CountriesView/>}
            {view==="api"&&<APIView/>}
          </motion.div>
        )}
      </AnimatePresence>

      {/* Full-page answer redirect */}
      <AnimatePresence>
        {view==="answer"&&(
          <motion.div key="answer"
            initial={{opacity:0,y:20}} animate={{opacity:1,y:0}} exit={{opacity:0,y:14}}
            transition={{duration:0.3,ease:"easeOut"}}
            className="absolute inset-0 z-50">
            <AnswerPage query={query} result={answer} onBack={()=>setView("sme")} onSimulate={()=>setView("simulation")}/>
          </motion.div>
        )}
      </AnimatePresence>

    </div>
  );
}
