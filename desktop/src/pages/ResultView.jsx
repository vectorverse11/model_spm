import React, { useMemo, useState } from "react";
import { marked } from "marked";
import DOMPurify from "dompurify";
import { COLORS, fontMono, fontSans, thStyle, tdStyle } from "../ui.jsx";

const GREEN = "#1e7b45";

export function Md({ text, style }) {
  const html = useMemo(() => DOMPurify.sanitize(marked.parse(text || "", { async: false })), [text]);
  return <div className="vmtm-md" style={{ fontSize: 13, lineHeight: 1.6, ...style }} dangerouslySetInnerHTML={{ __html: html }} />;
}

function Note({ kind, text }) {
  const s = {
    success: { background: "rgba(30,123,69,0.08)", border: `1px solid ${GREEN}`, color: "#174d30" },
    info: { background: COLORS.accentSoft, border: `1px solid ${COLORS.accent}`, color: COLORS.accent },
    warning: { background: COLORS.warnBg, border: `1px solid ${COLORS.warnBorder}`, color: COLORS.warnText },
  }[kind] || {};
  return <Md text={text} style={{ ...s, padding: "10px 12px", borderRadius: 4, marginBottom: 12 }} />;
}

/* value "1,651,109.541 kN·m/rad" -> ["1,651,109.541", "kN·m/rad"] */
function splitValue(v) {
  const m = String(v ?? "").match(/^\s*([−+-]?[\d,]*\.?\d+(?:e[+-]?\d+)?)\s*(.*)$/i);
  return m ? [m[1], m[2]] : [String(v ?? ""), ""];
}

/* Result boxes: same size, value and unit only; the formula opens when a box is clicked. */
function Metrics({ items }) {
  const [open, setOpen] = useState(null);
  const sel = open !== null ? items[open] : null;
  return (
    <div style={{ marginBottom: 14 }}>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(200px, 1fr))", gap: 10 }}>
        {items.map((m, i) => {
          const [num, unit] = splitValue(m.value);
          const active = open === i;
          const hl = m.highlight;
          return (
            <button key={m.label} type="button" className="vmtm-metric" aria-expanded={active}
                    onClick={() => setOpen(active ? null : i)} disabled={!m.help}
                    title={m.help ? (active ? "Hide the formula" : "Show the formula") : undefined}
                    style={{ textAlign: "left", font: "inherit", cursor: m.help ? "pointer" : "default",
                             display: "flex", flexDirection: "column", justifyContent: "space-between", minHeight: 112,
                             background: hl ? "rgba(30,123,69,0.07)" : COLORS.panel,
                             border: `${active || hl ? 2 : 1}px solid ${active ? COLORS.accent : hl ? GREEN : COLORS.border}`,
                             borderRadius: 6, padding: active || hl ? "9px 11px" : "10px 12px", minWidth: 0, color: COLORS.ink }}>
              <div style={{ fontFamily: fontMono, fontSize: 10.5, color: COLORS.inkMuted, lineHeight: 1.35, letterSpacing: "0.01em" }}>
                {m.label}
              </div>
              <div style={{ margin: "8px 0 4px", lineHeight: 1.1, overflowWrap: "anywhere" }}>
                <span style={{ fontSize: num.length > 12 ? 19 : 23, fontWeight: 800, color: hl ? GREEN : COLORS.ink, fontFamily: fontSans }}>
                  {num}
                </span>
                {unit && <span style={{ fontSize: 12.5, fontWeight: 600, color: hl ? GREEN : COLORS.inkMuted, marginLeft: 5 }}>{unit}</span>}
              </div>
              {m.help && (
                <div style={{ fontFamily: fontMono, fontSize: 10.5, color: active ? COLORS.accent : COLORS.inkMuted }}>
                  {active ? "▴ Hide formula" : "ƒ Show formula"}
                </div>
              )}
            </button>
          );
        })}
      </div>
      {sel && sel.help && (
        <div className="vmtm-fade" style={{ marginTop: 10, border: `1px solid ${COLORS.accent}`, background: COLORS.accentSoft,
                                            borderRadius: 6, padding: "10px 14px", display: "flex", gap: 12, alignItems: "flex-start" }}>
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ fontFamily: fontMono, fontSize: 10.5, color: COLORS.accent, marginBottom: 4 }}>{sel.label}</div>
            <Md text={sel.help} style={{ fontSize: 13, color: COLORS.ink, lineHeight: 1.6, overflowWrap: "anywhere" }} />
          </div>
          <button type="button" onClick={() => setOpen(null)} aria-label="Close formula"
                  style={{ border: "none", background: "none", cursor: "pointer", fontSize: 16, color: COLORS.inkMuted, lineHeight: 1 }}>×</button>
        </div>
      )}
    </div>
  );
}

function DataTable({ columns, rows }) {
  return (
    <div className="vmtm-scroll" style={{ overflow: "auto", maxHeight: 420, border: `1px solid ${COLORS.border}`,
                                          borderRadius: 4, marginBottom: 14, background: "#fff" }}>
      <table style={{ borderCollapse: "collapse", width: "100%", fontFamily: fontMono, fontSize: 11 }}>
        <thead>
          <tr>{columns.map((c) => <th key={c} style={{ ...thStyle, position: "sticky", top: 0, zIndex: 1 }}>{c}</th>)}</tr>
        </thead>
        <tbody>
          {rows.map((r, i) => (
            <tr key={i}>
              {r.map((v, j) => (
                <td key={j} style={{ ...tdStyle, color: COLORS.ink, whiteSpace: typeof v === "string" && v.length > 40 ? "normal" : "nowrap" }}>
                  {v === null || v === undefined ? "" : String(v)}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function Blocks({ blocks }) {
  return blocks.map((b, i) => {
    switch (b.t) {
      case "h":
        return <div key={i} style={{ fontSize: 15.5, fontWeight: 800, margin: "6px 0 10px" }}>{b.text}</div>;
      case "md":
        return <Md key={i} text={b.text} style={{ marginBottom: 10 }} />;
      case "caption":
        return <Md key={i} text={b.text} style={{ fontSize: 11.5, color: COLORS.inkMuted, marginBottom: 10 }} />;
      case "success": case "info": case "warning":
        return <Note key={i} kind={b.t} text={b.text} />;
      case "metrics":
        return <Metrics key={i} items={b.items} />;
      case "figure":
        return (
          <figure key={i} style={{ margin: "0 0 14px", background: "#fff", border: `1px solid ${COLORS.border}`, borderRadius: 4, padding: 6 }}>
            <img src={`data:image/png;base64,${b.png}`} alt={b.caption || "graph"} style={{ width: "100%", height: "auto", display: "block" }} />
            {b.caption && <figcaption style={{ fontSize: 11.5, color: COLORS.inkMuted, padding: "4px 4px 0" }}>{b.caption}</figcaption>}
          </figure>
        );
      case "table":
        return <DataTable key={i} columns={b.columns} rows={b.rows} />;
      case "details":
        return (
          <details key={i} style={{ border: `1px solid ${COLORS.border}`, borderRadius: 4, padding: "8px 12px", marginBottom: 12, background: "#fff" }}>
            <summary style={{ cursor: "pointer", fontWeight: 600, fontSize: 13 }}>{b.title}</summary>
            <div style={{ marginTop: 8 }}><Blocks blocks={b.blocks} /></div>
          </details>
        );
      default:
        return null;
    }
  });
}

export function ResultTabs({ view, tab, setTab }) {
  const current = view.tabs.find((t) => t.id === tab) || view.tabs[0];
  return (
    <>
      <div role="tablist" style={{ display: "flex", gap: 2, borderBottom: `1px solid ${COLORS.border}`, marginBottom: 14 }}>
        {view.tabs.map((t) => (
          <button key={t.id} role="tab" aria-selected={t.id === current.id} onClick={() => setTab(t.id)}
                  style={{ fontFamily: fontSans, fontSize: 13, fontWeight: 600, padding: "8px 14px", border: "none",
                           background: "none", cursor: "pointer", marginBottom: -1,
                           color: t.id === current.id ? COLORS.accent : COLORS.inkMuted,
                           borderBottom: `2px solid ${t.id === current.id ? COLORS.accent : "transparent"}` }}>
            {t.title}
          </button>
        ))}
      </div>
      <Blocks blocks={current.blocks} />
    </>
  );
}

export function useTab(initial = "summary") {
  return useState(initial);
}
