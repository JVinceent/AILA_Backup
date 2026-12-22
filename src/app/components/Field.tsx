import React from "react";

export function Field({label,children}:{label:string;children:React.ReactNode}) {
  return (
    <div className="mb-4">
      <p className="text-xs font-semibold uppercase tracking-widest mb-2" style={{color:"#9AA3B4",fontFamily:"IBM Plex Sans, sans-serif"}}>{label}</p>
      {children}
    </div>
  );
}
