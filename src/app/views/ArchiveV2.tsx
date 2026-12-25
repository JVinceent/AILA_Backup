// Document Archive, revised: one heading per law, one compact row per clause.
// What a reader needs (where, what, what kind, can I rely on it) is always visible;
// reviewer detail (mapping rationale, topic code, confidence, notes) sits behind "Details".
import React from "react";
import { Database, Search, ChevronRight, ExternalLink, Download, Columns, Flag, X } from "lucide-react";
import { ColumnPickerModal } from "../components/ColumnPickerModal";
import { sourceTier } from "../lib/format";
import { API_BASE } from "../lib/api";

type Tab = "clauses" | "validated";

interface Row {
  key: string;
  groupId: string;
  cite: string;          // short citation, e.g. "s 25A"
  heading: string;       // section title when the source gives one
  badge: string;         // clause type or validation tag
  text: string;
  topic: string;
  review: boolean;
  penalty: string;
  details: Array<[string, string]>;
  hay: string;           // lower-cased search text
  jur: string;
}

interface Group {
  id: string;
  title: string;
  jur: string;
  meta: string[];
  url: string;
  rows: Row[];
}

const BADGE_VAR: Record<string, string> = {
  obligation: "--ui-obligation", restriction: "--ui-restriction", exception: "--ui-exception",
  penalty: "--ui-penalty", right: "--ui-right", definition: "--ui-definition",
  verified: "--ui-right", new: "--ui-obligation", updated: "--ui-exception", invalid: "--ui-restriction", untagged: "--ui-definition",
};
const badgeColor = (b: string) => `var(${BADGE_VAR[b.toLowerCase()] ?? "--ui-definition"})`;
const plural = (n: number, w: string) => `${n} ${w}${n === 1 ? "" : "s"}`;

/** "Section 25A" -> "s 25A", "Article 5(1)" -> "Art. 5(1)". */
function shortCite(c?: string) {
  if (!c) return "";
  return c.trim()
    .replace(/^australian privacy principles?\s+/i, "APP ")
    .replace(/^sections?\s+/i, "s ")
    .replace(/^articles?\s+/i, "Art. ")
    .replace(/^regulations?\s+/i, "reg. ")
    .replace(/^paragraphs?\s+/i, "para. ")
    .replace(/^rules?\s+/i, "r. ");
}

/** Many extracted "quotes" are only the section heading ("25A Computer access warrant").
 *  Those become the row's title; only real source wording is shown as source text. */
function splitQuote(quote: string | undefined, citation: string | undefined): { heading: string; sourceText: string } {
  const q = (quote ?? "").trim();
  if (!q) return { heading: "", sourceText: "" };
  const num = (citation ?? "").match(/[\dA-Z]+[A-Z0-9.()]*$/i)?.[0] ?? "";
  const startsWithNum = !!num && q.toLowerCase().startsWith(num.toLowerCase() + " ");
  const looksLikeHeading = q.length < 90 && !/[.;:]$/.test(q);
  if (startsWithNum && looksLikeHeading) return { heading: q.slice(num.length).trim(), sourceText: "" };
  if (looksLikeHeading && q.split(" ").length <= 10) return { heading: q, sourceText: "" };
  return { heading: "", sourceText: q };
}

/** Headings often repeat the citation ("Australian Privacy Principle 1—open and transparent…").
 *  Drop that repeat and the dash after it, and skip a heading that just restates the summary. */
function cleanHeading(heading: string, citation: string | undefined, summary: string): string {
  let h = heading.trim();
  const cite = (citation ?? "").trim();
  const num = cite.match(/[\dA-Z]+[A-Z0-9.()]*$/i)?.[0] ?? "";
  for (const prefix of [cite, num]) {
    if (prefix && h.toLowerCase().startsWith(prefix.toLowerCase())) { h = h.slice(prefix.length); break; }
  }
  h = h.replace(/^[\s\u2014\u2013:.\-]+/, "").trim();
  if (!h || h.toLowerCase() === summary.trim().toLowerCase()) return "";
  return h.charAt(0).toUpperCase() + h.slice(1);
}

export function ArchiveV2({ initialJurisdiction = "" }: { initialJurisdiction?: string }) {
  const API = API_BASE;
  const [tab, setTab] = React.useState<Tab>("clauses");
  const [health, setHealth] = React.useState<any>(null);
  const [clauses, setClauses] = React.useState<any[]>([]);
  const [vals, setVals] = React.useState<any[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);

  const [q, setQ] = React.useState("");
  const [jur, setJur] = React.useState(initialJurisdiction);
  const [badge, setBadge] = React.useState("");
  const [topic, setTopic] = React.useState("");
  const [reviewOnly, setReviewOnly] = React.useState(false);
  const [openOverride, setOpenOverride] = React.useState<Record<string, boolean>>({});
  const [openRow, setOpenRow] = React.useState<string | null>(null);

  // export: column registry comes from the backend, same as the current archive
  const [exportOpen, setExportOpen] = React.useState(false);
  const exportRef = React.useRef<HTMLDivElement>(null);
  const [columnMeta, setColumnMeta] = React.useState<{ id: string; label: string; group: string }[]>([]);
  const [defaultColumns, setDefaultColumns] = React.useState<string[]>([]);
  const [maxColumns, setMaxColumns] = React.useState(25);
  const [selectedCols, setSelectedCols] = React.useState<string[]>([]);
  const [pickerOpen, setPickerOpen] = React.useState(false);
  const [pickerSource, setPickerSource] = React.useState<"clauses" | "validations">("clauses");

  React.useEffect(() => { setJur(initialJurisdiction); }, [initialJurisdiction]);

  React.useEffect(() => {
    if (!API) { setError("Backend URL not configured."); setLoading(false); return; }
    fetch(`${API}/health`).then(r => r.json()).then(setHealth).catch(() => {});
    fetch(`${API}/validations`).then(r => r.json()).then(d => setVals(Array.isArray(d?.validations) ? d.validations : [])).catch(() => {});
    fetch(`${API}/export/columns`).then(r => r.json()).then(d => {
      setColumnMeta(Array.isArray(d?.columns) ? d.columns : []);
      setDefaultColumns(Array.isArray(d?.defaultColumns) ? d.defaultColumns : []);
      setSelectedCols(Array.isArray(d?.defaultColumns) ? d.defaultColumns : []);
      if (typeof d?.maxColumns === "number") setMaxColumns(d.maxColumns);
    }).catch(() => {});
    fetch(`${API}/clauses`).then(r => r.json())
      .then(d => { setClauses(Array.isArray(d) ? d : []); setLoading(false); })
      .catch(() => { setError("Could not load clauses."); setLoading(false); });
  }, [API]);

  React.useEffect(() => {
    if (!exportOpen) return;
    const close = (e: MouseEvent) => { if (exportRef.current && !exportRef.current.contains(e.target as Node)) setExportOpen(false); };
    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
  }, [exportOpen]);

  // indicator code -> plain topic name, learned from the clause data
  const topicName = React.useMemo(() => {
    const m: Record<string, string> = {};
    clauses.forEach(c => (c.indicators ?? []).forEach((id: string, k: number) => { if (c.rdtii?.[k]) m[id] = c.rdtii[k]; }));
    return m;
  }, [clauses]);

  // ── normalise both datasets into the same grouped shape ──
  const groups = React.useMemo<Group[]>(() => {
    const byId = new Map<string, Group>();
    const add = (g: Omit<Group, "rows">, r: Row) => {
      if (!byId.has(g.id)) byId.set(g.id, { ...g, rows: [] });
      byId.get(g.id)!.rows.push(r);
    };
    if (tab === "clauses") {
      clauses.forEach((c, i) => {
        const gid = `${c.jurisdiction}|${c.instrument}`;
        const { heading, sourceText } = splitQuote(c.sourceQuote, c.citation);
        const topics: string[] = (c.rdtii ?? []).filter(Boolean);
        const codes: string[] = c.indicators ?? [];
        const details: Array<[string, string]> = [];
        if (sourceText) details.push(["Source text", sourceText]);
        if (topics.length) details.push(["Topic", topics.join(", ")]);
        if (c.mappingRationale) details.push(["Why it is filed under this topic", c.mappingRationale]);
        if (c.actor) details.push(["Applies to", c.actor]);
        if (c.effectiveDate) details.push(["Effective", c.effectiveDate]);
        if (codes.length) details.push(["Topic code", codes.join(", ")]);
        if (c.confidence != null) details.push(["Extraction confidence", Number(c.confidence).toFixed(2)]);
        if (c.discoveryTag) details.push(["Discovery", "New find, not in the reference dataset"]);
        if (c.notes) details.push(["Notes", c.notes]);
        add(
          {
            id: gid, title: c.instrument, jur: c.jurisdiction, url: c.url,
            meta: [c.jurisdiction, c.level, c.lawNumber, c.lastAmended ? `Amended ${c.lastAmended}` : ""].filter(Boolean),
          },
          {
            key: `c${c.id ?? i}`, groupId: gid,
            cite: shortCite(c.citation || c.locationReference),
            heading: cleanHeading(heading, c.citation || c.locationReference, c.text ?? ""),
            badge: c.type ?? "", text: c.text ?? "",
            topic: topics[0] ? topics[0] + (topics.length > 1 ? ` +${topics.length - 1}` : "") : "",
            review: !!c.reviewNeeded, penalty: c.penalty ?? "", details, jur: c.jurisdiction,
            hay: [c.instrument, c.text, c.citation, c.sourceQuote, c.actor, ...topics].join(" ").toLowerCase(),
          },
        );
      });
    } else {
      vals.forEach((v, i) => {
        const gid = `${v.economy}|${v.lawName}`;
        const t = topicName[v.indicatorId] ?? "";
        const details: Array<[string, string]> = [];
        if (t) details.push(["Topic", t]);
        if (v.mappingRationale) details.push(["Why it is filed under this topic", v.mappingRationale]);
        if (v.indicatorId) details.push(["Topic code", v.indicatorId]);
        if (v.confidence != null) details.push(["Confidence", Number(v.confidence).toFixed(2)]);
        if (v.dbRow) details.push(["Reference row", v.dbRow]);
        if (v.notes) details.push(["Notes", v.notes]);
        add(
          {
            id: gid, title: v.lawName, jur: v.economy, url: v.sourceUrl ?? "",
            meta: [v.economy, v.lawNumber, v.lastAmended ? `Amended ${v.lastAmended}` : ""].filter(Boolean),
          },
          {
            key: v.id ?? `v${i}`, groupId: gid, cite: shortCite(v.articleSection), heading: "",
            badge: (v.discoveryTag || "untagged").toLowerCase(),
            text: v.verbatim || "Source wording not captured yet. Open the source to verify.",
            topic: t, review: v.confidence != null && v.confidence < 0.8, penalty: "", details, jur: v.economy,
            hay: [v.lawName, v.verbatim, v.articleSection, v.mappingRationale, t].join(" ").toLowerCase(),
          },
        );
      });
    }
    const cmp = new Intl.Collator(undefined, { numeric: true, sensitivity: "base" });
    const out = [...byId.values()];
    // sort by the section number itself, so "s 18A" and "34G" interleave correctly
    const num = (c: string) => c.replace(/^[^\d]*/, "") || "~";
    out.forEach(g => g.rows.sort((a, b) => cmp.compare(num(a.cite), num(b.cite))));
    return out.sort((a, b) => cmp.compare(a.jur, b.jur) || cmp.compare(a.title, b.title));
  }, [tab, clauses, vals, topicName]);

  // filter options come from the data on the active tab
  const allRows = React.useMemo(() => groups.flatMap(g => g.rows), [groups]);
  const jurOptions = React.useMemo(() => [...new Set(allRows.map(r => r.jur))].sort(), [allRows]);
  const badgeOptions = React.useMemo(() => [...new Set(allRows.map(r => r.badge).filter(Boolean))].sort(), [allRows]);
  const topicOptions = React.useMemo(
    () => [...new Set(allRows.map(r => r.topic.replace(/ \+\d+$/, "")).filter(Boolean))].sort(),
    [allRows],
  );

  const needle = q.trim().toLowerCase();
  const filtering = !!(needle || jur || badge || topic || reviewOnly);
  const shown = React.useMemo(() => groups
    .map(g => ({
      ...g,
      rows: g.rows.filter(r =>
        (!needle || r.hay.includes(needle) || g.title.toLowerCase().includes(needle)) &&
        (!jur || r.jur === jur) &&
        (!badge || r.badge === badge) &&
        (!topic || r.topic.startsWith(topic)) &&
        (!reviewOnly || r.review)),
    }))
    .filter(g => g.rows.length), [groups, needle, jur, badge, topic, reviewOnly]);

  // reset manual expand/collapse whenever the result set changes
  React.useEffect(() => { setOpenOverride({}); setOpenRow(null); }, [tab, needle, jur, badge, topic, reviewOnly]);
  const autoOpen = filtering || shown.length <= 3;
  const isOpen = (id: string) => openOverride[id] ?? autoOpen;
  const setAll = (open: boolean) => setOpenOverride(Object.fromEntries(shown.map(g => [g.id, open])));

  const rowCount = shown.reduce((n, g) => n + g.rows.length, 0);
  const reviewCount = allRows.filter(r => r.review).length;
  const clear = () => { setQ(""); setJur(""); setBadge(""); setTopic(""); setReviewOnly(false); };

  const customExportUrl = (format: "csv" | "json") => {
    const qs = new URLSearchParams();
    qs.set("source", pickerSource);
    qs.set("columns", columnMeta.filter(c => selectedCols.includes(c.id)).map(c => c.id).join(","));
    if (pickerSource === "clauses" && jur) qs.set("jurisdiction", jur);
    if (pickerSource === "clauses" && badge && tab === "clauses") qs.set("type", badge);
    return `${API}/export/custom.${format}?${qs.toString()}`;
  };
  const toggleCol = (id: string) => setSelectedCols(prev =>
    prev.includes(id) ? prev.filter(x => x !== id) : prev.length >= maxColumns ? prev : [...prev, id]);

  const ctl: React.CSSProperties = { background: "var(--ui-surface)", border: "1px solid var(--ui-line-2)", color: "var(--ui-text-2)" };
  const lawCount = new Set(clauses.map(c => `${c.jurisdiction}|${c.instrument}`)).size;

  return (
    <div className="max-w-5xl mx-auto px-6 py-8" style={{ fontFamily: "Inter, sans-serif" }}>
      {/* header */}
      <div className="flex items-start justify-between gap-4 mb-5">
        <div>
          <div className="flex items-center gap-2.5">
            <Database size={18} style={{ color: "var(--ui-muted)" }} />
            <h1 className="text-xl font-semibold" style={{ color: "var(--ui-text)" }}>Document Archive</h1>
          </div>
          <p className="text-sm mt-1" style={{ color: "var(--ui-muted)" }}>
            {[health?.sources != null && `${health.sources} sources`, lawCount > 0 && `${lawCount} laws`, health?.clauses != null && `${health.clauses} clauses`]
              .filter(Boolean).join(" · ")}
          </p>
        </div>
        <div ref={exportRef} className="relative">
          <button onClick={() => setExportOpen(o => !o)} aria-expanded={exportOpen}
            className="flex items-center gap-2 px-3.5 py-2 text-sm font-semibold"
            style={{ background: "var(--ui-accent-solid)", color: "#FFFFFF", border: "none", cursor: "pointer" }}>
            <Download size={14} />Export
            <ChevronRight size={12} style={{ transform: exportOpen ? "rotate(90deg)" : "none", transition: "transform 0.15s" }} />
          </button>
          {exportOpen && (
            <div className="absolute right-0 mt-1.5 w-72 z-50 py-1"
              style={{ background: "var(--ui-surface)", border: "1px solid var(--ui-line-2)", boxShadow: "0 16px 40px var(--ui-shadow)" }}>
              <ExportItem href={`${API}/export/round1.csv`} title="Validated provisions (CSV)" sub={`${vals.length} rows, the 13-column submission file`} />
              <ExportItem href={`${API}/export/round1.json`} title="Validated provisions (JSON)" sub="Same rows with full law metadata" />
              <div style={{ height: 1, background: "var(--ui-line)", margin: "4px 0" }} />
              <button onClick={() => { setExportOpen(false); setPickerSource(tab === "validated" ? "validations" : "clauses"); setPickerOpen(true); }}
                className="w-full text-left px-3.5 py-2.5 flex items-start gap-2.5 ui-hover" style={{ background: "transparent", border: "none", cursor: "pointer" }}>
                <Columns size={14} style={{ color: "var(--ui-muted)", marginTop: 2 }} />
                <span>
                  <span className="block text-sm font-medium" style={{ color: "var(--ui-text)" }}>Choose columns…</span>
                  <span className="block text-xs" style={{ color: "var(--ui-muted)" }}>Custom CSV or JSON, using the current filters</span>
                </span>
              </button>
            </div>
          )}
        </div>
      </div>

      {/* tabs */}
      <div className="flex items-center gap-5 mb-4" style={{ borderBottom: "1px solid var(--ui-line)" }} role="tablist">
        {([["clauses", "Clauses", clauses.length], ["validated", "Validated provisions", vals.length]] as const).map(([id, label, n]) => {
          const on = tab === id;
          return (
            <button key={id} role="tab" aria-selected={on} onClick={() => { setTab(id); setBadge(""); setTopic(""); }}
              className="pb-2.5 text-sm font-medium flex items-center gap-1.5"
              style={{ color: on ? "var(--ui-text)" : "var(--ui-muted)", borderBottom: `2px solid ${on ? "var(--ui-accent)" : "transparent"}`, marginBottom: -1, background: "transparent", cursor: "pointer" }}>
              {label}<span className="text-xs" style={{ color: "var(--ui-faint)", fontFamily: "JetBrains Mono, monospace" }}>{n}</span>
            </button>
          );
        })}
      </div>

      {/* search + filters */}
      <div className="flex items-center gap-2 flex-wrap mb-2">
        <label className="flex items-center gap-2 px-3 py-2 flex-1" style={{ ...ctl, minWidth: 240 }}>
          <Search size={14} style={{ color: "var(--ui-faint)", flexShrink: 0 }} />
          <input value={q} onChange={e => setQ(e.target.value)} placeholder="Search laws and clauses"
            className="flex-1 bg-transparent outline-none text-sm" style={{ color: "var(--ui-text)" }} />
          {q && <button onClick={() => setQ("")} aria-label="Clear search" style={{ color: "var(--ui-faint)", background: "transparent", border: "none", cursor: "pointer" }}><X size={13} /></button>}
        </label>
        <Select value={jur} onChange={setJur} all="All jurisdictions" options={jurOptions} style={ctl} />
        <Select value={badge} onChange={setBadge} all={tab === "clauses" ? "All types" : "All tags"} options={badgeOptions} style={ctl} cap />
        <Select value={topic} onChange={setTopic} all="All topics" options={topicOptions} style={{ ...ctl, maxWidth: 220 }} />
        <button onClick={() => setReviewOnly(v => !v)} aria-pressed={reviewOnly}
          className="flex items-center gap-1.5 px-3 py-2 text-sm"
          style={reviewOnly ? { ...ctl, color: "var(--ui-warn)", border: "1px solid var(--ui-warn)" } : ctl}>
          <Flag size={13} />Needs review{reviewCount ? ` (${reviewCount})` : ""}
        </button>
      </div>

      {/* result line */}
      <div className="flex items-center gap-3 text-xs mb-3" style={{ color: "var(--ui-muted)" }}>
        <span>{loading ? "Loading…" : `${plural(rowCount, tab === "clauses" ? "clause" : "provision")} in ${plural(shown.length, "law")}`}</span>
        {filtering && <button onClick={clear} className="text-xs underline" style={{ color: "var(--ui-accent)", background: "transparent", border: "none", cursor: "pointer" }}>Clear filters</button>}
        <span className="flex-1" />
        {shown.length > 1 && <>
          <button onClick={() => setAll(true)} className="text-xs" style={{ color: "var(--ui-muted)", background: "transparent", border: "none", cursor: "pointer" }}>Expand all</button>
          <span style={{ color: "var(--ui-faint)" }}>·</span>
          <button onClick={() => setAll(false)} className="text-xs" style={{ color: "var(--ui-muted)", background: "transparent", border: "none", cursor: "pointer" }}>Collapse all</button>
        </>}
      </div>

      {error && <p className="text-sm py-8 text-center" style={{ color: "var(--ui-restriction)" }}>{error}</p>}
      {!loading && !error && shown.length === 0 && (
        <div className="py-12 text-center" style={{ border: "1px dashed var(--ui-line-2)" }}>
          <p className="text-sm" style={{ color: "var(--ui-muted)" }}>
            {allRows.length === 0 ? "Nothing here yet. Clauses appear after extraction runs (Settings → Data)." : "No results match these filters."}
          </p>
          {filtering && <button onClick={clear} className="text-sm mt-2 underline" style={{ color: "var(--ui-accent)", background: "transparent", border: "none", cursor: "pointer" }}>Clear filters</button>}
        </div>
      )}

      {/* law groups */}
      <div className="space-y-2">
        {shown.map(g => {
          const open = isOpen(g.id);
          const tier = sourceTier(g.url);
          const flagged = g.rows.filter(r => r.review).length;
          return (
            <section key={g.id} style={{ background: "var(--ui-surface)", border: "1px solid var(--ui-line)" }}>
              <div className="flex items-center gap-3 px-4 py-3.5">
                <button onClick={() => setOpenOverride(o => ({ ...o, [g.id]: !open }))} aria-expanded={open}
                  className="flex items-start gap-2.5 flex-1 min-w-0 text-left" style={{ background: "transparent", border: "none", cursor: "pointer" }}>
                  <ChevronRight size={15} style={{ color: "var(--ui-faint)", marginTop: 3, flexShrink: 0, transform: open ? "rotate(90deg)" : "none", transition: "transform 0.15s" }} />
                  <span className="min-w-0">
                    <span className="block text-[15px] font-semibold leading-snug" style={{ color: "var(--ui-text)" }}>{g.title}</span>
                    <span className="flex flex-wrap items-center gap-x-1.5 text-xs mt-1" style={{ color: "var(--ui-muted)" }}>
                      <span>{[...g.meta, plural(g.rows.length, tab === "clauses" ? "clause" : "provision")].join(" · ")}</span>
                      {flagged > 0 && <span className="inline-flex items-center gap-1" style={{ color: "var(--ui-warn)" }}>· <Flag size={11} />{flagged} {flagged === 1 ? "needs" : "need"} review</span>}
                    </span>
                  </span>
                </button>
                <div className="shrink-0">
                  {g.url && (
                    <a href={g.url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-xs"
                      title={tier === "secondary" ? "Secondary source: verify against an official publisher" : "Official publisher"}
                      style={{ color: tier === "secondary" ? "var(--ui-muted)" : "var(--ui-accent)" }}>
                      {tier === "secondary" ? "Secondary source" : "Official source"}<ExternalLink size={11} />
                    </a>
                  )}
                </div>
              </div>

              {open && (
                <div style={{ borderTop: "1px solid var(--ui-line)" }}>
                  {g.rows.map(r => <ClauseRow key={r.key} r={r} open={openRow === r.key} onToggle={() => setOpenRow(k => k === r.key ? null : r.key)} />)}
                </div>
              )}
            </section>
          );
        })}
      </div>

      {pickerOpen && (
        <ColumnPickerModal
          columnMeta={columnMeta} selectedCols={selectedCols} maxColumns={maxColumns} defaultColumns={defaultColumns}
          source={pickerSource} onSourceChange={setPickerSource} onToggle={toggleCol}
          onReset={() => setSelectedCols(defaultColumns)} onClear={() => setSelectedCols([])}
          onClose={() => setPickerOpen(false)} csvUrl={customExportUrl("csv")} jsonUrl={customExportUrl("json")}
        />
      )}
    </div>
  );
}

function ClauseRow({ r, open, onToggle }: { r: Row; open: boolean; onToggle: () => void }) {
  const col = badgeColor(r.badge);
  return (
    <div className="ui-row" style={{ borderTop: "1px solid var(--ui-line)" }}>
      {/* one reading column: where it is, then what it says in plain words */}
      <div className="pl-11 pr-5 py-3.5">
        <div className="flex items-start gap-3">
          <p className="flex-1 min-w-0 text-[13px] leading-snug" style={{ color: "var(--ui-muted)" }}>
            {r.cite && <span className="font-semibold" style={{ color: "var(--ui-text)" }}>{r.cite}</span>}
            {r.cite && r.heading && <span style={{ color: "var(--ui-faint)" }}>{"  ·  "}</span>}
            {r.heading}
          </p>
          <span className="shrink-0 text-[11px] font-semibold uppercase tracking-wide px-1.5 py-0.5"
            style={{ color: col, background: `color-mix(in srgb, ${col} 12%, transparent)` }}>{r.badge}</span>
        </div>
        <p className="text-[15px] leading-relaxed mt-1" style={{ color: "var(--ui-text)", maxWidth: "75ch" }}>{r.text}</p>
        {(r.penalty || r.review || r.details.length > 0) && (
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 mt-1.5 text-xs">
            {r.penalty && <span style={{ color: "var(--ui-restriction)" }}>Penalty: {r.penalty}</span>}
            {r.review && <span className="inline-flex items-center gap-1 font-medium" style={{ color: "var(--ui-warn)" }} title="Low extraction confidence: check against the source"><Flag size={11} />Needs review</span>}
            {r.details.length > 0 && (
              <button onClick={onToggle} aria-expanded={open} className="text-xs inline-flex items-center gap-0.5"
                style={{ color: "var(--ui-accent)", background: "transparent", border: "none", cursor: "pointer", padding: 0 }}>
                {open ? "Hide details" : "Details"}<ChevronRight size={12} style={{ transform: open ? "rotate(90deg)" : "none", transition: "transform 0.15s" }} />
              </button>
            )}
          </div>
        )}
      </div>
      {open && (
        <dl className="pl-11 pr-5 pb-4 grid gap-x-4 gap-y-2 text-xs" style={{ gridTemplateColumns: "150px 1fr", marginTop: -4 }}>
          {r.details.map(([k, v]) => (
            <React.Fragment key={k}>
              <dt style={{ color: "var(--ui-faint)" }}>{k}</dt>
              <dd className="leading-relaxed" style={{
                color: "var(--ui-text-2)",
                ...(k === "Source text" ? { fontFamily: "Georgia, serif", fontStyle: "italic", borderLeft: "2px solid var(--ui-line-2)", paddingLeft: 10 } : {}),
              }}>{k === "Source text" ? `“${v}”` : v}</dd>
            </React.Fragment>
          ))}
        </dl>
      )}
    </div>
  );
}

function Select({ value, onChange, all, options, style, cap }: {
  value: string; onChange: (v: string) => void; all: string; options: string[]; style: React.CSSProperties; cap?: boolean;
}) {
  return (
    <select value={value} onChange={e => onChange(e.target.value)} className="px-3 py-2 text-sm outline-none" style={style}>
      <option value="">{all}</option>
      {options.map(o => <option key={o} value={o}>{cap ? o.charAt(0).toUpperCase() + o.slice(1) : o}</option>)}
    </select>
  );
}

function ExportItem({ href, title, sub }: { href: string; title: string; sub: string }) {
  return (
    <a href={href} className="flex items-start gap-2.5 px-3.5 py-2.5 ui-hover" style={{ textDecoration: "none" }}>
      <Download size={14} style={{ color: "var(--ui-muted)", marginTop: 2 }} />
      <span>
        <span className="block text-sm font-medium" style={{ color: "var(--ui-text)" }}>{title}</span>
        <span className="block text-xs" style={{ color: "var(--ui-muted)" }}>{sub}</span>
      </span>
    </a>
  );
}
