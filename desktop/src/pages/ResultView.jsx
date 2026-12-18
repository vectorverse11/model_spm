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

function Metrics({ items }) {
  return (
    <div style={{ display: "grid", gridTemplateColumns: `repeat(auto-fit, minmax(190px, 1fr))`, gap: 10, marginBottom: 14 }}>
      {items.map((m) => (
        <div key={m.label}
             style={{ background: m.highlight ? "rgba(30,123,69,0.07)" : COLORS.panel,
                      border: m.highlight ? `2px solid ${GREEN}` : `1px solid ${COLORS.border}`,
                      borderRadius: 6, padding: "10px 12px", minWidth: 0 }}>
          <div style={{ fontFamily: fontMono, fontSize: 11, color: COLORS.inkMuted, lineHeight: 1.35 }}>{m.label}</div>
          <div style={{ fontSize: 22, fontWeight: 800, color: m.highlight ? GREEN : COLORS.ink, margin: "4px 0 6px",
                        fontFamily: fontSans }}>{m.value}</div>
          {m.help && <Md text={m.help} style={{ fontSize: 11.5, color: COLORS.inkMuted, lineHeight: 1.5 }} />}
        </div>
      ))}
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
