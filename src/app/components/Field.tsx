import React from "react";

export function Field({label,children}:{label:string;children:React.ReactNode}) {
  return (
    <div className="mb-4">
      <p className="text-xs font-semibold uppercase tracking-widest mb-2" style={{color:"var(--c-9aa3b4-text)",fontFamily:"IBM Plex Sans, sans-serif"}}>{label}</p>
      {children}
    </div>
  );
}
