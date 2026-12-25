import { X, Download } from "lucide-react";

// Column picker: checkbox list grouped by the six gap-analysis sections, capped at
// `maxColumns`. Column ids/labels/groups/default order all come from the backend
// registry (GET /export/columns) — nothing about the 25 fields is hardcoded here.
export function ColumnPickerModal({columnMeta,selectedCols,maxColumns,defaultColumns,source,onSourceChange,onToggle,onReset,onClear,onClose,csvUrl,jsonUrl}:{
  columnMeta:{id:string;label:string;group:string;defaultChecked?:boolean}[];
  selectedCols:string[];
  maxColumns:number;
  defaultColumns:string[];
  source:"clauses"|"validations";
  onSourceChange:(s:"clauses"|"validations")=>void;
  onToggle:(id:string)=>void;
  onReset:()=>void;
  onClear:()=>void;
  onClose:()=>void;
  csvUrl:string;
  jsonUrl:string;
}) {
  const groups=[...new Set(columnMeta.map(c=>c.group))];
  const atCap=selectedCols.length>=maxColumns;
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4" style={{background:"var(--c-0f172a-450-bg)"}} onClick={onClose}>
      <div className="rounded-2xl w-full max-w-2xl max-h-[85vh] flex flex-col" style={{background:"var(--c-0b0f17-bg)"}} onClick={e=>e.stopPropagation()}>
        <div className="flex items-center justify-between px-5 py-4" style={{borderBottom:"1px solid var(--c-ffffff-100-border)"}}>
          <div>
            <h2 className="text-base font-semibold" style={{color:"var(--c-eef1f7-text)"}}>Choose export columns</h2>
            <p className="text-xs mt-0.5" style={{color:"var(--c-9aa3b4-text)"}}>{selectedCols.length} / {maxColumns} selected</p>
          </div>
          <button onClick={onClose} className="rounded-lg p-1.5" style={{color:"var(--c-9aa3b4-text)"}}><X size={18}/></button>
        </div>

        <div className="px-5 py-3 flex items-center gap-2 flex-wrap" style={{borderBottom:"1px solid var(--c-ffffff-100-border)"}}>
          <span className="text-xs font-medium" style={{color:"var(--c-9aa3b4-text)"}}>Source:</span>
          {(["clauses","validations"] as const).map(s=>(
            <button key={s} onClick={()=>onSourceChange(s)}
              className="rounded-lg px-3 py-1 text-xs font-semibold"
              style={source===s?{background:"var(--c-2563eb-bg)",color:"var(--c-ffffff-on)"}:{background:"var(--c-0f1522-bg)",color:"var(--c-c4ccd9-text)"}}>
              {s==="clauses"?"Extracted clauses":"Validated provisions (Round-1)"}
            </button>
          ))}
          <div className="flex-1"/>
          <button onClick={onReset} className="text-xs font-semibold" style={{color:"var(--c-60a5fa-text)"}}>Reset to Round-1 default ({defaultColumns.length})</button>
          <button onClick={onClear} className="text-xs font-semibold" style={{color:"var(--c-f87171-text)"}}>Clear all</button>
        </div>

        <div className="overflow-y-auto px-5 py-3 flex-1">
          {columnMeta.length===0&&<p className="text-sm" style={{color:"var(--c-94a3b8-text)"}}>Loading columns…</p>}
          {groups.map(g=>(
            <div key={g} className="mb-4">
              <p className="text-xs font-bold uppercase tracking-wider mb-1.5" style={{color:"var(--c-94a3b8-text)"}}>{g}</p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-1">
                {columnMeta.filter(c=>c.group===g).map(c=>{
                  const checked=selectedCols.includes(c.id);
                  const disabled=!checked&&atCap;
                  return (
                    <label key={c.id} className="flex items-center gap-2 text-sm py-0.5" style={{color:disabled?"var(--c-6b7488-text)":"var(--c-c4ccd9-text)",cursor:disabled?"not-allowed":"pointer"}}>
                      <input type="checkbox" checked={checked} disabled={disabled} onChange={()=>onToggle(c.id)}/>
                      {c.label}
                    </label>
                  );
                })}
              </div>
            </div>
          ))}
        </div>

        <div className="flex items-center gap-2 px-5 py-4" style={{borderTop:"1px solid var(--c-ffffff-100-border)"}}>
          <div className="flex-1"/>
          <a href={csvUrl} onClick={e=>{if(!selectedCols.length)e.preventDefault();}}
            className="flex items-center gap-2 rounded-lg px-4 py-1.5 text-sm font-semibold"
            style={selectedCols.length?{background:"var(--c-2563eb-bg)",color:"var(--c-ffffff-on)",textDecoration:"none"}:{background:"var(--c-94a3b8-bg)",color:"var(--c-ffffff-text)",textDecoration:"none",cursor:"not-allowed"}}>
            <Download size={14}/>Export CSV
          </a>
          <a href={jsonUrl} onClick={e=>{if(!selectedCols.length)e.preventDefault();}}
            className="flex items-center gap-2 rounded-lg px-4 py-1.5 text-sm font-semibold"
            style={selectedCols.length?{background:"var(--c-0b0f17-bg)",color:"var(--c-a78bfa-text)",border:"1px solid var(--c-6d28d9-border)",textDecoration:"none"}:{background:"var(--c-0b0f17-bg)",color:"var(--c-94a3b8-text)",border:"1px solid var(--c-ffffff-100-border)",textDecoration:"none",cursor:"not-allowed"}}>
            <Download size={14}/>Export JSON
          </a>
        </div>
      </div>
    </div>
  );
}
