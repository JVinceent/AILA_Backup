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
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4" style={{background:"rgba(15,23,42,0.45)"}} onClick={onClose}>
      <div className="rounded-2xl w-full max-w-2xl max-h-[85vh] flex flex-col" style={{background:"#0B0F17"}} onClick={e=>e.stopPropagation()}>
        <div className="flex items-center justify-between px-5 py-4" style={{borderBottom:"1px solid rgba(255,255,255,0.1)"}}>
          <div>
            <h2 className="text-base font-semibold" style={{color:"#EEF1F7"}}>Choose export columns</h2>
            <p className="text-xs mt-0.5" style={{color:"#9AA3B4"}}>{selectedCols.length} / {maxColumns} selected</p>
          </div>
          <button onClick={onClose} className="rounded-lg p-1.5" style={{color:"#9AA3B4"}}><X size={18}/></button>
        </div>

        <div className="px-5 py-3 flex items-center gap-2 flex-wrap" style={{borderBottom:"1px solid rgba(255,255,255,0.1)"}}>
          <span className="text-xs font-medium" style={{color:"#9AA3B4"}}>Source:</span>
          {(["clauses","validations"] as const).map(s=>(
            <button key={s} onClick={()=>onSourceChange(s)}
              className="rounded-lg px-3 py-1 text-xs font-semibold"
              style={source===s?{background:"#2563EB",color:"#fff"}:{background:"#0F1522",color:"#C4CCD9"}}>
              {s==="clauses"?"Extracted clauses":"Validated provisions (Round-1)"}
            </button>
          ))}
          <div className="flex-1"/>
          <button onClick={onReset} className="text-xs font-semibold" style={{color:"#60A5FA"}}>Reset to Round-1 default ({defaultColumns.length})</button>
          <button onClick={onClear} className="text-xs font-semibold" style={{color:"#F87171"}}>Clear all</button>
        </div>

        <div className="overflow-y-auto px-5 py-3 flex-1">
          {columnMeta.length===0&&<p className="text-sm" style={{color:"#94A3B8"}}>Loading columns…</p>}
          {groups.map(g=>(
            <div key={g} className="mb-4">
              <p className="text-xs font-bold uppercase tracking-wider mb-1.5" style={{color:"#94A3B8"}}>{g}</p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-1">
                {columnMeta.filter(c=>c.group===g).map(c=>{
                  const checked=selectedCols.includes(c.id);
                  const disabled=!checked&&atCap;
                  return (
                    <label key={c.id} className="flex items-center gap-2 text-sm py-0.5" style={{color:disabled?"#6B7488":"#C4CCD9",cursor:disabled?"not-allowed":"pointer"}}>
                      <input type="checkbox" checked={checked} disabled={disabled} onChange={()=>onToggle(c.id)}/>
                      {c.label}
                    </label>
                  );
                })}
              </div>
            </div>
          ))}
        </div>

        <div className="flex items-center gap-2 px-5 py-4" style={{borderTop:"1px solid rgba(255,255,255,0.1)"}}>
          <div className="flex-1"/>
          <a href={csvUrl} onClick={e=>{if(!selectedCols.length)e.preventDefault();}}
            className="flex items-center gap-2 rounded-lg px-4 py-1.5 text-sm font-semibold"
            style={selectedCols.length?{background:"#2563EB",color:"#fff",textDecoration:"none"}:{background:"#94A3B8",color:"#fff",textDecoration:"none",cursor:"not-allowed"}}>
            <Download size={14}/>Export CSV
          </a>
          <a href={jsonUrl} onClick={e=>{if(!selectedCols.length)e.preventDefault();}}
            className="flex items-center gap-2 rounded-lg px-4 py-1.5 text-sm font-semibold"
            style={selectedCols.length?{background:"#0B0F17",color:"#A78BFA",border:"1px solid #6D28D9",textDecoration:"none"}:{background:"#0B0F17",color:"#94A3B8",border:"1px solid rgba(255,255,255,0.1)",textDecoration:"none",cursor:"not-allowed"}}>
            <Download size={14}/>Export JSON
          </a>
        </div>
      </div>
    </div>
  );
}
