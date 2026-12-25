import { Code2, X } from "lucide-react";

export function APIView() {
  const endpoints=[
    {method:"GET",path:"/v1/regulations",desc:"List all tracked regulations with optional country and category filters"},
    {method:"GET",path:"/v1/regulations/{id}",desc:"Retrieve full regulation document with extracted clauses and metadata"},
    {method:"POST",path:"/v1/diff",desc:"Generate semantic diff between two regulation versions"},
    {method:"POST",path:"/v1/simulate",desc:"Run compliance simulation for a given business profile"},
    {method:"GET",path:"/v1/graph",desc:"Export regulatory knowledge graph in JSON or Cytoscape format"},
    {method:"POST",path:"/v1/query",desc:"Natural language query against the regulatory memory layer"},
  ];
  const mc:{[k:string]:string}={GET:"var(--c-10b981-text)",POST:"var(--c-2563eb-text)",DELETE:"var(--c-ef4444-text)"};

  return (
    <div className="max-w-5xl mx-auto px-6 py-8">
      <div className="flex items-center gap-3 mb-6">
        <Code2 size={18} style={{color:"var(--c-60a5fa-text)"}}/>
        <h1 className="text-xl font-semibold" style={{color:"var(--c-eef1f7-text)"}}>API Reference</h1>
        <span className="text-xs px-2 py-0.5 rounded" style={{background:"var(--c-1e3a5f-100-bg)",color:"var(--c-60a5fa-text)",border:"1px solid var(--c-1e3a5f-250-border)"}}>v1.4.2</span>
      </div>

      <div className="rounded-xl mb-4 p-4" style={{background:"var(--c-0b0f17-bg)",border:"1px solid var(--c-ffffff-100-border)"}}>
        <p className="text-xs font-semibold uppercase tracking-widest mb-2" style={{color:"var(--c-9aa3b4-text)",fontFamily:"IBM Plex Sans, sans-serif"}}>Authentication</p>
        <div className="rounded-lg px-3 py-2" style={{background:"var(--c-0f1522-bg)",border:"1px solid var(--c-ffffff-100-border)"}}>
          <code className="text-xs" style={{color:"var(--c-c4ccd9-text)",fontFamily:"JetBrains Mono, monospace"}}>
            Authorization: Bearer {"<YOUR_AILA_API_KEY>"}
          </code>
        </div>
      </div>

      <div className="space-y-2">
        {endpoints.map((e,i)=>(
          <div key={i} className="flex items-start gap-3 px-4 py-3 rounded-xl"
            style={{background:"var(--c-0b0f17-bg)",border:"1px solid var(--c-ffffff-090-border)"}}>
            <span className="text-xs font-bold w-12 shrink-0 mt-0.5" style={{color:mc[e.method]||"var(--c-c4ccd9-text)",fontFamily:"JetBrains Mono, monospace"}}>{e.method}</span>
            <code className="text-xs shrink-0 w-52" style={{color:"var(--c-c4ccd9-text)",fontFamily:"JetBrains Mono, monospace"}}>{e.path}</code>
            <span className="text-xs" style={{color:"var(--c-9aa3b4-text)"}}>{e.desc}</span>
          </div>
        ))}
      </div>

      <div className="mt-6 rounded-xl p-4" style={{background:"var(--c-0f1522-bg)",border:"1px solid var(--c-ffffff-100-border)"}}>
        <p className="text-xs font-semibold uppercase tracking-widest mb-3" style={{color:"var(--c-9aa3b4-text)",fontFamily:"IBM Plex Sans, sans-serif"}}>Example Request</p>
        <pre className="text-xs leading-relaxed overflow-x-auto" style={{color:"var(--c-94a3b8-text)",fontFamily:"JetBrains Mono, monospace"}}>
{`curl -X POST https://api.aila.legal/v1/simulate \\
  -H "Authorization: Bearer YOUR_KEY" \\
  -H "Content-Type: application/json" \\
  -d '{
    "business_type": "saas",
    "data_categories": ["personal", "biometric"],
    "storage_region": "ap-southeast-1",
    "target_jurisdictions": ["sg", "vn", "ph"]
  }'`}
        </pre>
      </div>
    </div>
  );
}
