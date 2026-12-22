import React, { useState } from "react";
import { motion, AnimatePresence } from "motion/react";
import { Network, Globe } from "lucide-react";
import { TopNav } from "./components/TopNav";
import { IntelligenceDrawer } from "./graph/IntelligenceDrawer";
import { RegulatoryGraph } from "./graph/RegulatoryGraph";
import type { GNode, RagResult, ViewId } from "./types";
import { APIView } from "./views/APIView";
import { AnswerPage } from "./views/AnswerPage";
import { CountriesView } from "./views/CountriesView";
import { DiffEngine } from "./views/DiffEngine";
import { MemoryLayer } from "./views/MemoryLayer";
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
  const isDash=view==="dashboard"||view==="graph";

  const onNav=(v:ViewId)=>{
    setView(v);
    if (v==="dashboard"||v==="graph") setSelNode(null);
  };

  const onAsk=(q:string,result:RagResult|null)=>{ setQuery(q); setAnswer(result); setView("answer"); };

  const onGraphSelect=(n:GNode|null)=>{
    if (!isDash) return;
    setSelNode(n);
  };

  return (
    <div className="relative w-full h-screen overflow-hidden" style={{background:"#000000",fontFamily:"Inter, sans-serif"}}>
      {/* Sharp edges on every inner page (no border-radius), scoped so the nav island /
          view-switch keep their rounded glass look. */}
      <style>{`.aila-dark-page *{border-radius:0 !important}
        .aila-dark-page ::placeholder{color:#6B7488 !important;opacity:1}
        .aila-dark-page input,.aila-dark-page textarea{color:#EEF1F7}
        .aila-dark-page ::-webkit-scrollbar{width:10px;height:10px}
        .aila-dark-page ::-webkit-scrollbar-thumb{background:rgba(255,255,255,0.1)}
        .aila-dark-page ::-webkit-scrollbar-track{background:transparent}`}</style>
      {viz==="globe" ? (
        <React.Suspense fallback={<div className="absolute inset-0 flex items-center justify-center"><span className="text-xs tracking-widest uppercase" style={{color:"#94A3B8"}}>Loading globe…</span></div>}>
          <GlobeView onSelect={onGraphSelect} dimmed={!isDash}/>
        </React.Suspense>
      ) : (
        <RegulatoryGraph onSelect={onGraphSelect} selId={selNode?.id||null} dimmed={!isDash} simulateAction={{tick:0,step:"crawler"}}/>
      )}

      <TopNav cur={view} onNav={onNav}/>

      {/* Globe / Graph view switch — floating glass segmented control, bottom-center */}
      {isDash && (
        <div className="fixed z-40 flex items-center gap-1 p-1"
          style={{
            bottom:"24px", left:"50%", transform:"translateX(-50%)",
            borderRadius:"999px",
            border:"1px solid rgba(255,255,255,0.1)",
            background:"rgba(16,18,27,0.55)",
            backdropFilter:"blur(22px) saturate(170%)",
            WebkitBackdropFilter:"blur(22px) saturate(170%)",
            boxShadow:"0 10px 36px rgba(0,0,0,0.45), inset 0 1px 0 rgba(255,255,255,0.07)",
          }}>
          {(["globe","graph"] as const).map(m=>{
            const on=viz===m;
            return (
              <button key={m} onClick={()=>{setViz(m); setSelNode(null);}}
                className="flex items-center gap-2 px-5 py-2 text-xs font-semibold transition-all"
                style={{
                  borderRadius:"999px",
                  background:on?"rgba(96,165,250,0.9)":"transparent",
                  color:on?"#0B0F14":"#A6AEC0",
                  boxShadow:on?"0 2px 12px rgba(96,165,250,0.4)":"none",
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
            style={{background:"#05070D",paddingTop:"56px"}}>
            {view==="simulation"&&<SimulationSandbox seedText={simSeed} onSeedConsumed={()=>setSimSeed(null)} onAskAI={q=>{setChatSeed(q);setView("sme");}}/>}
            {view==="memory"&&<MemoryLayer/>}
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
