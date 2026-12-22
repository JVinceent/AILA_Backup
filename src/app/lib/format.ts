export const FLAG_BY_COUNTRY: Record<string, string> = {
  Singapore: "SG", Malaysia: "MY", Thailand: "TH", Philippines: "PH",
  Indonesia: "ID", Vietnam: "VN", Australia: "AU", ASEAN: "AS",
  WTO: "WTO", OECD: "OECD", UNCTAD: "UN", APEC: "APEC", CPTPP: "TPP", EU: "EU", USA: "US",
};

export const flagFor = (c: string) => FLAG_BY_COUNTRY[c] ?? c.slice(0, 2).toUpperCase();

export const shortLabelFor = (label: string) => {
  const acronym = label.match(/\(([A-Z]{2,6})\)/);
  if (acronym) return acronym[1];
  return label.length > 16 ? label.slice(0, 15) + "…" : label;
};

// Lightweight client mirror of server/src/authority.ts — primary (official) vs secondary source.
export function sourceTier(url?:string):"primary"|"secondary"|null {
  if(!url) return null;
  let host=""; try{ host=new URL(url).hostname.toLowerCase().replace(/^www\./,""); }catch{ return null; }
  if(!host||host.includes("archive.org")) return host?"secondary":null;
  if(/(^|\.)gov(\.[a-z]{2})?$|(^|\.)go\.[a-z]{2}$|(^|\.)gob\.[a-z]{2}$|(^|\.)gouv\.[a-z]{2}$|(^|\.)gc\.ca$|(^|\.)govt\.nz$|(^|\.)mil(\.[a-z]{2})?$/.test(host)) return "primary";
  if(/(^|\.)int$|(^|\.)europa\.eu$|(^|\.)un\.org$/.test(host)||["wto.org","wipo.int","oecd.org","asean.org","apec.org","worldbank.org","imf.org"].includes(host)) return "primary";
  return "secondary";
}
