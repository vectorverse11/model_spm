import React from "react";
import { Alert, COLORS, Calc, Field, Panel, SectionHead, Segmented, Select, fontMono, grid } from "../ui.jsx";
import { f, g, num, pos } from "../fmt.js";

/* Stub Column Test and Column Buckling Test — inputs, as on the Streamlit page. */
const E = 210000, NU = 0.3, G = E / (2 * (1 + NU));
export const CUSTOM = "Customize...";

export const stubLabels = (column) => ({
  W: "Width W — web (mm)",
  D: "Depth D — flange (mm)",
  t: "Thickness t (mm)",
  lip: "Lip length (mm) — 0 if no lip",
  c: column ? "Length L1 — upright between the plates (mm)" : "Length c — cold-formed section (mm)",
  cg_x: "CG distance y_CG from the web centreline (mm)",
  pitch: "Perforation pitch (mm)",
  n_web: "Holes across the web in one row",
  d_web: "Width of one web hole (mm)",
  n_fl: "Holes across each flange in one row",
  d_fl: "Width of one flange hole (mm)",
  cap_W: "Cap width (mm)",
  cap_t: "Cap thickness (mm)",
  base_W: "Base width (mm)",
  base_t: "Base thickness (mm)",
  fy: "Yield stress f_y (N/mm²)",
  gamma_M0: "γ_M0",
  K_custom: "Custom effective length factor K",
  K: "Effective length factor K (Euler: σ_cr = π²E / (K·L/r)²)",
  I_user: "Moment of inertia I (mm⁴)",
  A_user: "Cross-section area A (mm²)",
  least_count: "Dial gauge least count (mm/div)",
  increment: "Load increment per step (kN)",
});

const NUMERIC = ["W", "D", "t", "lip", "c", "cg_x", "pitch", "n_web", "d_web", "n_fl", "d_fl", "cap_W", "cap_t",
                 "base_W", "base_t", "fy", "gamma_M0", "e_alt2", "ecc", "K_custom", "K", "I_user", "A_user",
                 "least_count", "increment"];

export function stubDefaults(material) {
  const custom = material.grade === "custom";
  return {
    grade: custom ? CUSTOM : material.grade, fy: custom ? String(material.custom?.yLt20 || "") : "",
    cg_mode: "calc", alternative: 1, distortional: false, e_alt2: "0", ecc: "0", k_index: 5, K: "0.5",
    ia_mode: "calc",
  };
}

export function stubInputs(d) {
  const out = {};
  for (const k of NUMERIC) out[k] = num(d[k]);
  out.grade = d.grade;
  out.cg_mode = d.cg_mode;
  out.alternative = Number(d.alternative);
  out.distortional = !!d.distortional;
  out.k_index = Number(d.k_index);
  out.ia_mode = d.ia_mode;
  return out;
}

export default function StubForm({ mode, d, set, catalog, missing }) {
  const column = mode === "column";
  const L = stubLabels(column);
  const F = (k, extra = {}) => (
    <Field label={L[k]} value={d[k]} onChange={(v) => set(k, v)} missing={missing.includes(L[k])} {...extra} />
  );
  const v = Object.fromEntries(NUMERIC.map((k) => [k, num(d[k])]));
  const W = pos(d.W), D = pos(d.D), t = pos(d.t), c = pos(d.c), cap_t = pos(d.cap_t), base_t = pos(d.base_t);
  const lip = v.lip !== null && v.lip >= 0 ? v.lip : null;
  const alt = Number(d.alternative);

  // CG by the standard formula
  let cgLine = null;
  if (d.cg_mode !== "custom" && W && D && t && lip !== null) {
    const bw = W - t, bf = lip > 0 ? D - t : D - t / 2, bl = lip > 0 ? lip - t / 2 : 0;
    if (Math.min(bw, bf) > 0) {
      cgLine = `y_CG = b_f(b_f + 2b_l) / (b_w + 2b_f + 2b_l) = ${g(bf)} × (${g(bf)} + 2 × ${g(bl)}) / (${g(bw)} + 2 × ${g(bf)} + 2 × ${g(bl)}) = `;
      cgLine = <>{cgLine}<b>{(bf * (bf + 2 * bl) / (bw + 2 * bf + 2 * bl)).toFixed(3)} mm</b></>;
    }
  }
  const capL = W && base_t ? W + 2 * base_t : null;
  const Ltot = c && cap_t && base_t ? c + 2 * cap_t + 2 * base_t : null;

  const grades = catalog.grades;
  const gr = grades.find((x) => x.grade === d.grade);
  const band = !t || t < 20 ? "< 20 mm" : t <= 40 ? "20–40 mm" : "> 40 mm";
  const fyGrade = gr ? (!t || t < 20 ? gr.yLt20 : t <= 40 ? gr.y20_40 : gr.yGt40) : null;

  // K
  const kf = catalog.k_factors;
  const kIdx = Number(d.k_index);
  const K = column ? (alt === 3 ? pos(d.K) : kIdx < 0 ? pos(d.K_custom) : kf[kIdx]?.K) : null;
  const L_txt = K && Ltot ? <>K·L = {g(K)} × {g(Ltot)} = <b>{f(K * Ltot, 1)} mm</b></> : K ? <>Effective length = {g(K)} L</> : null;

  return (
    <>
      <Panel>
        <SectionHead>Dimensions of Specimen</SectionHead>
        <div style={grid(140)}>
          {F("W")}{F("D")}{F("t")}{F("lip")}{F("c")}
        </div>
        <div style={{ marginTop: 12, fontSize: 12.5, fontWeight: 700, marginBottom: 6 }}>Centre of Gravity (CG)</div>
        <Segmented value={d.cg_mode} onChange={(x) => set("cg_mode", x)}
                   options={[{ value: "calc", label: "Calculate (standard formula)" }, { value: "custom", label: "Customize" }]} />
        {d.cg_mode === "custom" ? <div style={{ marginTop: 10, maxWidth: 320 }}>{F("cg_x")}</div> : cgLine && <Calc>{cgLine}</Calc>}
      </Panel>

      <Panel>
        <SectionHead>Perforations</SectionHead>
        <div style={grid(140)}>
          {F("pitch")}{F("n_web", { step: 1 })}{F("d_web")}{F("n_fl", { step: 1 })}{F("d_fl")}
        </div>
      </Panel>

      <Panel>
        <div style={grid(200, 16)}>
          <div><SectionHead>Cap Plate (a)</SectionHead><div style={{ display: "grid", gap: 10 }}>{F("cap_W")}{F("cap_t")}</div></div>
          <div><SectionHead>Base Plate (b)</SectionHead><div style={{ display: "grid", gap: 10 }}>{F("base_W")}{F("base_t")}</div></div>
        </div>
        {capL && <Calc>Cap Depth = Base Depth = W + 2 × base thickness = {g(W)} + 2 × {g(base_t)} = <b>{g(capL)} mm</b></Calc>}
        {Ltot && (column ? (
          <Calc>L = L1 + 2 × a + 2 × b = {g(c)} + 2 × {g(cap_t)} + 2 × {g(base_t)} = <b>{g(Ltot)} mm</b> (a = cap plate thickness, b = base plate thickness)</Calc>
        ) : (
          <Calc>Buckling length b = c + 2 × (cap t + base t) = {g(c)} + 2 × ({g(cap_t)} + {g(base_t)}) = <b>{g(Ltot)} mm</b></Calc>
        ))}
      </Panel>

      <Panel>
        <SectionHead>Material</SectionHead>
        <div style={grid(160)}>
          <Field label="Grade Designation (IS 2062 : 2011)">
            <Select value={d.grade} onChange={(x) => set("grade", x)}
                    options={[...grades.map((x) => ({ value: x.grade, label: x.grade })), { value: CUSTOM, label: CUSTOM }]} />
          </Field>
          {d.grade === CUSTOM && F("fy")}
          {F("gamma_M0")}
        </div>
        {gr && (
          <Calc>Yield stress <b>f_y = {g(fyGrade)} N/mm²</b> (ReH for t {band}) · Rm = {gr.tensile} N/mm² · elongation {gr.elongation} %</Calc>
        )}
        <div style={{ fontSize: 11.5, color: COLORS.inkMuted, marginTop: 8 }}>
          Fixed: E = {f(E, 0)} N/mm² · G = {f(G, 0)} N/mm² · ν = {NU}
        </div>
      </Panel>

      <Panel>
        <SectionHead>Test</SectionHead>
        <div style={{ fontSize: 11, fontFamily: fontMono, color: COLORS.inkMuted, marginBottom: 6 }}>
          Test arrangement / method
        </div>
        <div style={{ display: "grid", gap: 6, marginBottom: 8 }}>
          {[[1, "Alternative 1 — ball bearings"], [2, "Alternative 2 — clamped platen"],
            [3, "Alternative 3 — CUFSM + DSM (finite strip + Direct Strength Method)"]].map(([a, label]) => (
            <label key={a} style={{ display: "flex", gap: 8, alignItems: "center", fontSize: 13, cursor: "pointer" }}>
              <input type="radio" name={`alt-${mode}`} checked={alt === a} onChange={() => set("alternative", a)} />
              {label}
            </label>
          ))}
        </div>
        <div style={{ fontSize: 11.5, color: COLORS.inkMuted, lineHeight: 1.55, marginBottom: 10 }}>
          {column ? (
            <>All alternatives: flexural and torsional buckling lengths = <b>K·L</b> (K from the end conditions below, L = L1 + 2a + 2b).<br />
              Alt 1: load position between the gross and net centroid, adjusted for the maximum failure load.<br />
              Alt 2: eccentricity e as entered (0 = concentric).<br />
              Alt 3: finite strip signature curve gives the local (and distortional) buckling stress; Direct Strength Method (AISI S100, with holes) gives the strength; concentric load.</>
          ) : (
            <>Alt 1: flexural buckling length = b, torsional = c/2; load position between the gross and net centroid, adjusted for the maximum failure load.<br />
              Alt 2: flexural and torsional buckling lengths = c (full length); eccentricity e as entered (0 = concentric).<br />
              Alt 3: finite strip signature curve gives the local (and distortional) buckling stress; Direct Strength Method (AISI S100, with holes) gives the strength; global lengths = c; concentric load.</>
          )}
        </div>
        {alt === 3 && (
          <label style={{ display: "flex", gap: 8, fontSize: 13, marginBottom: 10, cursor: "pointer" }}
                 title="EN 15512 says the stub column test is not used to observe distortional buckling. Tick to let DSM P_nd govern if lower.">
            <input type="checkbox" checked={!!d.distortional} onChange={(e) => set("distortional", e.target.checked)} />
            Include distortional buckling in the strength (DSM P_nd)
          </label>
        )}
        {alt === 2 && (
          <div style={{ maxWidth: 360, marginBottom: 10 }}>
            <Field label="Eccentricity e of the load (mm) — Alternative 2 (0 = concentric)" value={d.e_alt2}
                   onChange={(x) => set("e_alt2", x)} hint="Measured or chosen eccentricity of the platen load. N_u = 1 / (1/N_c + |e| / (W_eff·f_y))." />
          </div>
        )}

        {column && (
          <div style={{ display: "grid", gap: 12 }}>
            <div style={{ maxWidth: 360 }}>
              <Field label="Eccentricity e of the load from the CG (mm) — for the eccentric load curve" value={d.ecc}
                     onChange={(x) => set("ecc", x)} missing={num(d.ecc) !== null && num(d.ecc) < 0} />
            </div>
            {alt !== 3 ? (
              <>
                <Field label="Effective length factor K — end conditions of the column (Euler: σ_cr = π²E / (K·L/r)²)"
                       hint="Option format: one end (translation, rotation) — other end (translation, rotation). K follows IS 800 : 2007, Table 11.">
                  <Select value={String(kIdx)} onChange={(x) => set("k_index", Number(x))}
                          options={[...kf.map((k) => ({ value: String(k.index), label: k.label.replace(/\s+—\s+/, "  —  ") })),
                                    { value: "-1", label: "Customize K — enter your own value" }]} />
                </Field>
                {kIdx < 0 && <div style={{ maxWidth: 300 }}>{F("K_custom")}</div>}
                {kIdx >= 0 && kf[kIdx] ? (
                  <div style={{ display: "grid", gridTemplateColumns: "150px 1fr", gap: 12, alignItems: "center" }}>
                    <img src={`data:image/png;base64,${kf[kIdx].png}`} alt="End conditions schematic" style={{ width: "100%", height: "auto" }} />
                    <KCard K={K} L_txt={L_txt}>
                      <table style={{ fontSize: 12.5, margin: "6px 0", borderCollapse: "collapse" }}>
                        <tbody>
                          <tr><td style={{ paddingRight: 14 }} /><td style={{ paddingRight: 14, color: COLORS.inkMuted }}>Translation</td><td style={{ color: COLORS.inkMuted }}>Rotation</td></tr>
                          <tr><td style={{ paddingRight: 14, color: COLORS.inkMuted }}>One end</td><td style={{ paddingRight: 14 }}>{kf[kIdx].t1}</td><td>{kf[kIdx].r1}</td></tr>
                          <tr><td style={{ paddingRight: 14, color: COLORS.inkMuted }}>Other end</td><td style={{ paddingRight: 14 }}>{kf[kIdx].t2}</td><td>{kf[kIdx].r2}</td></tr>
                        </tbody>
                      </table>
                    </KCard>
                  </div>
                ) : K ? <KCard K={K} L_txt={L_txt} custom /> : null}
              </>
            ) : (
              <div style={{ maxWidth: 360 }}>
                {F("K", { hint: "Buckling lengths L_F = L_T = K·L (sets N_b,Rd) and the Euler P_cr for the eccentric load. 0.5 = ideal fixed ends; 1.0 = pinned ends.",
                          missing: missing.includes(L.K) || (pos(d.K) !== null && pos(d.K) < 0.01) })}
              </div>
            )}

            <div>
              <div style={{ fontSize: 11, fontFamily: fontMono, color: COLORS.inkMuted, marginBottom: 6 }}>
                I and A for σ_cr = π²E / (K·L/r)², r = √(I/A), and N_b,Rd
              </div>
              <Segmented value={d.ia_mode} onChange={(x) => set("ia_mode", x)}
                         options={[{ value: "calc", label: "Calculate from the section" }, { value: "user", label: "Enter I and A" }]} />
              <div style={{ fontSize: 11, color: COLORS.inkMuted, marginTop: 6, lineHeight: 1.5 }}>
                Calculate: gross area A and minor-axis I_y of the section. Enter: your own I (used as I_y) and A. They replace I_y and A in
                N_cr,y = π²E·I/L_F², i_0² = (I_x + I)/A + x_0² and the Euler σ_cr, so they change N_cr → λ̄ → χ → N_b,Rd.
              </div>
              {d.ia_mode === "user" && (
                <>
                  <div style={{ ...grid(160), marginTop: 10 }}>{F("I_user")}{F("A_user")}</div>
                  {pos(d.I_user) && pos(d.A_user) && K && Ltot && (() => {
                    const I = pos(d.I_user), A = pos(d.A_user), r = Math.sqrt(I / A), sl = K * Ltot / r, sg = Math.PI ** 2 * E / sl ** 2;
                    return (
                      <Calc>
                        r = √({f(I, 1)} / {f(A, 2)}) = <b>{r.toFixed(3)} mm</b> · K·L/r = {g(K)} × {g(Ltot)} / {r.toFixed(3)} = <b>{sl.toFixed(2)}</b><br />
                        σ_cr = π² × {f(E, 0)} / {sl.toFixed(2)}² = <b>{f(sg, 2)} N/mm²</b> · P_cr = σ_cr × A = <b>{f(sg * A / 1000, 2)} kN</b>
                      </Calc>
                    );
                  })()}
                </>
              )}
            </div>
          </div>
        )}
        <div style={{ ...grid(160), marginTop: 12 }}>
          {F("least_count")}{F("increment")}
        </div>
      </Panel>
    </>
  );
}

function KCard({ K, L_txt, custom, children }) {
  return (
    <div style={{ border: "1px solid #d5dbe3", borderRadius: 10, padding: "12px 16px", background: "#f7f9fc" }}>
      <div style={{ fontSize: 12, color: "#5a6470" }}>Effective length factor{custom ? " (custom value)" : ""}</div>
      <div style={{ fontSize: 30, fontWeight: 700, color: "#1f4e79" }}>K = {g(K)}</div>
      {children}
      {L_txt && <div style={{ fontSize: 12.5 }}>{L_txt}</div>}
      <div style={{ fontSize: 11.5, color: "#5a6470", marginTop: 4 }}>Buckling lengths L_F = L_T = K·L → N_cr → λ̄ → χ → N_b,Rd</div>
    </div>
  );
}
