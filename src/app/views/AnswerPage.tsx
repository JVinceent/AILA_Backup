import { useState, useEffect } from "react";
import ailaLogo from "../../assets/aila-logo.png";
import { FlaskConical, Globe, MessageSquare, ChevronRight, Link, FileText, Scale, Share2, ChevronLeft, Eye, MessageCircle, Download } from "lucide-react";
import { downloadTextFile } from "../lib/download";
import { useIsMobile } from "../lib/useIsMobile";
import type { RagResult, RichResponse, TransferRule } from "../types";
import { API_BASE } from "../lib/api";
import { withAlpha } from "../lib/colors";

// Windows draws flag emoji as two letters, so turn them into the country code and show a real flag.
const Flag = ({ emoji, width }: { emoji: string; width: number }) => {
  const code = [...emoji].map((c) => String.fromCharCode(c.codePointAt(0)! - 0x1f1e6 + 97)).join("");
  if (!/^[a-z]{2}$/.test(code)) return <span>{emoji}</span>;
  return <img src={`https://flagcdn.com/${code}.svg`} alt="" width={width} height={Math.round(width * 2 / 3)}
    style={{ objectFit: "cover", borderRadius: "2px", border: "1px solid var(--ui-line)", flexShrink: 0 }} />;
};

// The server gives a default rating when it has no provisions for a country.
const hasNoData = (r: { summary: string }) => /^no cross-border/i.test(r.summary);

// One plain-language reading of the comparison. Countries with no provisions on file are
// named separately, because their rating is a default and not a finding.
const compareSummary = (rules: { name: string; friction: string; summary: string }[]) => {
  const list = new Intl.ListFormat("en", { type: "conjunction" });
  const empty = rules.filter(hasNoData);
  const parts = ["High", "Medium", "Low"].flatMap((level) => {
    const names = rules.filter((r) => r.friction === level && !empty.includes(r)).map((r) => r.name);
    return names.length ? [`${list.format(names)} ${names.length > 1 ? "show" : "shows"} ${level.toLowerCase()} friction for moving data out.`] : [];
  });
  if (empty.length) parts.push(`Transfer rules for ${list.format(empty.map((r) => r.name))} have not been added yet.`);
  return parts.join(" ");
};

const hostOf = (url: string) => { try { return new URL(url).hostname.replace(/^www\./, ""); } catch { return "source"; } };
// A PDF read as plain text leaves replacement characters behind; do not quote that as law.
const isUnreadable = (t: string) => (t.match(/\uFFFD/g)?.length ?? 0) > 3;
// Drop a leading section number that the heading above already shows.
const quoteText = (t: string, section: string) => {
  const num = section.replace(/^Section\s+/i, "");
  return num && t.startsWith(num + " ") ? t.slice(num.length + 1) : t;
};

// A source filed under several agreements arrives as "A // B // C": show the first and count the rest.
const shortTitle = (t: string) => {
  const [first, ...rest] = t.split(" // ");
  return rest.length ? `${first} +${rest.length} more` : first;
};

export const SME_RICH_RESPONSE: RichResponse = {
  summary: "Yes — you can store Filipino users’ health data on AWS Singapore, but only under strict compliance conditions. The Philippine Data Privacy Act classifies health data as sensitive personal information, making cross-border storage permissible only with strong safeguards.",
  verdict: { label: "Conditionally Permitted", color: "var(--c-b45309-text)", bg: "var(--c-f59e0b-090-bg)" },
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
  const frictionColor:Record<string,string>={Low:"var(--c-34d399-text)",Medium:"var(--c-f59e0b-text)",High:"var(--c-f87171-text)"};
  const A = ARTICLE;
  const isMobile = useIsMobile();

  // Live regional comparison (derived from the DB via /transfer-rules).
  const [regionRules,setRegionRules]=useState<TransferRule[]>([]);
  useEffect(()=>{
    const base=API_BASE;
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
    <div className="aila-dark-page" style={{position:"absolute",inset:0,background:"var(--c-0b0f17-bg)",overflowY:"auto",zIndex:50,fontFamily:"Inter, sans-serif"}}>
      {/* ===== CLEAN HEADER ===== */}
      <div style={{position:"sticky",top:0,zIndex:20,background:"var(--c-090c12-820-bg)",backdropFilter:"blur(12px)",borderBottom:"1px solid var(--c-ffffff-100-border)"}}>
        <div style={{maxWidth:"1080px",margin:"0 auto",padding:"14px 28px",display:"flex",alignItems:"center",gap:"16px"}}>
          <button onClick={onBack} style={{display:"flex",alignItems:"center",gap:"7px",fontSize:"13px",fontWeight:500,color:"var(--c-aeb6c6-text)",background:"none",border:"none",cursor:"pointer"}}>
            <ChevronLeft size={16}/> Back to Assistant
          </button>
          <div style={{flex:1}}/>
          <img src={ailaLogo} alt="AILA" style={{height:"20px",width:"auto",objectFit:"contain",filter:"brightness(0) invert(1)"}}/>
        </div>
      </div>

      {/* ===== HERO ===== */}
      <div style={{position:"relative",minHeight:"360px",display:"flex",alignItems:"center",justifyContent:"center",overflow:"hidden",background:"#14306b"}}>
        <div style={{position:"relative",textAlign:"center",padding:"56px 28px",maxWidth:"760px"}}>
          <span style={{display:"inline-block",fontSize:"10px",fontWeight:700,letterSpacing:"0.18em",color:"#fff",border:"1px solid rgba(255,255,255,0.6)",borderRadius:"3px",padding:"5px 12px",marginBottom:"22px"}}>
            {result ? (result.grounded ? "GROUNDED ANSWER" : "LOW-CONFIDENCE ANSWER") : "DATA PRIVACY"}
          </span>
          <h1 style={{fontFamily:serif,fontSize:isMobile?"26px":"42px",lineHeight:1.2,fontWeight:700,color:"#fff",margin:"0 0 22px",letterSpacing:"-0.01em"}}>{query}</h1>
          <div style={{display:"flex",alignItems:"center",justifyContent:"center",gap:"22px",color:"rgba(255,255,255,0.88)",fontSize:"12px"}}>
            {result ? (
              <>
                <span>{Math.round(result.confidence*100)}% confidence</span>
                <span style={{display:"inline-flex",alignItems:"center",gap:"6px"}}><MessageCircle size={13}/> {result.citations.length} citations</span>
                <span style={{display:"inline-flex",alignItems:"center",gap:"6px"}}>{result.retrieved} excerpts retrieved</span>
                {!!result.sourcesAdded&&<span style={{display:"inline-flex",alignItems:"center",gap:"6px",border:"1px solid rgba(255,255,255,0.45)",borderRadius:"20px",padding:"3px 10px"}}><Globe size={12}/> {result.sourcesAdded} scraped live</span>}
              </>
            ) : (
              <>
                <span>{A.date}</span>
                <span style={{display:"inline-flex",alignItems:"center",gap:"6px"}}><Eye size={13}/> {A.views}</span>
                <span style={{display:"inline-flex",alignItems:"center",gap:"6px"}}><MessageCircle size={13}/> {CITED_PROVISIONS.length}</span>
                <span style={{display:"inline-flex",alignItems:"center",gap:"6px",border:"1px solid rgba(255,255,255,0.45)",borderRadius:"20px",padding:"4px 12px"}}><Share2 size={12}/> Share</span>
              </>
            )}
          </div>
        </div>
      </div>

      {/* ===== ARTICLE BODY ===== */}
      <div style={{maxWidth:"940px",margin:"0 auto",padding:"56px 28px 0"}}>
        <div style={{display:"grid",gridTemplateColumns:isMobile?"1fr":"190px 1fr",gap:isMobile?"22px":"44px",alignItems:"start"}}>
          {/* author card */}
          <aside style={{position:"sticky",top:"28px",textAlign:"center",borderRight:"1px solid var(--c-ffffff-080-border)",paddingRight:"24px"}}>
            <div style={{width:"72px",height:"72px",borderRadius:"50%",margin:"0 auto 14px",background:"linear-gradient(135deg,var(--c-2563eb-bg),var(--c-2563eb-bg))",display:"flex",alignItems:"center",justifyContent:"center",color:"var(--c-ffffff-on)",fontWeight:700,fontSize:"22px",fontFamily:serif}}>{A.author.initials}</div>
            <p style={{fontSize:"11px",fontWeight:700,letterSpacing:"0.1em",textTransform:"uppercase",color:"var(--c-eef1f7-text)",margin:"0 0 3px"}}>{A.author.name}</p>
            <p style={{fontSize:"11px",color:"var(--c-94a3b8-text)",margin:"0 0 14px"}}>{A.author.role}</p>
            <div style={{display:"flex",justifyContent:"center",gap:"8px",marginBottom:"16px"}}>
              {["f","t","in"].map(s=>(<span key={s} style={{width:"24px",height:"24px",borderRadius:"50%",border:"1px solid var(--c-ffffff-120-border)",display:"flex",alignItems:"center",justifyContent:"center",fontSize:"10px",color:"var(--c-9aa3b4-text)"}}>{s}</span>))}
            </div>
            <span style={{display:"inline-block",fontSize:"10px",fontWeight:700,letterSpacing:"0.12em",color:"var(--c-60a5fa-text)",borderBottom:"1px solid var(--c-1d4ed8-300-border)",paddingBottom:"3px",marginBottom:"18px",cursor:"default"}}>ALL SOURCES</span>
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
                  <div style={{display:"inline-block",fontSize:"11px",fontWeight:700,letterSpacing:"0.06em",textTransform:"uppercase",color:"var(--c-60a5fa-text)",background:"var(--c-1e3a5f-080-bg)",border:"1px solid var(--c-1e3a5f-200-border)",borderRadius:"20px",padding:"5px 12px",marginBottom:"16px",fontFamily:"IBM Plex Sans, sans-serif"}}>{result.verdict}</div>
                )}
                {/* direct answer */}
                <p style={{fontSize:"18px",lineHeight:1.75,color:"var(--c-dce2ec-text)",margin:"0 0 24px",fontFamily:serif}}>{result.summary||result.answer}</p>
                {!result.grounded&&(
                  <div style={{fontSize:"13px",color:"var(--c-fcd34d-text)",background:"var(--c-f59e0b-100-bg)",border:"1px solid var(--c-f59e0b-250-border)",borderRadius:"8px",padding:"10px 14px",marginBottom:"24px"}}>
                    ⚠ Limited evidence in the corpus for this question — treat the answer as indicative and verify against the cited sources.
                  </div>
                )}
                {/* key points */}
                {result.keyPoints&&result.keyPoints.length>0&&(
                  <div style={{marginBottom:"24px"}}>
                    <h2 style={{fontFamily:serif,fontSize:"21px",fontWeight:700,color:"var(--c-eef1f7-text)",margin:"0 0 12px"}}>{/condition/i.test(result.verdict??"")?"Conditions to meet":"Key Points"}</h2>
                    <div style={{display:"flex",flexDirection:"column",gap:"10px"}}>
                      {result.keyPoints.map((kp,i)=>(
                        <div key={i} style={{display:"flex",gap:"12px"}}>
                          <span style={{flexShrink:0,width:"22px",height:"22px",borderRadius:"50%",background:"var(--c-1e3a5f-080-bg)",color:"var(--c-60a5fa-text)",fontSize:"11px",fontWeight:700,display:"flex",alignItems:"center",justifyContent:"center",fontFamily:"JetBrains Mono, monospace"}}>{i+1}</span>
                          <div>
                            <p style={{fontSize:"14px",fontWeight:700,color:"var(--c-eef1f7-text)",margin:"0 0 2px"}}>{kp.heading}{kp.citations&&kp.citations.length>0&&<span style={{fontSize:"11px",fontWeight:600,color:"var(--c-60a5fa-text)",marginLeft:"6px"}}>{kp.citations.map(n=>`[${n}]`).join("")}</span>}</p>
                            {kp.detail&&<p style={{fontSize:"14px",lineHeight:1.65,color:"var(--c-aeb6c6-text)",margin:0}}>{kp.detail}</p>}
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
                      <div style={{borderRadius:"10px",padding:"14px 16px",background:"var(--c-b91c1c-050-bg)",border:"1px solid var(--c-b91c1c-180-border)"}}>
                        <p style={{fontSize:"11px",fontWeight:700,letterSpacing:"0.08em",textTransform:"uppercase",color:"var(--c-f87171-text)",margin:"0 0 8px",fontFamily:"IBM Plex Sans, sans-serif"}}>Risks</p>
                        <ul style={{margin:0,paddingLeft:"16px",display:"flex",flexDirection:"column",gap:"5px"}}>
                          {result.risks.map((x,i)=>(<li key={i} style={{fontSize:"13px",lineHeight:1.55,color:"var(--c-fca5a5-text)"}}>{x}</li>))}
                        </ul>
                      </div>
                    )}
                    {result.recommendations&&result.recommendations.length>0&&(
                      <div style={{borderRadius:"10px",padding:"14px 16px",background:"var(--c-047857-050-bg)",border:"1px solid var(--c-047857-180-border)"}}>
                        <p style={{fontSize:"11px",fontWeight:700,letterSpacing:"0.08em",textTransform:"uppercase",color:"var(--c-34d399-text)",margin:"0 0 8px",fontFamily:"IBM Plex Sans, sans-serif"}}>Recommendations</p>
                        <ul style={{margin:0,paddingLeft:"16px",display:"flex",flexDirection:"column",gap:"5px"}}>
                          {result.recommendations.map((x,i)=>(<li key={i} style={{fontSize:"13px",lineHeight:1.55,color:"var(--c-6ee7b7-text)"}}>{x}</li>))}
                        </ul>
                      </div>
                    )}
                  </div>
                )}
              </>
            ) : (
              <>
                <p style={{fontSize:"18px",lineHeight:1.7,color:"var(--c-dce2ec-text)",margin:"0 0 34px",fontFamily:serif}}>{A.lead}</p>
                {A.body.map((s,i)=>(
                  <div key={i} style={{marginBottom:"30px"}}>
                    <h2 style={{fontFamily:serif,fontSize:"21px",fontWeight:700,color:"var(--c-eef1f7-text)",margin:"0 0 12px"}}>{s.heading}</h2>
                    {s.paras.map((p,j)=>(<p key={j} style={{fontSize:"15px",lineHeight:1.78,color:"var(--c-c4ccd9-text)",margin:"0 0 14px"}}>{p}</p>))}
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
          <div style={{border:"1px solid var(--c-ffffff-100-border)",borderRadius:"6px",overflow:"hidden",background:"var(--c-0f1522-bg)"}}>
            <div style={{display:"flex",alignItems:"center",gap:"10px",padding:"12px 18px",borderBottom:"1px solid var(--c-ffffff-080-border)"}}>
              <FileText size={14} style={{color:"var(--c-f87171-text)"}}/>
              <span style={{fontSize:"12px",fontWeight:600,color:"var(--c-e2e8f0-text)"}}>{PDF_SNIPPET.filename}</span>
              <span style={{fontSize:"11px",color:"var(--c-ffffff-400-text)"}}>· {PDF_SNIPPET.section}</span>
            </div>
            <div style={{padding:"20px 22px 24px 200px",fontFamily:"JetBrains Mono, monospace",fontSize:"12px",lineHeight:1.9}}>
              {PDF_SNIPPET.lines.map((ln,i)=>(
                <div key={i} style={{display:"flex",gap:"14px",background:ln.hl?"var(--c-facc15-160-bg)":"transparent",margin:"0 -8px",padding:"0 8px",borderRadius:"3px"}}>
                  <span style={{color:"var(--c-ffffff-250-text)",userSelect:"none",minWidth:"18px",textAlign:"right"}}>{i+1}</span>
                  <span style={{color:ln.hl?"var(--c-fde68a-text)":"var(--c-e2e8f0-700-text)",whiteSpace:"pre"}}>{ln.t}</span>
                </div>
              ))}
            </div>
          </div>
          {/* pull-quote card */}
          <div style={{position:"absolute",top:"54px",left:"0",width:"190px",background:"var(--c-0b0f17-bg)",border:"1px solid var(--c-0f172a-100-border)",borderRadius:"4px",padding:"18px 18px 16px",boxShadow:"0 16px 40px var(--c-0f172a-180-shadow)"}}>
            <p style={{fontFamily:serif,fontStyle:"italic",fontSize:"14px",lineHeight:1.55,color:"var(--c-dce2ec-text)",margin:"0 0 12px"}}>{A.pullQuote.text}</p>
            <p style={{fontSize:"10px",color:"var(--c-94a3b8-text)",margin:0,lineHeight:1.4}}>{A.pullQuote.cite}</p>
          </div>
          {/* arrows */}
          <button style={{position:"absolute",left:"-18px",top:"50%",transform:"translateY(-50%)",width:"40px",height:"40px",borderRadius:"50%",background:"var(--c-0b0f17-bg)",border:"1px solid var(--c-ffffff-100-border)",boxShadow:"0 6px 18px var(--c-ffffff-100-shadow)",display:"flex",alignItems:"center",justifyContent:"center",cursor:"pointer"}}><ChevronLeft size={18} style={{color:"var(--c-aeb6c6-text)"}}/></button>
          <button style={{position:"absolute",right:"-18px",top:"50%",transform:"translateY(-50%)",width:"40px",height:"40px",borderRadius:"50%",background:"var(--c-0b0f17-bg)",border:"1px solid var(--c-ffffff-100-border)",boxShadow:"0 6px 18px var(--c-ffffff-100-shadow)",display:"flex",alignItems:"center",justifyContent:"center",cursor:"pointer"}}><ChevronRight size={18} style={{color:"var(--c-aeb6c6-text)"}}/></button>
        </div>
      </div>

      {/* ===== HISTORY / BACKGROUND ===== */}
      <div style={{maxWidth:"940px",margin:"0 auto",padding:"56px 28px 0"}}>
        <div style={{display:"grid",gridTemplateColumns:isMobile?"1fr":"190px 1fr",gap:isMobile?"22px":"44px",alignItems:"start"}}>
          {/* side thumb + caption */}
          <aside style={{textAlign:"left",borderRight:"1px solid var(--c-ffffff-080-border)",paddingRight:"24px"}}>
            <div style={{width:"100%",height:"110px",borderRadius:"4px",background:"linear-gradient(135deg,var(--c-141b2a-bg),var(--c-0c1119-bg))",display:"flex",alignItems:"center",justifyContent:"center",marginBottom:"12px"}}>
              <Scale size={30} style={{color:"var(--c-0f172a-250-text)"}}/>
            </div>
            <p style={{fontSize:"11px",color:"var(--c-9aa3b4-text)",lineHeight:1.55,margin:"0 0 12px"}}>{A.history.sideCaption}</p>
            <span style={{display:"inline-flex",alignItems:"center",gap:"5px",fontSize:"10px",fontWeight:700,letterSpacing:"0.08em",color:"var(--c-60a5fa-text)",cursor:"default"}}><ChevronRight size={11}/> {A.history.sideLabel}</span>
          </aside>
          {/* text */}
          <div>
            <h2 style={{fontFamily:serif,fontSize:"21px",fontWeight:700,color:"var(--c-eef1f7-text)",margin:"0 0 12px"}}>Regulatory Background</h2>
            {A.history.paras.map((p,i)=>(<p key={i} style={{fontSize:"15px",lineHeight:1.78,color:"var(--c-c4ccd9-text)",margin:"0 0 14px"}}>{p}</p>))}
            <h2 style={{fontFamily:serif,fontSize:"27px",fontWeight:700,color:"var(--c-eef1f7-text)",lineHeight:1.3,margin:"28px 0 16px",paddingBottom:"16px",borderBottom:"1px solid var(--c-0f172a-100-border)"}}>{A.history.heading}</h2>
            {/* callout */}
            <blockquote style={{margin:"24px 0",padding:"6px 0 6px 22px",borderLeft:"3px solid var(--c-2563eb-border)"}}>
              <p style={{fontFamily:serif,fontStyle:"italic",fontSize:"19px",lineHeight:1.55,color:"var(--c-eef1f7-text)",margin:0}}>{A.callout}</p>
            </blockquote>
          </div>
        </div>
      </div>

      {/* ===== PENALTIES ===== */}
      <div style={{maxWidth:"940px",margin:"40px auto 0",padding:"0 28px"}}>
        <div style={{marginLeft:isMobile?0:"234px"}}>
          <h2 style={{fontFamily:serif,fontSize:"21px",fontWeight:700,color:"var(--c-eef1f7-text)",margin:"0 0 16px"}}>Penalties Under the Act</h2>
          <div style={{border:"1px solid var(--c-0f172a-100-border)",borderRadius:"8px",overflow:"hidden"}}>
            {A.penalties.map((p,i)=>(
              <div key={i} style={{display:"flex",alignItems:"center",gap:"14px",padding:"14px 16px",borderBottom:i<A.penalties.length-1?"1px solid var(--c-0f172a-070-border)":"none"}}>
                <span style={{fontSize:"11px",fontWeight:700,color:"var(--c-dc2626-text)",fontFamily:"JetBrains Mono, monospace",minWidth:"34px"}}>{p.ref}</span>
                <span style={{flex:1,fontSize:"13.5px",color:"var(--c-dce2ec-text)"}}>{p.offense}</span>
                <span style={{fontSize:"12px",fontWeight:600,color:"var(--c-aeb6c6-text)",textAlign:"right"}}>{p.penalty}</span>
              </div>
            ))}
          </div>
        </div>
      </div>
      </>}

      {/* ===== REGIONAL COMPARISON (live from /transfer-rules) ===== */}
      {regionRules.length>0 && (
      <div style={{maxWidth:"940px",margin:"56px auto 0",padding:"0 28px"}}>
        <div style={{marginLeft:isMobile?0:"234px"}}>
          <h2 style={{fontFamily:serif,fontSize:"21px",fontWeight:700,color:"var(--c-eef1f7-text)",margin:"0 0 6px"}}>How the Region Compares</h2>
          <p style={{fontSize:"14px",color:"var(--c-9aa3b4-text)",margin:"0 0 18px"}}>{compareSummary(regionRules)}</p>
          {focus && (
            <div style={{border:"1.5px solid var(--c-60a5fa-350-border)",borderRadius:"12px",padding:"15px 17px",marginBottom:"12px",background:"var(--c-60a5fa-060-bg)"}}>
              <div style={{display:"flex",alignItems:"center",gap:"10px",marginBottom:"7px"}}>
                <Flag emoji={focus.flag} width={26}/>
                <span style={{fontSize:"14px",fontWeight:700,color:"var(--c-eef1f7-text)"}}>{focus.name}</span>
                <span style={{fontSize:"10px",fontWeight:700,color:"var(--c-60a5fa-text)",background:"var(--c-60a5fa-140-bg)",padding:"2px 8px",borderRadius:"20px",letterSpacing:"0.05em"}}>IN FOCUS</span>
                <div style={{flex:1}}/>
                <span style={{fontSize:"11px",fontWeight:700,color:hasNoData(focus)?"var(--c-94a3b8-text)":frictionColor[focus.friction]}}>{hasNoData(focus)?"No data":`${focus.friction} friction`}</span>
              </div>
              <p style={{fontSize:"13px",color:"var(--c-aeb6c6-text)",margin:0,lineHeight:1.55}}>{focus.summary}</p>
            </div>
          )}
          <div style={{display:"grid",gridTemplateColumns:isMobile?"1fr":"1fr 1fr",gap:"12px"}}>
            {otherRules.map(c=>(
              <div key={c.key} style={{border:"1px solid var(--c-ffffff-090-border)",borderRadius:"12px",padding:"14px",background:"var(--c-0b0f17-bg)"}}>
                <div style={{display:"flex",alignItems:"center",gap:"8px",marginBottom:"7px"}}>
                  <Flag emoji={c.flag} width={22}/>
                  <span style={{fontSize:"13px",fontWeight:700,color:"var(--c-eef1f7-text)"}}>{c.name}</span>
                  <div style={{flex:1}}/>
                  <span style={{fontSize:"10px",fontWeight:700,color:hasNoData(c)?"var(--c-94a3b8-text)":frictionColor[c.friction],background:hasNoData(c)?"var(--ui-line)":withAlpha(frictionColor[c.friction],"22"),padding:"2px 8px",borderRadius:"20px"}}>{hasNoData(c)?"No data":c.friction}</span>
                </div>
                <p style={{fontSize:"12px",color:"var(--c-9aa3b4-text)",margin:0,lineHeight:1.55}}>{c.summary}</p>
              </div>
            ))}
          </div>
        </div>
      </div>
      )}

      {/* ===== TAGS + ACTIONS ===== */}
      <div style={{maxWidth:"940px",margin:"48px auto 0",padding:"0 28px"}}>
        <div style={{marginLeft:isMobile?0:"234px"}}>
          <div style={{display:"flex",gap:"10px",flexWrap:"wrap"}}>
            <button onClick={exportArticle} style={{display:"inline-flex",alignItems:"center",gap:"7px",fontSize:"12px",fontWeight:600,color:"var(--c-eef1f7-text)",background:"var(--c-0b0f17-bg)",border:"1px solid var(--c-ffffff-140-border)",borderRadius:"24px",padding:"8px 16px",cursor:"pointer"}}><Download size={14}/> Export</button>
            <button onClick={shareArticle} style={{display:"inline-flex",alignItems:"center",gap:"7px",fontSize:"12px",fontWeight:600,color:"var(--c-ffffff-on)",background:"var(--c-2563eb-bg)",border:"none",borderRadius:"24px",padding:"8px 18px",cursor:"pointer"}}><Share2 size={14}/> {copied?"Link copied!":"Share"}</button>
            <button onClick={tweetArticle} style={{display:"inline-flex",alignItems:"center",gap:"7px",fontSize:"12px",fontWeight:600,color:"var(--c-ffffff-on)",background:"var(--c-0ea5e9-bg)",border:"none",borderRadius:"24px",padding:"8px 18px",cursor:"pointer"}}><Share2 size={14}/> Tweet</button>
          </div>
        </div>
      </div>

      {/* ===== SOURCES: one card per cited document, on the same column as the answer ===== */}
      {provisions.length>0 && (
      <div style={{maxWidth:"940px",margin:"56px auto 0",padding:"0 28px 56px"}}>
        <div style={{marginLeft:isMobile?0:"234px"}}>
          <h2 style={{fontFamily:serif,fontSize:"21px",fontWeight:700,color:"var(--c-eef1f7-text)",margin:"0 0 6px"}}>Sources</h2>
          <p style={{color:"var(--c-9aa3b4-text)",fontSize:"14px",margin:"0 0 18px"}}>The exact wording behind each numbered claim. Open a document to check it.</p>
          {/* lift, zoom the preview and nudge the arrow so the document header reads as a link */}
          <style>{`
            .src-card { transition: background .2s; }
            .src-card img, .src-arrow { transition: transform .25s cubic-bezier(.22,1,.36,1); }
            .src-card:hover, .src-card:focus-visible { background: var(--ui-line); }
            .src-card:hover img, .src-card:focus-visible img { transform: scale(1.08); }
            .src-card:hover .src-arrow, .src-card:focus-visible .src-arrow { transform: translateX(5px); }
            @media (prefers-reduced-motion: reduce) { .src-card img, .src-arrow { transition: none; } .src-card:hover img, .src-card:focus-visible img { transform: none; } }
          `}</style>
          <div style={{display:"flex",flexDirection:"column",gap:"14px"}}>
            {[...new Set(provisions.map(c=>c.url))].map(url=>{
              const items=provisions.filter(c=>c.url===url);
              const name=items[0].instrument.split(" · ")[0];
              return (
                <div key={url} style={{borderRadius:"12px",overflow:"hidden",border:"1px solid var(--ui-line)",background:"var(--ui-surface)",boxShadow:"0 2px 8px rgba(15,23,42,.06)"}}>
                  <a href={url} target="_blank" rel="noreferrer" className="src-card" style={{display:"flex",alignItems:"center",gap:"16px",padding:"14px 16px",textDecoration:"none",borderBottom:"1px solid var(--c-ffffff-100-border)"}}>
                    <div style={{width:isMobile?"72px":"112px",height:isMobile?"48px":"72px",flexShrink:0,position:"relative",overflow:"hidden",borderRadius:"8px",border:"1px solid var(--c-ffffff-100-border)",display:"flex",alignItems:"center",justifyContent:"center",background:"var(--c-0c1119-bg)"}}>
                      <img src={`https://www.google.com/s2/favicons?domain=${hostOf(url)}&sz=64`} alt="" width={28} height={28}/>
                      <img src={`https://api.microlink.io/?url=${encodeURIComponent(url)}&screenshot=true&meta=false&embed=screenshot.url`} alt="" loading="lazy"
                        style={{position:"absolute",inset:0,width:"100%",height:"100%",objectFit:"cover",objectPosition:"top"}}
                        onError={e=>{(e.currentTarget as HTMLImageElement).style.display="none";}}/>
                    </div>
                    <div style={{flex:1,minWidth:0}}>
                      <h3 title={name} style={{fontFamily:serif,fontSize:"16px",fontWeight:700,color:"var(--c-eef1f7-text)",lineHeight:1.4,margin:"0 0 4px"}}>{shortTitle(name)}</h3>
                      <p style={{fontSize:"12px",color:"var(--c-94a3b8-text)",margin:0}}>{items[0].jurisdiction} · {hostOf(url)} · {items.length} {items.length===1?"excerpt":"excerpts"}{items.some(c=>c.live)?" · Live source":""}</p>
                    </div>
                    <span style={{display:"inline-flex",alignItems:"center",gap:"4px",flexShrink:0,fontSize:"12px",fontWeight:600,color:"var(--c-60a5fa-text)"}}>{isMobile?"":"Open source"} <ChevronRight size={14} className="src-arrow"/></span>
                  </a>
                  {items.map((c,i)=>{ const section=c.instrument.split(" · ").slice(1).join(" · "); return (
                    <div key={c.n} style={{display:"flex",gap:"14px",padding:"16px",borderTop:i?"1px solid var(--ui-line)":"none"}}>
                      <span style={{flexShrink:0,width:"24px",height:"24px",borderRadius:"6px",display:"flex",alignItems:"center",justifyContent:"center",fontSize:"11px",fontWeight:700,color:"var(--c-60a5fa-text)",background:"var(--c-60a5fa-140-bg)",fontFamily:"JetBrains Mono, monospace"}}>{c.n}</span>
                      <div style={{minWidth:0}}>
                        {section&&<p style={{fontSize:"13px",fontWeight:700,color:"var(--c-eef1f7-text)",margin:"0 0 3px"}}>{section}</p>}
                        {isUnreadable(c.snippet)
                          ?<p style={{fontSize:"13px",lineHeight:1.65,color:"var(--c-94a3b8-text)",margin:0,fontStyle:"italic"}}>This text could not be read from the file. Open the source to see it.</p>
                          :<p style={{fontSize:"14px",lineHeight:1.7,color:"var(--c-aeb6c6-text)",margin:0,fontFamily:serif}}>{quoteText(c.snippet,section)}</p>}
                      </div>
                    </div>
                  ); })}
                </div>
              );
            })}
          </div>
        </div>
      </div>
      )}

      {/* ===== FOOTER ===== */}
      <div style={{borderTop:"1px solid var(--c-ffffff-100-border)",marginTop:"32px"}}>
        <div style={{maxWidth:"706px",margin:"0 auto",padding:"32px 28px 56px",textAlign:"center"}}>
          <div style={{display:"flex",gap:"12px",justifyContent:"center",flexWrap:"wrap"}}>
            <button onClick={onSimulate} style={{display:"inline-flex",alignItems:"center",gap:"8px",fontSize:"13px",fontWeight:600,color:"var(--c-ffffff-on)",background:"var(--c-2563eb-bg)",border:"none",borderRadius:"10px",padding:"11px 22px",cursor:"pointer"}}>
              <FlaskConical size={15}/> Run a Simulation
            </button>
            <button onClick={onBack} style={{display:"inline-flex",alignItems:"center",gap:"8px",fontSize:"13px",fontWeight:600,color:"var(--c-60a5fa-text)",background:"var(--c-0b0f17-bg)",border:"1px solid var(--c-2563eb-border)",borderRadius:"10px",padding:"11px 22px",cursor:"pointer"}}>
              <MessageSquare size={15}/> Ask another question
            </button>
          </div>
          <p style={{fontSize:"11px",color:"var(--c-94a3b8-text)",margin:"18px 0 0",lineHeight:1.6}}>
            AILA · Regulatory Intelligence — generated analysis for informational purposes only, not legal advice.
          </p>
        </div>
      </div>
    </div>
  );
}
