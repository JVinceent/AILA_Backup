import { useState, useEffect } from "react";
import ailaLogo from "../../assets/aila-logo.png";
import { FlaskConical, Globe, MessageSquare, ChevronRight, Link, FileText, Scale, Share2, ChevronLeft, Eye, MessageCircle, Download } from "lucide-react";
import { downloadTextFile } from "../lib/download";
import { useIsMobile } from "../lib/useIsMobile";
import type { RagResult, RichResponse, TransferRule } from "../types";

export const SME_RICH_RESPONSE: RichResponse = {
  summary: "Yes — you can store Filipino users’ health data on AWS Singapore, but only under strict compliance conditions. The Philippine Data Privacy Act classifies health data as sensitive personal information, making cross-border storage permissible only with strong safeguards.",
  verdict: { label: "Conditionally Permitted", color: "#B45309", bg: "rgba(245,158,11,0.09)" },
  sections: [
    {
      heading: "You are allowed if you implement",
      type: "success",
      bullets: [
        "Explicit, informed consent from users for offshore storage and processing",
        "A Data Processing Agreement (DPA) with AWS covering breach notification and security obligations",
        "Encryption of health data both at rest and in transit",
        "Strong access controls and audit logging for all sensitive records",
      ],
    },
    {
      heading: "Risk factors to consider",
      type: "warning",
      bullets: [
        "Health data is sensitive personal information — subject to stricter NPC scrutiny and higher penalties",
        "Cross-border processing increases regulatory exposure, especially for analytics or AI-model training",
        "Non-compliance can trigger mandatory NPC reporting and fines up to ₱5M per violation",
      ],
    },
    {
      heading: "Best-practice approach",
      type: "info",
      bullets: [
        "Use AWS Singapore for compute, but keep a mirrored storage layer in the Philippines for sensitive datasets",
        "Separate identifiable health data from analytical datasets (data minimization principle)",
        "Run a Privacy Impact Assessment (PIA) before deployment",
      ],
    },
  ],
  citations: [
    { num: 1, title: "Data Privacy Act", instrument: "R.A. 10173, §§ 12–13", section: "Sensitive Personal Information and Cross-border Transfer Requirements", flag: "🇵🇭" },
    { num: 2, title: "NPC Circular 2022-01", instrument: "National Privacy Commission", section: "Guidelines on Cross-border Data Sharing and Processing", flag: "🇵🇭" },
    { num: 3, title: "NPC Advisory 2023-03", instrument: "National Privacy Commission", section: "Cloud Storage and Offshore Processing of Sensitive Personal Information", flag: "🇵🇭" },
    { num: 4, title: "AWS Data Processing Addendum", instrument: "Amazon Web Services, Inc.", section: "APAC Compliance Obligations and Breach Notification Requirements", flag: "🌐" },
  ],
  tags: ["Health Data", "Cross-border Transfer", "Philippines", "Cloud Storage", "DPA"],
};

export const PDF_SNIPPET = {
  filename: "data_processing_policy_v2.1.pdf",
  pages: 24,
  size: "1.8 MB",
  section: "§ 4.2 — Offshore Storage & Sub-processors",
  lines: [
    { t:"4.2.1  The Company may store and process Personal Data using infrastructure", hl:false },
    { t:"        located outside the Republic of the Philippines, including the AWS", hl:false },
    { t:"        Asia Pacific (Singapore) region, provided that:", hl:false },
    { t:"        (a) the data subject has given explicit, informed consent to such", hl:true },
    { t:"            offshore processing of their health-related information;", hl:true },
    { t:"        (b) a Data Processing Agreement is executed with the sub-processor", hl:true },
    { t:"            addressing breach notification within seventy-two (72) hours;", hl:false },
    { t:"        (c) all Sensitive Personal Information is encrypted at rest using", hl:false },
    { t:"            AES-256 and in transit using TLS 1.2 or higher.", hl:false },
  ],
};

export const ARTICLE = {
  category: "Data Privacy · Cross-Border",
  author: { name:"AILA Research Engine", role:"Regulatory Analyst", initials:"AI" },
  date: "June 5, 2026",
  views: "1,043",
  lead: "Under the Philippine Data Privacy Act of 2012 (Republic Act No. 10173), a business may transfer personal data to infrastructure located abroad — including the AWS Asia Pacific (Singapore) region. But because health information is classified as sensitive personal information, the law imposes heightened conditions: a lawful basis under Section 13, the accountability obligations of Section 21, and security measures under Section 20. Done correctly, offshore storage is permissible; done carelessly, it exposes the controller to criminal liability.",
  body: [
    {
      heading: "Legal Basis",
      paras: [
        "The Data Privacy Act of 2012 (R.A. 10173) governs the processing of all personal data in the Philippines and is enforced by the National Privacy Commission (NPC), the independent body that became operational in 2016 together with the Act's Implementing Rules and Regulations (IRR).",
        "Section 3(l) defines sensitive personal information to include any data about an individual's health, genetic make-up, or sexual life. Health records therefore fall squarely within the most protected category of data under Philippine law, and Section 13 prohibits their processing unless a specific lawful ground applies — chief among them the data subject's explicit consent given prior to processing.",
      ],
    },
    {
      heading: "Cross-Border Transfer & Accountability",
      paras: [
        "The Act applies extraterritorially. Section 6 extends its reach to processing carried out abroad where it relates to Philippine residents, and Section 21 codifies the principle of accountability: a personal information controller remains responsible for personal data under its control or custody, including information that has been transferred to a third party for processing — whether domestically or internationally.",
        "In practical terms, moving health data to AWS Singapore does not transfer away your legal exposure. The controller must use contractual or other reasonable means to ensure that the overseas processor provides a comparable level of protection to that required under the Act. This is the core function of a Data Processing Agreement (DPA).",
      ],
    },
  ],
  pullQuote: {
    text: "The personal information controller is responsible for personal data under its control or custody, including data transferred to a third party for processing — whether domestically or internationally.",
    cite: "R.A. 10173, Section 21 — Principle of Accountability",
  },
  history: {
    heading: "The first comprehensive privacy law in the Philippines was enacted in 2012",
    sideCaption: "R.A. 10173 was signed into law on August 15, 2012, modeled on the EU Data Protection Directive and the APEC Privacy Framework.",
    sideLabel: "About the NPC",
    paras: [
      "Before R.A. 10173, the Philippines had no general statute governing the processing of personal data. The Act was signed into law on August 15, 2012, drawing on the EU Data Protection Directive 95/46/EC and the APEC Privacy Framework, and was designed in part to support the country's booming business-process-outsourcing sector.",
      "The National Privacy Commission was constituted in 2016 and issued the IRR the same year, followed by a series of circulars on security of personal data (NPC Circular 16-01), data sharing agreements, and personal data breach management (NPC Circular 16-03), which requires notification of the Commission and affected data subjects within seventy-two (72) hours of knowledge of a qualifying breach.",
    ],
  },
  callout: "Health data demands explicit consent, an executed Data Processing Agreement, and end-to-end encryption. Under Philippine law these are mandatory — not best-effort.",
  penalties: [
    { offense:"Unauthorized processing of sensitive personal information", penalty:"3–6 years imprisonment + ₱500,000–₱4,000,000", ref:"§ 25" },
    { offense:"Processing for unauthorized purposes (sensitive PII)", penalty:"2–7 years imprisonment + ₱500,000–₱2,000,000", ref:"§ 28" },
    { offense:"Concealment of a security breach involving sensitive PII", penalty:"1.5–5 years imprisonment + ₱500,000–₱1,000,000", ref:"§ 30" },
  ],
  tags: ["Data Privacy", "R.A. 10173", "Cross-Border", "Health Data", "NPC"],
};

// Real cited provisions (rendered as the "notes" thread)
export const CITED_PROVISIONS = [
  { src:"R.A. 10173 — Data Privacy Act of 2012", flag:"🇵🇭", date:"§ 13", note:"Processing of sensitive personal information is prohibited except where the data subject has given consent specific to the purpose, or processing is necessary to protect the life and health of the data subject." },
  { src:"R.A. 10173 — Data Privacy Act of 2012", flag:"🇵🇭", date:"§ 20", note:"The personal information controller must implement reasonable and appropriate organizational, physical, and technical security measures intended for the protection of personal information against natural and human dangers." },
  { src:"NPC Circular 16-03", flag:"🇵🇭", date:"2016", note:"A personal data breach involving sensitive personal information that may give rise to a real risk of serious harm must be notified to the Commission and affected data subjects within 72 hours of knowledge." },
];

export function AnswerPage({ query, onBack, onSimulate, result }: { query: string; onBack: () => void; onSimulate: () => void; result?: RagResult|null }) {
  const r = SME_RICH_RESPONSE;
  const serif = "Georgia, 'Times New Roman', serif";
  const frictionColor:Record<string,string>={Low:"#34D399",Medium:"#F59E0B",High:"#F87171"};
  const A = ARTICLE;
  const isMobile = useIsMobile();

  // Live regional comparison (derived from the DB via /transfer-rules).
  const [regionRules,setRegionRules]=useState<TransferRule[]>([]);
  useEffect(()=>{
    const base=(import.meta as any).env?.VITE_AILA_API_BASE_URL?.trim();
    if(!base) return;
    fetch(`${base}/transfer-rules`).then(x=>x.json())
      .then(d=>setRegionRules(Array.isArray(d?.rules)?d.rules:[])).catch(()=>{});
  },[]);
  // Pick the jurisdiction the answer is actually about (from the query + cited jurisdictions).
  const hay=`${query} ${(result?.citations??[]).map(c=>c.jurisdiction).join(" ")}`.toLowerCase();
  const focus=regionRules.find(rr=>hay.includes(rr.name.toLowerCase()))||null;
  const otherRules=regionRules.filter(rr=>rr!==focus);
  const provisions=result?.citations??[];   // real cited provisions for THIS answer

  // ---- Export + Share ----
  const [copied,setCopied]=useState(false);
  const exportArticle=()=>{
    const md=[
      `# ${query}`,``,
      result?.verdict?`**Verdict:** ${result.verdict}`:``,
      result?`**Confidence:** ${Math.round(result.confidence*100)}%`:``,``,
      result?.summary||result?.answer||"",``,
      result?.keyPoints?.length?`## Key Points\n`+result.keyPoints.map((k,i)=>`${i+1}. **${k.heading}** — ${k.detail||""}`).join("\n"):``,
      result?.risks?.length?`\n## Risks\n`+result.risks.map(x=>`- ${x}`).join("\n"):``,
      result?.recommendations?.length?`\n## Recommendations\n`+result.recommendations.map(x=>`- ${x}`).join("\n"):``,
      provisions.length?`\n## Cited Provisions\n`+provisions.map(c=>`- [${c.n}] ${c.instrument} (${c.jurisdiction}) — ${c.snippet}\n  ${c.url}`).join("\n"):``,
      `\n---\nGenerated by AILA · ${new Date().toISOString()}`,
    ].filter(Boolean).join("\n");
    const slug=query.toLowerCase().replace(/[^a-z0-9]+/g,"-").replace(/^-|-$/g,"").slice(0,50)||"analysis";
    downloadTextFile(`aila-${slug}.md`, md);
  };
  const shareArticle=async()=>{
    const url=typeof location!=="undefined"?location.href:"";
    try{ if((navigator as any).share){ await (navigator as any).share({title:`AILA — ${query}`,text:(result?.summary||query).slice(0,200),url}); return; } }catch{ return; }
    try{ await navigator.clipboard.writeText(url||query); setCopied(true); setTimeout(()=>setCopied(false),1800); }catch{}
  };
  const tweetArticle=()=>{
    const url=encodeURIComponent(typeof location!=="undefined"?location.href:"");
    const text=encodeURIComponent(`AILA regulatory analysis: ${query}`);
    window.open(`https://twitter.com/intent/tweet?text=${text}&url=${url}`,"_blank","noopener");
  };

  return (
    <div className="aila-dark-page" style={{position:"absolute",inset:0,background:"#0B0F17",overflowY:"auto",zIndex:50,fontFamily:"Inter, sans-serif"}}>
      {/* ===== CLEAN HEADER ===== */}
      <div style={{position:"sticky",top:0,zIndex:20,background:"rgba(9,12,18,0.82)",backdropFilter:"blur(12px)",borderBottom:"1px solid rgba(255,255,255,0.1)"}}>
        <div style={{maxWidth:"1080px",margin:"0 auto",padding:"14px 28px",display:"flex",alignItems:"center",gap:"16px"}}>
          <button onClick={onBack} style={{display:"flex",alignItems:"center",gap:"7px",fontSize:"13px",fontWeight:500,color:"#AEB6C6",background:"none",border:"none",cursor:"pointer"}}>
            <ChevronLeft size={16}/> Back to Assistant
          </button>
          <div style={{flex:1}}/>
          <img src={ailaLogo} alt="AILA" style={{height:"20px",width:"auto",objectFit:"contain",filter:"brightness(0) invert(1)"}}/>
        </div>
      </div>

      {/* ===== HERO ===== */}
      <div style={{position:"relative",minHeight:"360px",display:"flex",alignItems:"center",justifyContent:"center",overflow:"hidden",background:"linear-gradient(135deg,#0F1E33 0%,#2563EB 55%,#334155 100%)"}}>
        <div style={{position:"absolute",inset:0,background:"linear-gradient(180deg,rgba(15,23,42,0.35),rgba(15,23,42,0.62))"}}/>
        <div style={{position:"relative",textAlign:"center",padding:"56px 28px",maxWidth:"760px"}}>
          <span style={{display:"inline-block",fontSize:"10px",fontWeight:700,letterSpacing:"0.18em",color:"#fff",border:"1px solid rgba(255,255,255,0.5)",borderRadius:"3px",padding:"5px 12px",marginBottom:"22px"}}>
            {result ? (result.grounded ? "GROUNDED ANSWER" : "LOW-CONFIDENCE ANSWER") : "DATA PRIVACY"}
          </span>
          <h1 style={{fontFamily:serif,fontSize:isMobile?"26px":"42px",lineHeight:1.2,fontWeight:700,color:"#fff",margin:"0 0 22px",letterSpacing:"-0.01em"}}>{query}</h1>
          <div style={{display:"flex",alignItems:"center",justifyContent:"center",gap:"22px",color:"rgba(255,255,255,0.85)",fontSize:"12px"}}>
            {result ? (
              <>
                <span>{Math.round(result.confidence*100)}% confidence</span>
                <span style={{display:"inline-flex",alignItems:"center",gap:"6px"}}><MessageCircle size={13}/> {result.citations.length} citations</span>
                <span style={{display:"inline-flex",alignItems:"center",gap:"6px"}}>{result.retrieved} excerpts retrieved</span>
                {!!result.sourcesAdded&&<span style={{display:"inline-flex",alignItems:"center",gap:"6px",border:"1px solid rgba(255,255,255,0.35)",borderRadius:"20px",padding:"3px 10px"}}><Globe size={12}/> {result.sourcesAdded} scraped live</span>}
              </>
            ) : (
              <>
                <span>{A.date}</span>
                <span style={{display:"inline-flex",alignItems:"center",gap:"6px"}}><Eye size={13}/> {A.views}</span>
                <span style={{display:"inline-flex",alignItems:"center",gap:"6px"}}><MessageCircle size={13}/> {CITED_PROVISIONS.length}</span>
                <span style={{display:"inline-flex",alignItems:"center",gap:"6px",border:"1px solid rgba(255,255,255,0.35)",borderRadius:"20px",padding:"4px 12px"}}><Share2 size={12}/> Share</span>
              </>
            )}
          </div>
        </div>
      </div>

      {/* ===== ARTICLE BODY ===== */}
      <div style={{maxWidth:"940px",margin:"0 auto",padding:"56px 28px 0"}}>
        <div style={{display:"grid",gridTemplateColumns:isMobile?"1fr":"190px 1fr",gap:isMobile?"22px":"44px",alignItems:"start"}}>
          {/* author card */}
          <aside style={{position:"sticky",top:"28px",textAlign:"center",borderRight:"1px solid rgba(255,255,255,0.08)",paddingRight:"24px"}}>
            <div style={{width:"72px",height:"72px",borderRadius:"50%",margin:"0 auto 14px",background:"linear-gradient(135deg,#2563EB,#2563EB)",display:"flex",alignItems:"center",justifyContent:"center",color:"#fff",fontWeight:700,fontSize:"22px",fontFamily:serif}}>{A.author.initials}</div>
            <p style={{fontSize:"11px",fontWeight:700,letterSpacing:"0.1em",textTransform:"uppercase",color:"#EEF1F7",margin:"0 0 3px"}}>{A.author.name}</p>
            <p style={{fontSize:"11px",color:"#94A3B8",margin:"0 0 14px"}}>{A.author.role}</p>
            <div style={{display:"flex",justifyContent:"center",gap:"8px",marginBottom:"16px"}}>
              {["f","t","in"].map(s=>(<span key={s} style={{width:"24px",height:"24px",borderRadius:"50%",border:"1px solid rgba(255,255,255,0.12)",display:"flex",alignItems:"center",justifyContent:"center",fontSize:"10px",color:"#9AA3B4"}}>{s}</span>))}
            </div>
            <span style={{display:"inline-block",fontSize:"10px",fontWeight:700,letterSpacing:"0.12em",color:"#60A5FA",borderBottom:"1px solid rgba(29,78,216,0.3)",paddingBottom:"3px",marginBottom:"18px",cursor:"default"}}>ALL SOURCES</span>
            <div style={{fontSize:"10px",fontWeight:700,letterSpacing:"0.06em",textTransform:"uppercase",color:r.verdict.color,background:r.verdict.bg,padding:"6px 8px",borderRadius:"6px",lineHeight:1.4}}>
              {result ? `${Math.round(result.confidence*100)}% confidence` : r.verdict.label}
            </div>
          </aside>

          {/* prose */}
          <div>
            {result ? (
              <>
                {/* verdict */}
                {result.verdict&&(
                  <div style={{display:"inline-block",fontSize:"11px",fontWeight:700,letterSpacing:"0.06em",textTransform:"uppercase",color:"#60A5FA",background:"rgba(30,58,95,0.08)",border:"1px solid rgba(30,58,95,0.2)",borderRadius:"20px",padding:"5px 12px",marginBottom:"16px",fontFamily:"IBM Plex Sans, sans-serif"}}>{result.verdict}</div>
                )}
                {/* direct answer */}
                <p style={{fontSize:"18px",lineHeight:1.75,color:"#DCE2EC",margin:"0 0 24px",fontFamily:serif}}>{result.summary||result.answer}</p>
                {!result.grounded&&(
                  <div style={{fontSize:"13px",color:"#FCD34D",background:"rgba(245,158,11,0.1)",border:"1px solid rgba(245,158,11,0.25)",borderRadius:"8px",padding:"10px 14px",marginBottom:"24px"}}>
                    ⚠ Limited evidence in the corpus for this question — treat the answer as indicative and verify against the cited sources.
                  </div>
                )}
                {/* key points */}
                {result.keyPoints&&result.keyPoints.length>0&&(
                  <div style={{marginBottom:"24px"}}>
                    <h2 style={{fontFamily:serif,fontSize:"21px",fontWeight:700,color:"#EEF1F7",margin:"0 0 12px"}}>Key Points</h2>
                    <div style={{display:"flex",flexDirection:"column",gap:"10px"}}>
                      {result.keyPoints.map((kp,i)=>(
                        <div key={i} style={{display:"flex",gap:"12px"}}>
                          <span style={{flexShrink:0,width:"22px",height:"22px",borderRadius:"50%",background:"rgba(30,58,95,0.08)",color:"#60A5FA",fontSize:"11px",fontWeight:700,display:"flex",alignItems:"center",justifyContent:"center",fontFamily:"JetBrains Mono, monospace"}}>{i+1}</span>
                          <div>
                            <p style={{fontSize:"14px",fontWeight:700,color:"#EEF1F7",margin:"0 0 2px"}}>{kp.heading}{kp.citations&&kp.citations.length>0&&<span style={{fontSize:"11px",fontWeight:600,color:"#60A5FA",marginLeft:"6px"}}>{kp.citations.map(n=>`[${n}]`).join("")}</span>}</p>
                            {kp.detail&&<p style={{fontSize:"14px",lineHeight:1.65,color:"#AEB6C6",margin:0}}>{kp.detail}</p>}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
                {/* risks + recommendations */}
                {((result.risks&&result.risks.length>0)||(result.recommendations&&result.recommendations.length>0))&&(
                  <div style={{display:"grid",gridTemplateColumns:(!isMobile&&result.risks?.length&&result.recommendations?.length)?"1fr 1fr":"1fr",gap:"14px",marginBottom:"28px"}}>
                    {result.risks&&result.risks.length>0&&(
                      <div style={{borderRadius:"10px",padding:"14px 16px",background:"rgba(185,28,28,0.05)",border:"1px solid rgba(185,28,28,0.18)"}}>
                        <p style={{fontSize:"11px",fontWeight:700,letterSpacing:"0.08em",textTransform:"uppercase",color:"#F87171",margin:"0 0 8px",fontFamily:"IBM Plex Sans, sans-serif"}}>Risks</p>
                        <ul style={{margin:0,paddingLeft:"16px",display:"flex",flexDirection:"column",gap:"5px"}}>
                          {result.risks.map((x,i)=>(<li key={i} style={{fontSize:"13px",lineHeight:1.55,color:"#FCA5A5"}}>{x}</li>))}
                        </ul>
                      </div>
                    )}
                    {result.recommendations&&result.recommendations.length>0&&(
                      <div style={{borderRadius:"10px",padding:"14px 16px",background:"rgba(4,120,87,0.05)",border:"1px solid rgba(4,120,87,0.18)"}}>
                        <p style={{fontSize:"11px",fontWeight:700,letterSpacing:"0.08em",textTransform:"uppercase",color:"#34D399",margin:"0 0 8px",fontFamily:"IBM Plex Sans, sans-serif"}}>Recommendations</p>
                        <ul style={{margin:0,paddingLeft:"16px",display:"flex",flexDirection:"column",gap:"5px"}}>
                          {result.recommendations.map((x,i)=>(<li key={i} style={{fontSize:"13px",lineHeight:1.55,color:"#6EE7B7"}}>{x}</li>))}
                        </ul>
                      </div>
                    )}
                  </div>
                )}
                <h2 style={{fontFamily:serif,fontSize:"21px",fontWeight:700,color:"#EEF1F7",margin:"0 0 4px"}}>Evidence Viewer</h2>
                <p style={{fontSize:"12px",color:"#94A3B8",margin:"0 0 14px"}}>Source text on the left, the extracted citation on the right — audit each claim against its origin.</p>
                {/* column headers */}
                <div style={{display:"grid",gridTemplateColumns:isMobile?"1fr":"1fr 1fr",gap:"12px",marginBottom:"6px"}}>
                  <span style={{fontSize:"10px",fontWeight:700,letterSpacing:"0.1em",textTransform:"uppercase",color:"#94A3B8",fontFamily:"IBM Plex Sans, sans-serif"}}>Source Excerpt</span>
                  <span style={{fontSize:"10px",fontWeight:700,letterSpacing:"0.1em",textTransform:"uppercase",color:"#94A3B8",fontFamily:"IBM Plex Sans, sans-serif"}}>Extracted Evidence</span>
                </div>
                <div style={{display:"flex",flexDirection:"column",gap:"10px"}}>
                  {result.citations.map(c=>(
                    <div key={c.n} style={{display:"grid",gridTemplateColumns:isMobile?"1fr":"1fr 1fr",gap:"12px",border:"1px solid rgba(255,255,255,0.1)",borderRadius:"10px",overflow:"hidden"}}>
                      {/* LEFT — verbatim source */}
                      <div style={{padding:"12px 14px",borderRight:"1px solid rgba(255,255,255,0.1)",background:"#0B0F17"}}>
                        <div style={{display:"flex",alignItems:"center",gap:"6px",marginBottom:"6px"}}>
                          <span style={{fontSize:"11px",fontWeight:700,color:"#fff",background:"#2563EB",borderRadius:"5px",padding:"1px 7px",fontFamily:"JetBrains Mono, monospace"}}>[{c.n}]</span>
                          <span style={{fontSize:"10px",color:"#94A3B8",fontFamily:"JetBrains Mono, monospace"}}>{(()=>{try{return new URL(c.url).hostname;}catch{return "source";}})()}</span>
                        </div>
                        <p style={{fontSize:"12px",lineHeight:1.65,color:"#AEB6C6",margin:0,fontFamily:"Georgia, serif",fontStyle:"italic"}}>&ldquo;{c.snippet}&rdquo;</p>
                      </div>
                      {/* RIGHT — structured extraction */}
                      <div style={{padding:"12px 14px"}}>
                        <p style={{fontSize:"13px",fontWeight:600,color:"#EEF1F7",margin:"0 0 2px"}}>{c.instrument}{c.live&&<span style={{marginLeft:"6px",fontSize:"9px",fontWeight:700,letterSpacing:"0.05em",padding:"1px 5px",borderRadius:"20px",background:"rgba(4,120,87,0.1)",color:"#34D399",verticalAlign:"middle"}}>LIVE</span>}</p>
                        <p style={{fontSize:"11px",color:"#9AA3B4",margin:"0 0 8px"}}>{c.jurisdiction}</p>
                        <div style={{display:"flex",alignItems:"center",gap:"8px",marginBottom:"8px"}}>
                          <div style={{flex:1,height:"4px",borderRadius:"4px",background:"rgba(255,255,255,0.1)",overflow:"hidden"}}>
                            <div style={{height:"100%",width:`${Math.round(c.score*100)}%`,background:"#2563EB"}}/>
                          </div>
                          <span style={{fontSize:"10px",color:"#9AA3B4",fontFamily:"JetBrains Mono, monospace"}}>{Math.round(c.score*100)}% match</span>
                        </div>
                        <a href={c.url} target="_blank" rel="noreferrer" style={{display:"inline-flex",alignItems:"center",gap:"5px",fontSize:"11px",fontWeight:600,color:"#60A5FA",textDecoration:"none"}}>
                          <Link size={11}/> Open source ↗
                        </a>
                      </div>
                    </div>
                  ))}
                </div>
              </>
            ) : (
              <>
                <p style={{fontSize:"18px",lineHeight:1.7,color:"#DCE2EC",margin:"0 0 34px",fontFamily:serif}}>{A.lead}</p>
                {A.body.map((s,i)=>(
                  <div key={i} style={{marginBottom:"30px"}}>
                    <h2 style={{fontFamily:serif,fontSize:"21px",fontWeight:700,color:"#EEF1F7",margin:"0 0 12px"}}>{s.heading}</h2>
                    {s.paras.map((p,j)=>(<p key={j} style={{fontSize:"15px",lineHeight:1.78,color:"#C4CCD9",margin:"0 0 14px"}}>{p}</p>))}
                  </div>
                ))}
              </>
            )}
          </div>
        </div>
      </div>

      {/* ===== EXHIBIT: uploaded PDF + pull quote (static demo only) ===== */}
      {!result&&<>
      <div style={{maxWidth:"940px",margin:"24px auto 0",padding:"0 28px"}}>
        <div style={{position:"relative"}}>
          {/* document exhibit */}
          <div style={{border:"1px solid rgba(255,255,255,0.1)",borderRadius:"6px",overflow:"hidden",background:"#0F1522"}}>
            <div style={{display:"flex",alignItems:"center",gap:"10px",padding:"12px 18px",borderBottom:"1px solid rgba(255,255,255,0.08)"}}>
              <FileText size={14} style={{color:"#F87171"}}/>
              <span style={{fontSize:"12px",fontWeight:600,color:"#E2E8F0"}}>{PDF_SNIPPET.filename}</span>
              <span style={{fontSize:"11px",color:"rgba(255,255,255,0.4)"}}>· {PDF_SNIPPET.section}</span>
            </div>
            <div style={{padding:"20px 22px 24px 200px",fontFamily:"JetBrains Mono, monospace",fontSize:"12px",lineHeight:1.9}}>
              {PDF_SNIPPET.lines.map((ln,i)=>(
                <div key={i} style={{display:"flex",gap:"14px",background:ln.hl?"rgba(250,204,21,0.16)":"transparent",margin:"0 -8px",padding:"0 8px",borderRadius:"3px"}}>
                  <span style={{color:"rgba(255,255,255,0.25)",userSelect:"none",minWidth:"18px",textAlign:"right"}}>{i+1}</span>
                  <span style={{color:ln.hl?"#FDE68A":"rgba(226,232,240,0.7)",whiteSpace:"pre"}}>{ln.t}</span>
                </div>
              ))}
            </div>
          </div>
          {/* pull-quote card */}
          <div style={{position:"absolute",top:"54px",left:"0",width:"190px",background:"#0B0F17",border:"1px solid rgba(15,23,42,0.1)",borderRadius:"4px",padding:"18px 18px 16px",boxShadow:"0 16px 40px rgba(15,23,42,0.18)"}}>
            <p style={{fontFamily:serif,fontStyle:"italic",fontSize:"14px",lineHeight:1.55,color:"#DCE2EC",margin:"0 0 12px"}}>{A.pullQuote.text}</p>
            <p style={{fontSize:"10px",color:"#94A3B8",margin:0,lineHeight:1.4}}>{A.pullQuote.cite}</p>
          </div>
          {/* arrows */}
          <button style={{position:"absolute",left:"-18px",top:"50%",transform:"translateY(-50%)",width:"40px",height:"40px",borderRadius:"50%",background:"#0B0F17",border:"1px solid rgba(255,255,255,0.1)",boxShadow:"0 6px 18px rgba(255,255,255,0.1)",display:"flex",alignItems:"center",justifyContent:"center",cursor:"pointer"}}><ChevronLeft size={18} style={{color:"#AEB6C6"}}/></button>
          <button style={{position:"absolute",right:"-18px",top:"50%",transform:"translateY(-50%)",width:"40px",height:"40px",borderRadius:"50%",background:"#0B0F17",border:"1px solid rgba(255,255,255,0.1)",boxShadow:"0 6px 18px rgba(255,255,255,0.1)",display:"flex",alignItems:"center",justifyContent:"center",cursor:"pointer"}}><ChevronRight size={18} style={{color:"#AEB6C6"}}/></button>
        </div>
      </div>

      {/* ===== HISTORY / BACKGROUND ===== */}
      <div style={{maxWidth:"940px",margin:"0 auto",padding:"56px 28px 0"}}>
        <div style={{display:"grid",gridTemplateColumns:isMobile?"1fr":"190px 1fr",gap:isMobile?"22px":"44px",alignItems:"start"}}>
          {/* side thumb + caption */}
          <aside style={{textAlign:"left",borderRight:"1px solid rgba(255,255,255,0.08)",paddingRight:"24px"}}>
            <div style={{width:"100%",height:"110px",borderRadius:"4px",background:"linear-gradient(135deg,#141B2A,#0C1119)",display:"flex",alignItems:"center",justifyContent:"center",marginBottom:"12px"}}>
              <Scale size={30} style={{color:"rgba(15,23,42,0.25)"}}/>
            </div>
            <p style={{fontSize:"11px",color:"#9AA3B4",lineHeight:1.55,margin:"0 0 12px"}}>{A.history.sideCaption}</p>
            <span style={{display:"inline-flex",alignItems:"center",gap:"5px",fontSize:"10px",fontWeight:700,letterSpacing:"0.08em",color:"#60A5FA",cursor:"default"}}><ChevronRight size={11}/> {A.history.sideLabel}</span>
          </aside>
          {/* text */}
          <div>
            <h2 style={{fontFamily:serif,fontSize:"21px",fontWeight:700,color:"#EEF1F7",margin:"0 0 12px"}}>Regulatory Background</h2>
            {A.history.paras.map((p,i)=>(<p key={i} style={{fontSize:"15px",lineHeight:1.78,color:"#C4CCD9",margin:"0 0 14px"}}>{p}</p>))}
            <h2 style={{fontFamily:serif,fontSize:"27px",fontWeight:700,color:"#EEF1F7",lineHeight:1.3,margin:"28px 0 16px",paddingBottom:"16px",borderBottom:"1px solid rgba(15,23,42,0.1)"}}>{A.history.heading}</h2>
            {/* callout */}
            <blockquote style={{margin:"24px 0",padding:"6px 0 6px 22px",borderLeft:"3px solid #2563EB"}}>
              <p style={{fontFamily:serif,fontStyle:"italic",fontSize:"19px",lineHeight:1.55,color:"#EEF1F7",margin:0}}>{A.callout}</p>
            </blockquote>
          </div>
        </div>
      </div>

      {/* ===== PENALTIES ===== */}
      <div style={{maxWidth:"940px",margin:"40px auto 0",padding:"0 28px"}}>
        <div style={{maxWidth:"706px",marginLeft:"auto"}}>
          <h2 style={{fontFamily:serif,fontSize:"21px",fontWeight:700,color:"#EEF1F7",margin:"0 0 16px"}}>Penalties Under the Act</h2>
          <div style={{border:"1px solid rgba(15,23,42,0.1)",borderRadius:"8px",overflow:"hidden"}}>
            {A.penalties.map((p,i)=>(
              <div key={i} style={{display:"flex",alignItems:"center",gap:"14px",padding:"14px 16px",borderBottom:i<A.penalties.length-1?"1px solid rgba(15,23,42,0.07)":"none"}}>
                <span style={{fontSize:"11px",fontWeight:700,color:"#DC2626",fontFamily:"JetBrains Mono, monospace",minWidth:"34px"}}>{p.ref}</span>
                <span style={{flex:1,fontSize:"13.5px",color:"#DCE2EC"}}>{p.offense}</span>
                <span style={{fontSize:"12px",fontWeight:600,color:"#AEB6C6",textAlign:"right"}}>{p.penalty}</span>
              </div>
            ))}
          </div>
        </div>
      </div>
      </>}

      {/* ===== REGIONAL COMPARISON (live from /transfer-rules) ===== */}
      {regionRules.length>0 && (
      <div style={{maxWidth:"940px",margin:"56px auto 0",padding:"0 28px"}}>
        <div style={{maxWidth:"706px",marginLeft:"auto"}}>
          <h2 style={{fontFamily:serif,fontSize:"21px",fontWeight:700,color:"#EEF1F7",margin:"0 0 6px"}}>How the Region Compares</h2>
          <p style={{fontSize:"14px",color:"#9AA3B4",margin:"0 0 18px"}}>Cross-border transfer of sensitive data across ASEAN jurisdictions — derived from the validated corpus.</p>
          {focus && (
            <div style={{border:"1.5px solid rgba(96,165,250,0.35)",borderRadius:"12px",padding:"15px 17px",marginBottom:"12px",background:"rgba(96,165,250,0.06)"}}>
              <div style={{display:"flex",alignItems:"center",gap:"10px",marginBottom:"7px"}}>
                <span style={{fontSize:"19px"}}>{focus.flag}</span>
                <span style={{fontSize:"14px",fontWeight:700,color:"#EEF1F7"}}>{focus.name}</span>
                <span style={{fontSize:"10px",fontWeight:700,color:"#60A5FA",background:"rgba(96,165,250,0.14)",padding:"2px 8px",borderRadius:"20px",letterSpacing:"0.05em"}}>IN FOCUS</span>
                <div style={{flex:1}}/>
                <span style={{fontSize:"11px",fontWeight:700,color:frictionColor[focus.friction]}}>{focus.friction} friction</span>
              </div>
              <p style={{fontSize:"13px",color:"#AEB6C6",margin:0,lineHeight:1.55}}>{focus.summary}</p>
            </div>
          )}
          <div style={{display:"grid",gridTemplateColumns:isMobile?"1fr":"1fr 1fr",gap:"12px"}}>
            {otherRules.map(c=>(
              <div key={c.key} style={{border:"1px solid rgba(255,255,255,0.09)",borderRadius:"12px",padding:"14px",background:"#0B0F17"}}>
                <div style={{display:"flex",alignItems:"center",gap:"8px",marginBottom:"7px"}}>
                  <span style={{fontSize:"16px"}}>{c.flag}</span>
                  <span style={{fontSize:"13px",fontWeight:700,color:"#EEF1F7"}}>{c.name}</span>
                  <div style={{flex:1}}/>
                  <span style={{fontSize:"10px",fontWeight:700,color:frictionColor[c.friction],background:frictionColor[c.friction]+"22",padding:"2px 8px",borderRadius:"20px"}}>{c.friction}</span>
                </div>
                <p style={{fontSize:"12px",color:"#9AA3B4",margin:0,lineHeight:1.55}}>{c.summary}</p>
              </div>
            ))}
          </div>
        </div>
      </div>
      )}

      {/* ===== TAGS + ACTIONS ===== */}
      <div style={{maxWidth:"940px",margin:"48px auto 0",padding:"0 28px"}}>
        <div style={{maxWidth:"706px",marginLeft:"auto"}}>
          <div style={{display:"flex",gap:"8px",flexWrap:"wrap",marginBottom:"20px"}}>
            {A.tags.map(t=>(<span key={t} style={{fontSize:"10px",fontWeight:700,letterSpacing:"0.08em",textTransform:"uppercase",color:"#9AA3B4",border:"1px solid rgba(15,23,42,0.14)",borderRadius:"4px",padding:"5px 10px"}}>{t}</span>))}
          </div>
          <div style={{display:"flex",gap:"10px",flexWrap:"wrap"}}>
            <button onClick={exportArticle} style={{display:"inline-flex",alignItems:"center",gap:"7px",fontSize:"12px",fontWeight:600,color:"#EEF1F7",background:"#0B0F17",border:"1px solid rgba(255,255,255,0.14)",borderRadius:"24px",padding:"8px 16px",cursor:"pointer"}}><Download size={14}/> Export</button>
            <button onClick={shareArticle} style={{display:"inline-flex",alignItems:"center",gap:"7px",fontSize:"12px",fontWeight:600,color:"#fff",background:"#2563EB",border:"none",borderRadius:"24px",padding:"8px 18px",cursor:"pointer"}}><Share2 size={14}/> {copied?"Link copied!":"Share"}</button>
            <button onClick={tweetArticle} style={{display:"inline-flex",alignItems:"center",gap:"7px",fontSize:"12px",fontWeight:600,color:"#fff",background:"#0EA5E9",border:"none",borderRadius:"24px",padding:"8px 18px",cursor:"pointer"}}><Share2 size={14}/> Tweet</button>
          </div>
        </div>
      </div>

      {/* ===== CITED PROVISIONS (real, from result.citations) ===== */}
      {provisions.length>0 && (
      <div style={{background:"#0C1119",marginTop:"56px",borderTop:"1px solid rgba(255,255,255,0.07)"}}>
        <div style={{maxWidth:"820px",margin:"0 auto",padding:"44px 28px 52px"}}>
          <div style={{display:"flex",alignItems:"center",justifyContent:"center",gap:"10px",marginBottom:"32px"}}>
            <h2 style={{fontFamily:serif,fontSize:"22px",fontWeight:700,color:"#EEF1F7",margin:0}}>Cited Provisions</h2>
            <span style={{fontSize:"12px",fontWeight:700,color:"#fff",background:"#2563EB",borderRadius:"50%",width:"22px",height:"22px",display:"flex",alignItems:"center",justifyContent:"center"}}>{provisions.length}</span>
          </div>
          <div style={{display:"flex",flexDirection:"column",gap:"20px"}}>
            {provisions.map((c)=>{
              let host=""; try{ host=new URL(c.url).hostname; }catch{}
              return (
                <div key={c.n} style={{display:"flex",gap:"14px"}}>
                  <div style={{width:"38px",height:"38px",borderRadius:"50%",background:"#0B0F17",border:"1px solid rgba(255,255,255,0.1)",display:"flex",alignItems:"center",justifyContent:"center",flexShrink:0,overflow:"hidden"}}>
                    {host
                      ? <img src={`https://www.google.com/s2/favicons?domain=${host}&sz=64`} alt="" width={20} height={20} style={{objectFit:"contain"}} onError={e=>{(e.currentTarget as HTMLImageElement).style.display="none";}}/>
                      : <span style={{fontSize:"11px",fontWeight:700,color:"#60A5FA"}}>{c.n}</span>}
                  </div>
                  <div style={{flex:1}}>
                    <div style={{display:"flex",alignItems:"center",gap:"10px",marginBottom:"5px"}}>
                      <span style={{fontSize:"12px",fontWeight:700,letterSpacing:"0.04em",textTransform:"uppercase",color:"#EEF1F7"}}>{c.instrument}</span>
                      <span style={{fontSize:"11px",color:"#94A3B8",fontFamily:"JetBrains Mono, monospace"}}>{c.jurisdiction}</span>
                      {c.live&&<span style={{fontSize:"9px",fontWeight:700,color:"#34D399",background:"rgba(52,211,153,0.14)",padding:"1px 6px",borderRadius:"10px"}}>LIVE</span>}
                    </div>
                    <p style={{fontSize:"14px",lineHeight:1.65,color:"#AEB6C6",margin:"0 0 6px",fontFamily:serif}}>{c.snippet}</p>
                    <a href={c.url} target="_blank" rel="noreferrer" style={{fontSize:"10px",fontWeight:700,letterSpacing:"0.1em",textTransform:"uppercase",color:"#60A5FA",textDecoration:"none"}}>View Source ↗</a>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
      )}

      {/* ===== RELATED ANALYSIS (dark) — real cited sources for this answer ===== */}
      {(() => {
        const GRAD = [["#FEE2E2","#FECACA","#DC2626"],["#FFEDD5","#FED7AA","#EA580C"],["#DBEAFE","#BFDBFE","#2563EB"]];
        const cites = (result?.citations ?? []).slice(0, 3);
        if (!cites.length) return null; // no fabricated "related" cards when there's nothing real to show
        return (
          <div style={{background:"#111827"}}>
            <div style={{maxWidth:"1080px",margin:"0 auto",padding:"48px 28px 56px"}}>
              <h2 style={{fontFamily:serif,fontSize:"22px",fontWeight:700,color:"#fff",textAlign:"center",margin:"0 0 8px"}}>Related Sources</h2>
              <p style={{textAlign:"center",color:"#94A3B8",fontSize:"12px",margin:"0 0 32px"}}>The official sources this analysis is grounded in — open to verify each claim.</p>
              <div style={{display:"grid",gridTemplateColumns:isMobile?"1fr":`repeat(${Math.min(3,cites.length)},1fr)`,gap:"22px"}}>
                {cites.map((c,i)=>{
                  const g = GRAD[i % 3];
                  return (
                    <a key={i} href={c.url} target="_blank" rel="noreferrer" style={{display:"block",textDecoration:"none",borderRadius:"8px",overflow:"hidden",background:"#0B0F17"}}>
                      <div style={{height:"130px",background:"linear-gradient(135deg,"+g[0]+","+g[1]+")",display:"flex",alignItems:"center",justifyContent:"center",position:"relative",overflow:"hidden"}}>
                        <FileText size={34} style={{color:"rgba(15,23,42,0.18)"}}/>
                        {/* Real preview image of the actual cited source page; falls back to the gradient on error */}
                        <img src={`https://image.thum.io/get/width/600/crop/360/${c.url}`} alt="" loading="lazy"
                          style={{position:"absolute",inset:0,width:"100%",height:"100%",objectFit:"cover"}}
                          onError={e=>{(e.currentTarget as HTMLImageElement).style.display="none";}}/>
                        <span style={{position:"absolute",top:"12px",left:"12px",zIndex:2,fontSize:"10px",fontWeight:700,letterSpacing:"0.05em",textTransform:"uppercase",color:"#fff",background:c.live?"#047857":g[2],padding:"4px 9px",borderRadius:"4px"}}>{c.live?"Live Source":c.jurisdiction}</span>
                        <span style={{position:"absolute",top:"12px",right:"12px",zIndex:2,fontSize:"10px",fontWeight:700,color:"#fff",background:"rgba(0,0,0,0.5)",padding:"3px 7px",borderRadius:"4px",fontFamily:"JetBrains Mono, monospace"}}>[{c.n}]</span>
                      </div>
                      <div style={{padding:"16px 18px 18px"}}>
                        <h3 style={{fontFamily:serif,fontSize:"16px",fontWeight:700,color:"#EEF1F7",margin:"0 0 8px",lineHeight:1.4}}>{c.instrument}</h3>
                        <p style={{fontSize:"12px",color:"#9AA3B4",margin:"0 0 12px",lineHeight:1.5,display:"-webkit-box",WebkitLineClamp:3,WebkitBoxOrient:"vertical",overflow:"hidden"}}>{c.snippet}</p>
                        <span style={{display:"inline-flex",alignItems:"center",gap:"5px",fontSize:"11px",fontWeight:700,letterSpacing:"0.08em",textTransform:"uppercase",color:g[2]}}>Open source <ChevronRight size={13}/></span>
                      </div>
                    </a>
                  );
                })}
              </div>
            </div>
          </div>
        );
      })()}

      {/* ===== FOOTER ===== */}
      <div style={{borderTop:"1px solid rgba(255,255,255,0.1)",marginTop:"32px"}}>
        <div style={{maxWidth:"706px",margin:"0 auto",padding:"32px 28px 56px",textAlign:"center"}}>
          <div style={{display:"flex",gap:"12px",justifyContent:"center",flexWrap:"wrap"}}>
            <button onClick={onSimulate} style={{display:"inline-flex",alignItems:"center",gap:"8px",fontSize:"13px",fontWeight:600,color:"#fff",background:"#2563EB",border:"none",borderRadius:"10px",padding:"11px 22px",cursor:"pointer"}}>
              <FlaskConical size={15}/> Run a Simulation
            </button>
            <button onClick={onBack} style={{display:"inline-flex",alignItems:"center",gap:"8px",fontSize:"13px",fontWeight:600,color:"#60A5FA",background:"#0B0F17",border:"1px solid #2563EB",borderRadius:"10px",padding:"11px 22px",cursor:"pointer"}}>
              <MessageSquare size={15}/> Ask another question
            </button>
          </div>
          <p style={{fontSize:"11px",color:"#94A3B8",margin:"18px 0 0",lineHeight:1.6}}>
            AILA · Regulatory Intelligence — generated analysis for informational purposes only, not legal advice.
          </p>
        </div>
      </div>
    </div>
  );
}
