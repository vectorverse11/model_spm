/* Design system — components and tokens taken from VMTMBeamStiffnessUI_6.jsx. */
import React from "react";

/* ---------------------------------------------------------------------
   Style tokens
--------------------------------------------------------------------- */
export const COLORS = {
  bg: "#F7F6F3",
  panel: "#FFFFFF",
  border: "#D7D6D0",
  borderStrong: "#A9ADA6",
  ink: "#1C201D",
  inkMuted: "#6E736C",
  accent: "#2F5A6B",
  accentSoft: "#EBF1F2",
  disabled: "#F0EFEA",
  warnBg: "#FBEAEA",
  warnBorder: "#C0554F",
  warnText: "#8A3A35",
};

export const fontSans = "'Inter', 'Segoe UI', system-ui, sans-serif";
export const fontMono = "'IBM Plex Mono', ui-monospace, 'SFMono-Regular', monospace";

/* ---------------------------------------------------------------------
   Schematic line-icons — one per test, drawn in the structural
   diagram vocabulary (supports, load arrows, buckled shape).
--------------------------------------------------------------------- */
export function BeamIcon() {
  return (
    <svg viewBox="0 0 64 48" width="40" height="30" fill="none" stroke="currentColor" strokeWidth="1.6">
      <line x1="8" y1="30" x2="56" y2="30" />
      <polygon points="8,30 3,40 13,40" />
      <polygon points="56,30 51,40 61,40" />
      <line x1="2" y1="41" x2="14" y2="41" />
      <line x1="50" y1="41" x2="62" y2="41" />
      <line x1="32" y1="8" x2="32" y2="28" />
      <polygon points="32,28 28,20 36,20" />
    </svg>
  );
}

export function StubColumnIcon() {
  return (
    <svg viewBox="0 0 48 64" width="30" height="40" fill="none" stroke="currentColor" strokeWidth="1.6">
      <rect x="16" y="10" width="16" height="34" />
      <line x1="8" y1="8" x2="40" y2="8" />
      <line x1="8" y1="46" x2="40" y2="46" />
      <line x1="24" y1="2" x2="24" y2="8" />
      <polygon points="24,8 20,2 28,2" />
      <line x1="24" y1="46" x2="24" y2="52" />
      <polygon points="24,52 20,46 28,46" />
    </svg>
  );
}

export function BucklingIcon() {
  return (
    <svg viewBox="0 0 48 64" width="30" height="40" fill="none" stroke="currentColor" strokeWidth="1.6">
      <path d="M24 10 C 14 22, 34 32, 24 46" />
      <line x1="10" y1="8" x2="38" y2="8" />
      <line x1="10" y1="48" x2="38" y2="48" />
      <line x1="24" y1="2" x2="24" y2="8" />
      <polygon points="24,8 20,2 28,2" />
    </svg>
  );
}

/* --------------------------- Small building blocks --------------------------- */

export function Eyebrow({ children }) {
  return (
    <div
      style={{
        fontFamily: fontMono,
        fontSize: 11,
        letterSpacing: "0.14em",
        textTransform: "uppercase",
        color: COLORS.inkMuted,
      }}
    >
      {children}
    </div>
  );
}

/* Corner dimension-marks, drafting-style, wrapped around any panel */
export function TechFrame({ children, style, className }) {
  const tick = {
    position: "absolute",
    width: 10,
    height: 10,
    borderColor: COLORS.borderStrong,
  };
  return (
    <div className={className} style={{ position: "relative", ...style }}>
      <span style={{ ...tick, top: -1, left: -1, borderTop: "2px solid", borderLeft: "2px solid" }} />
      <span style={{ ...tick, top: -1, right: -1, borderTop: "2px solid", borderRight: "2px solid" }} />
      <span style={{ ...tick, bottom: -1, left: -1, borderBottom: "2px solid", borderLeft: "2px solid" }} />
      <span style={{ ...tick, bottom: -1, right: -1, borderBottom: "2px solid", borderRight: "2px solid" }} />
      {children}
    </div>
  );
}

export function PrimaryButton({ children, onClick, disabled, small, type = "button", style }) {
  return (
    <button
      type={type}
      className="vmtm-btn-primary"
      onClick={onClick}
      disabled={disabled}
      style={{
        ...style,
        fontFamily: fontSans,
        fontSize: small ? 12 : 13,
        fontWeight: 600,
        padding: small ? "6px 12px" : "9px 18px",
        background: disabled ? COLORS.disabled : COLORS.accent,
        color: disabled ? COLORS.inkMuted : "#fff",
        border: `1px solid ${disabled ? COLORS.border : COLORS.accent}`,
        borderRadius: 2,
        cursor: disabled ? "not-allowed" : "pointer",
      }}
    >
      {children}
    </button>
  );
}

export function GhostButton({ children, onClick, small, disabled, type = "button", style }) {
  return (
    <button
      type={type}
      className="vmtm-btn-ghost"
      onClick={onClick}
      disabled={disabled}
      style={{
        fontFamily: fontSans,
        fontSize: small ? 12 : 13,
        fontWeight: 500,
        padding: small ? "6px 12px" : "9px 18px",
        background: "transparent",
        color: COLORS.ink,
        border: `1px solid ${COLORS.border}`,
        borderRadius: 2,
        cursor: "pointer",
        ...style,
      }}
    >
      {children}
    </button>
  );
}

export const controlBase = {
  fontFamily: fontSans,
  fontSize: 13,
  padding: "8px 10px",
  border: `1px solid ${COLORS.border}`,
  borderRadius: 2,
  color: COLORS.ink,
  background: "#fff",
  width: "100%",
  maxWidth: 320,
};

export function FieldLabel({ children }) {
  return (
    <div style={{ fontFamily: fontSans, fontSize: 13.5, fontWeight: 700, color: COLORS.ink, marginBottom: 8 }}>
      {children}
    </div>
  );
}

export function MaterialImage({ src, alt }) {
  return (
    <div style={{ display: "flex", justifyContent: "center", padding: "4px 0 16px" }}>
      <img src={src} alt={alt} style={{ height: 120, width: "auto" }} />
    </div>
  );
}

export function ItemCard({ children }) {
  return (
    <div
      style={{
        background: COLORS.panel,
        border: `1px solid ${COLORS.border}`,
        borderRadius: 6,
        padding: "18px 18px 20px",
        display: "flex",
        flexDirection: "column",
      }}
    >
      {children}
    </div>
  );
}

export function SpecGrid({ rows }) {
  return (
    <div
      style={{
        display: "grid",
        gridTemplateColumns: "repeat(auto-fit, minmax(84px, 1fr))",
        gap: 10,
        marginTop: 12,
        background: COLORS.accentSoft,
        border: `1px solid ${COLORS.border}`,
        borderRadius: 4,
        padding: "10px 12px",
      }}
    >
      {rows.map(([label, value]) => (
        <div key={label}>
          <div
            style={{
              fontFamily: fontMono,
              fontSize: 10,
              color: COLORS.inkMuted,
              textTransform: "uppercase",
              letterSpacing: "0.04em",
            }}
          >
            {label}
          </div>
          <div style={{ fontFamily: fontMono, fontSize: 14, fontWeight: 700, color: COLORS.accent }}>{value}</div>
        </div>
      ))}
    </div>
  );
}

export function LabeledInput({ label, value, onChange, text, large }) {
  return (
    <label style={{ display: "flex", flexDirection: "column", gap: large ? 7 : 4 }}>
      <span
        style={{
          fontFamily: fontMono,
          fontSize: large ? 11.5 : 10.5,
          color: COLORS.inkMuted,
          textTransform: "uppercase",
          letterSpacing: "0.05em",
          lineHeight: 1.45,
        }}
      >
        {label}
      </span>
      <input
        type={text ? "text" : "number"}
        style={{
          ...controlBase,
          maxWidth: "100%",
          padding: large ? "13px 14px" : controlBase.padding,
          fontSize: large ? 14.5 : controlBase.fontSize,
        }}
        value={value}
        placeholder={text ? "Enter value" : "0.0"}
        onChange={(e) => onChange(e.target.value)}
      />
    </label>
  );
}

export function CriteriaNote({ result }) {
  if (!result) return null;
  return (
    <div
      className="vmtm-fade"
      style={{
        marginTop: 12,
        padding: "9px 11px",
        borderRadius: 4,
        fontSize: 11.5,
        lineHeight: 1.45,
        fontFamily: fontSans,
        background: result.ok ? COLORS.accentSoft : COLORS.warnBg,
        border: `1px solid ${result.ok ? COLORS.accent : COLORS.warnBorder}`,
        color: result.ok ? COLORS.accent : COLORS.warnText,
      }}
    >
      {result.ok ? "\u2713 " : "\u26A0 "}
      {result.message}
    </div>
  );
}

export const thStyle = {
  textAlign: "left",
  padding: "6px 10px",
  background: COLORS.accentSoft,
  color: COLORS.ink,
  border: `1px solid ${COLORS.border}`,
  fontWeight: 700,
  whiteSpace: "nowrap",
};
export const tdStyle = {
  padding: "6px 10px",
  border: `1px solid ${COLORS.border}`,
  color: COLORS.inkMuted,
  whiteSpace: "nowrap",
};

export function ToleranceTable({ title, table }) {
  return (
    <div style={{ marginBottom: 14 }}>
      <div style={{ fontFamily: fontSans, fontSize: 12.5, fontWeight: 700, color: COLORS.ink, marginBottom: 6 }}>
        {title}
      </div>
      <div style={{ overflowX: "auto" }}>
        <table style={{ borderCollapse: "collapse", width: "100%", fontFamily: fontMono, fontSize: 11 }}>
          <thead>
            <tr>
              <th style={thStyle}>Thickness t (mm)</th>
              {table[0].brackets.map((b) => (
                <th key={b.label} style={thStyle}>
                  {b.label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {table.map((row) => (
              <tr key={row.range}>
                <td style={tdStyle}>{row.range}</td>
                {row.brackets.map((b) => (
                  <td key={b.label} style={tdStyle}>
                    {"\u00b1 " + b.tol.toFixed(2)}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export function ModeTabs({ mode, setMode }) {
  const tabs = [
    { id: "select", label: "Select from list" },
    { id: "customize", label: "Customize" },
  ];
  return (
    <div
      style={{
        display: "flex",
        border: `1px solid ${COLORS.border}`,
        borderRadius: 4,
        overflow: "hidden",
        width: "fit-content",
        marginBottom: 22,
      }}
    >
      {tabs.map((t) => (
        <button
          key={t.id}
          onClick={() => setMode(t.id)}
          style={{
            fontFamily: fontSans,
            fontSize: 13,
            fontWeight: 600,
            padding: "9px 22px",
            border: "none",
            cursor: "pointer",
            background: mode === t.id ? COLORS.accent : "#fff",
            color: mode === t.id ? "#fff" : COLORS.ink,
            transition: "background 0.15s ease, color 0.15s ease",
          }}
        >
          {t.label}
        </button>
      ))}
    </div>
  );
}

/* Header used above both grade-lookup tables: IS code + table name + clauses */
export function CodeReference({ code, tableName, clauses }) {
  return (
    <div style={{ marginBottom: 14 }}>
      <Eyebrow>{code}</Eyebrow>
      <div style={{ fontSize: 14.5, fontWeight: 700, margin: "2px 0 2px", color: COLORS.ink }}>{tableName}</div>
      <div style={{ fontFamily: fontMono, fontSize: 11, color: COLORS.inkMuted, fontStyle: "italic" }}>{clauses}</div>
    </div>
  );
}

/* Grade dropdown shared by both lookup tables — always ends with a Customize option */
export function GradeSelect({ value, onChange, grades, allowCustom = true }) {
  return (
    <select
      style={{ ...controlBase, maxWidth: 220, cursor: "pointer" }}
      value={value}
      onChange={(e) => onChange(e.target.value)}
    >
      {grades.map((g) => (
        <option key={g} value={g}>
          {g}
        </option>
      ))}
      {allowCustom && <option value="custom">Customize…</option>}
    </select>
  );
}

/* ---------------------------------------------------------------------
   IS 2062 : 2011 — Table 2, Mechanical Properties (grade lookup + customize)
--------------------------------------------------------------------- */

/* ---------------- Tolerance check (from the design file) ---------------- */

function findToleranceRow(table, t) {
  if (t < 3.0) return table[0];
  if (t < 5.0) return table[1];
  if (t <= 8.0) return table[2];
  return null;
}

// Checks a custom (t, b0) pair against a tolerance table and returns a pass/fail note.
export function checkCriteria(t, bo, table) {
  if (!table || !(t > 0) || !(bo > 0)) return null;
  const row = findToleranceRow(table, t);
  if (!row) {
    return { ok: false, message: `Thickness t = ${t}mm is outside the criteria table range (max 8.0mm). Follow the geometric aspect ratio criteria above.` };
  }
  const maxBo = row.brackets[row.brackets.length - 1].boMax;
  if (bo > maxBo) {
    return { ok: false, message: `Width ${bo}mm exceeds the maximum covered for t = ${t}mm (max ${maxBo}mm). Follow the geometric aspect ratio criteria above.` };
  }
  const bracket = row.brackets.find((br) => bo <= br.boMax);
  return { ok: true, message: `Within criteria \u2014 manufacturing tolerance \u00b1${bracket.tol.toFixed(2)}mm.` };
}

/* ---------------- Page chrome ---------------- */

export const pageBg = {
  fontFamily: fontSans,
  minHeight: "100%",
  color: COLORS.ink,
  background: `
    linear-gradient(${COLORS.bg}, ${COLORS.bg}),
    repeating-linear-gradient(0deg, rgba(0,0,0,0.025) 0, rgba(0,0,0,0.025) 1px, transparent 1px, transparent 32px),
    repeating-linear-gradient(90deg, rgba(0,0,0,0.025) 0, rgba(0,0,0,0.025) 1px, transparent 1px, transparent 32px)
  `,
};

export const GLOBAL_CSS = `
  @keyframes vmtm-rise { from { opacity: 0; transform: translateY(10px); } to { opacity: 1; transform: translateY(0); } }
  @keyframes vmtm-fade { from { opacity: 0; } to { opacity: 1; } }
  @keyframes vmtm-draw { from { stroke-dashoffset: 120; } to { stroke-dashoffset: 0; } }
  @keyframes vmtm-spin { to { transform: rotate(360deg); } }
  @media (prefers-reduced-motion: reduce) {
    *, *::before, *::after { animation-duration: 0.001ms !important; transition-duration: 0.001ms !important; }
  }
  html, body, #root { height: 100%; margin: 0; }
  body { background: ${COLORS.bg}; font-family: ${fontSans}; color: ${COLORS.ink}; }
  * { box-sizing: border-box; }
  html { -webkit-text-size-adjust: 100%; }
  button, a, select, label { -webkit-tap-highlight-color: rgba(0,0,0,0.06); }
  /* tablets and phones: 16 px text in fields so iPad/iPhone Safari does not zoom in on every tap,
     and slightly taller controls for fingers */
  @media (pointer: coarse) {
    input, select, textarea { font-size: 16px !important; min-height: 40px; }
    button { min-height: 36px; }
  }
  .vmtm-btn-primary { transition: filter 0.12s ease, transform 0.08s ease; }
  .vmtm-btn-primary:not(:disabled):hover { filter: brightness(1.12); }
  .vmtm-btn-primary:not(:disabled):active { transform: scale(0.97); }
  .vmtm-btn-ghost { transition: background 0.15s ease, border-color 0.15s ease, transform 0.08s ease; }
  .vmtm-btn-ghost:not(:disabled):hover { background: ${COLORS.accentSoft} !important; border-color: ${COLORS.accent} !important; }
  .vmtm-btn-ghost:not(:disabled):active { transform: scale(0.97); }
  .vmtm-btn-ghost:disabled { opacity: 0.5; cursor: not-allowed !important; }
  .vmtm-test-card { transition: border-color 0.18s ease, transform 0.18s ease, box-shadow 0.18s ease; }
  .vmtm-test-card.available:hover { border-color: ${COLORS.accent}; transform: translateY(-3px); box-shadow: 0 10px 22px rgba(0,0,0,0.08); }
  .vmtm-test-card.available:hover .vmtm-icon { transform: scale(1.08); }
  .vmtm-icon { transition: transform 0.18s ease; display: inline-flex; }
  .vmtm-enter { animation: vmtm-rise 0.42s cubic-bezier(0.16, 1, 0.3, 1) both; }
  .vmtm-enter-fast { animation: vmtm-rise 0.32s cubic-bezier(0.16, 1, 0.3, 1) both; }
  .vmtm-fade { animation: vmtm-fade 0.25s ease both; }
  select, input { transition: outline-color 0.12s ease, border-color 0.15s ease; }
  select:focus, input:focus { outline: 2px solid ${COLORS.accent}; outline-offset: 1px; }
  select:hover, input:hover { border-color: ${COLORS.borderStrong}; }
  input[type=number]::-webkit-inner-spin-button { opacity: 0.4; }
  .vmtm-back { transition: background 0.12s ease, border-color 0.12s ease, color 0.12s ease, box-shadow 0.12s ease; }
  .vmtm-back:hover, .vmtm-back:focus-visible { background: ${COLORS.accentSoft} !important; border-color: ${COLORS.accent} !important;
    color: ${COLORS.accent} !important; box-shadow: 0 0 0 2px ${COLORS.accent}33; outline: none; }
  .vmtm-back:active { background: ${COLORS.accent} !important; color: #fff !important; }
  .vmtm-metric { transition: border-color 0.12s ease, box-shadow 0.12s ease, transform 0.08s ease; }
  .vmtm-metric:not(:disabled):hover { box-shadow: 0 4px 12px rgba(0,0,0,0.07); border-color: ${COLORS.accent} !important; }
  .vmtm-metric:focus-visible { outline: 2px solid ${COLORS.accent}; outline-offset: 2px; }
  .vmtm-row { transition: background 0.12s ease; cursor: pointer; }
  .vmtm-row:hover { background: ${COLORS.accentSoft}; }
  .vmtm-md p { margin: 0 0 8px; }
  .vmtm-md ul, .vmtm-md ol { margin: 0 0 10px; padding-left: 22px; }
  .vmtm-md li { margin-bottom: 6px; }
  .vmtm-md code { font-family: ${fontMono}; font-size: 0.92em; background: ${COLORS.accentSoft}; padding: 1px 4px; border-radius: 2px; }
  .vmtm-md strong { color: ${COLORS.ink}; }
  .vmtm-scroll::-webkit-scrollbar { width: 10px; height: 10px; }
  .vmtm-scroll::-webkit-scrollbar-thumb { background: ${COLORS.border}; border-radius: 5px; border: 2px solid ${COLORS.bg}; }
`;

export function BackLink({ children, onClick }) {
  return (
    <button onClick={onClick} className="vmtm-back"
            style={{ fontFamily: fontMono, fontSize: 12, fontWeight: 600, color: COLORS.ink, background: COLORS.panel,
                     border: `1px solid ${COLORS.borderStrong}`, borderRadius: 3, cursor: "pointer",
                     padding: "5px 12px", marginBottom: 12 }}>
      {children}
    </button>
  );
}

export function PageTitle({ eyebrow, title, sub }) {
  return (
    <>
      <Eyebrow>{eyebrow}</Eyebrow>
      <h1 style={{ fontSize: 26, fontWeight: 800, margin: "8px 0 2px", letterSpacing: "-0.01em" }}>{title}</h1>
      {sub && <p style={{ fontSize: 13.5, color: COLORS.inkMuted, margin: "0 0 24px" }}>{sub}</p>}
    </>
  );
}

export function Panel({ children, style, frame = true }) {
  const inner = (
    <div style={{ background: COLORS.panel, border: `1px solid ${COLORS.border}`, padding: "16px 18px", ...style }}>
      {children}
    </div>
  );
  return frame ? <TechFrame style={{ marginBottom: 18 }}>{inner}</TechFrame> : inner;
}

export function Alert({ kind = "warn", children, style }) {
  const ok = kind === "ok";
  const info = kind === "info";
  return (
    <div
      className="vmtm-fade"
      role={ok || info ? "status" : "alert"}
      style={{
        padding: "10px 12px", borderRadius: 4, fontSize: 12.5, lineHeight: 1.5, whiteSpace: "pre-wrap",
        background: ok || info ? COLORS.accentSoft : COLORS.warnBg,
        border: `1px solid ${ok || info ? COLORS.accent : COLORS.warnBorder}`,
        color: ok || info ? COLORS.accent : COLORS.warnText, ...style,
      }}
    >
      {children}
    </div>
  );
}

export function Spinner({ size = 14 }) {
  return (
    <span
      aria-hidden
      style={{ display: "inline-block", width: size, height: size, border: `2px solid ${COLORS.border}`,
               borderTopColor: COLORS.accent, borderRadius: "50%", animation: "vmtm-spin 0.8s linear infinite",
               verticalAlign: "middle" }}
    />
  );
}

/* Compact form field used in the test input panels. */
export function Field({ label, value, onChange, hint, type = "number", step = "any", missing, children, unit,
                        autoComplete, inputMode }) {
  return (
    <label style={{ display: "flex", flexDirection: "column", gap: 4, minWidth: 0 }}>
      <span style={{ fontFamily: fontMono, fontSize: 11, color: COLORS.inkMuted, lineHeight: 1.4 }}>
        {label}
      </span>
      {children || (
        <div style={{ position: "relative" }}>
          <input
            type={type}
            step={step}
            value={value ?? ""}
            placeholder={type === "number" ? "0.0" : "Enter value"}
            autoComplete={autoComplete}
            inputMode={inputMode || (type === "number" ? "decimal" : undefined)}
            autoCapitalize={type === "number" || inputMode === "email" ? "off" : undefined}
            autoCorrect={inputMode === "email" ? "off" : undefined}
            spellCheck={inputMode === "email" ? false : undefined}
            onChange={(e) => onChange(e.target.value)}
            style={{ ...controlBase, maxWidth: "100%", padding: "7px 9px",
                     paddingRight: unit ? 46 : 9,
                     borderColor: missing ? COLORS.warnBorder : COLORS.border }}
          />
          {unit && (
            <span style={{ position: "absolute", right: 8, top: "50%", transform: "translateY(-50%)",
                           fontFamily: fontMono, fontSize: 10.5, color: COLORS.inkMuted, pointerEvents: "none" }}>
              {unit}
            </span>
          )}
        </div>
      )}
      {hint && <span style={{ fontSize: 11, color: COLORS.inkMuted, lineHeight: 1.4 }}>{hint}</span>}
    </label>
  );
}

export function Select({ value, onChange, options, style }) {
  return (
    <select
      value={value}
      onChange={(e) => onChange(e.target.value)}
      style={{ ...controlBase, maxWidth: "100%", cursor: "pointer", padding: "7px 9px", ...style }}
    >
      {options.map((o) => (
        <option key={String(o.value)} value={o.value}>{o.label}</option>
      ))}
    </select>
  );
}

export function Segmented({ value, onChange, options }) {
  return (
    <div style={{ display: "flex", border: `1px solid ${COLORS.border}`, borderRadius: 4, overflow: "hidden",
                  width: "fit-content", maxWidth: "100%", flexWrap: "wrap" }}>
      {options.map((o) => (
        <button
          key={String(o.value)}
          type="button"
          onClick={() => onChange(o.value)}
          style={{ fontFamily: fontSans, fontSize: 12, fontWeight: 600, padding: "7px 14px", border: "none",
                   cursor: "pointer", background: value === o.value ? COLORS.accent : "#fff",
                   color: value === o.value ? "#fff" : COLORS.ink,
                   transition: "background 0.15s ease, color 0.15s ease" }}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

export function SectionHead({ children }) {
  return (
    <div style={{ fontSize: 13.5, fontWeight: 700, color: COLORS.ink, margin: "2px 0 10px" }}>{children}</div>
  );
}

export function Calc({ children }) {
  return (
    <div style={{ fontFamily: fontMono, fontSize: 11.5, color: COLORS.accent, background: COLORS.accentSoft,
                  border: `1px solid ${COLORS.border}`, borderRadius: 4, padding: "7px 10px", lineHeight: 1.55,
                  marginTop: 8 }}>
      {children}
    </div>
  );
}

export const grid = (min = 150, gap = 12) => ({
  display: "grid", gridTemplateColumns: `repeat(auto-fit, minmax(${min}px, 1fr))`, gap,
});


/* true below `px` wide (tablets in portrait, small windows); follows rotation and resizing */
export function useNarrow(px = 1000) {
  const q = `(max-width: ${px}px)`;
  const [narrow, setNarrow] = React.useState(() => window.matchMedia(q).matches);
  React.useEffect(() => {
    const m = window.matchMedia(q);
    const on = () => setNarrow(m.matches);
    m.addEventListener("change", on);
    return () => m.removeEventListener("change", on);
  }, [q]);
  return narrow;
}
