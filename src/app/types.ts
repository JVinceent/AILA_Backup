export type ViewId = "dashboard" | "graph" | "diff" | "simulation" | "memory" | "countries" | "sme" | "api" | "settings" | "answer";

export type NodeType = "country" | "pillar" | "regulation" | "clause" | "amendment";

export type EdgeType = "cluster" | "precedent" | "amendment" | "simulation";

export interface GNode {
  id: string;
  type: NodeType;
  label: string;
  shortLabel?: string;
  flag?: string;
  countryId?: string;
  x: number; y: number; z: number;
  vx: number; vy: number; vz: number;
  radius: number;
  color: string;
  glowColor: string;
  pulsePhase: number;
  alerting?: boolean;
  url?: string;
  parentId?: string; ox?: number; oy?: number; oz?: number; // clause satellites (follow their parent)
  details?: {
    category: string; enacted: string;
    status: "Active" | "Amended" | "Repealed" | "Proposed";
    clauses: number; amendments: number; coverage: string;
    confidence: number; description: string;
    regulations?: number; complianceScore?: number;
  };
}

export interface Particle { progress: number; speed: number; opacity: number; }

export interface GEdge { id: string; sourceId: string; targetId: string; type: EdgeType; particles: Particle[]; }

export type ApiGraphNode = {
  id: string; type: "country" | "pillar" | "regulation"; label: string; country: string;
  region: string; pillar?: string; url?: string; instrument?: string; pillars?: string[];
  policies?: string[]; coverage?: string; timeframe?: string; weight?: number;
};

export type ApiGraph = { nodes: ApiGraphNode[]; edges: Array<{ source: string; target: string }> };

export interface ProjNode {
  x: number;
  y: number;
  z: number;
  r: number;
}

export type Clause = { type:string; text:string; actor?:string; indicators?:string[]; rdtii?:string[]; level?:string; lawNumber?:string; lastAmended?:string; locationReference?:string; mappingRationale?:string; discoveryTag?:string; notes?:string; penalty?:string; effectiveDate?:string; citation?:string; sourceQuote?:string; confidence?:number; reviewNeeded?:boolean };

export type AseanCountryKey = "sg"|"vn"|"th"|"id"|"my"|"ph";

export type TransferRule = {
  key: AseanCountryKey;
  name: string;
  flag: string;
  summary: string;
  friction: "Low"|"Medium"|"High";
  conditions: string[];
  citations: Array<{instrument: string; section: string; note?: string}>;
};

export type SimVerdict = "permitted"|"conditional"|"review"|"restricted";

export type SimJur = { jurisdiction:string; flag:string; verdict:SimVerdict; score:number; friction:string; obligations:string[]; risks:string[]; instruments:Array<{instrument:string;url:string;pillar?:string}> };

export type SimScenario = { businessType?:string; dataCategories?:string[]; storageRegion?:string; targetJurisdictions?:string[]; crossBorderTransfer?:boolean; controls?:Record<string,boolean> };

export type SimResult = { scenario?:SimScenario; overall:{verdict:SimVerdict;score:number;summary:string}; jurisdictions:SimJur[]; narrative?:string };

export type RichSection = { heading: string; type: "success"|"warning"|"info"|"neutral"; bullets: string[] };

export type RichCitation = { num: number; title: string; instrument: string; section: string; flag: string };

export type RichResponse = { summary: string; verdict: { label: string; color: string; bg: string }; sections: RichSection[]; citations: RichCitation[]; tags: string[] };

export type RagCitation = { n:number; instrument:string; jurisdiction:string; url:string; score:number; snippet:string; live?:boolean };

export type RagKeyPoint = { heading:string; detail:string; citations:number[] };

export type RagResult = { question:string; answer:string; summary?:string; verdict?:string; keyPoints?:RagKeyPoint[]; risks?:string[]; recommendations?:string[]; confidence:number; grounded:boolean; citations:RagCitation[]; retrieved:number; sourcesAdded?:number; conversationId?:string; articleId?:string };
