import { useState, useEffect } from "react";

// Small responsive helper — true below `bp` px (default tablet breakpoint).
export function useIsMobile(bp = 768): boolean {
  const [m, setM] = useState(typeof window !== "undefined" && window.innerWidth < bp);
  useEffect(() => {
    const on = () => setM(window.innerWidth < bp);
    window.addEventListener("resize", on);
    return () => window.removeEventListener("resize", on);
  }, [bp]);
  return m;
}
