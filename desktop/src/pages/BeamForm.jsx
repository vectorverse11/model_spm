import React from "react";
import { Alert, COLORS, Calc, Field, Panel, SectionHead, Select, fontMono, grid } from "../ui.jsx";
import { f, g, pos } from "../fmt.js";

/* Beam Stiffness Test (CBFEM) — loading inputs, as on the Streamlit page.
   E, ν and G = E / [2(1 + ν)] come from Material Setup (or the saved test). */
const LOAD_ARM = 400, BEAM_LENGTH = 500;

export const BEAM_LABELS = {
  H: "H — hook connector height, = h (mm)",
  t_p: "t_p — connector thickness (mm)",
  beam_depth: "Beam depth (mm)",
  H_t: "H_t — connector above beam top (mm)",
  I_b: "I_b — moment of inertia of beam, x-axis (mm⁴)",
  L_b: "L_b — beam length (mm)",
  I_h: "I_h — moment of inertia of hook connector (mm⁴)",
  L_h: "L_h — effective hook bending / deformation length (mm)",
  A_h: "A_h — effective hook shear area (mm²)",
  F_kN: "F — force (kN)",
  theta_avail: "θ_available (rad)",
  I_u: "I_u — moment of inertia of upright, x-axis (mm⁴)",
  L_u: "L_u — effective length of deforming upright portion (mm)",
  b_l: "b_l — effective width of lip (mm)",
  t_l: "t_l — lip thickness (mm)",
  L_l: "L_l — effective lip length (mm)",
  P_max_kN: "P — max load (kN)",
  increment: "Load increment per step (kN)",
};

export function beamInputs(d, beamConfig) {
  const out = {};
  for (const k of Object.keys(BEAM_LABELS)) out[k] = d[k] === undefined || d[k] === "" ? null : Number(d[k]);
  out.config = { ...beamConfig, quality: d.quality || "" };
  return out;
}

function KLine({ name, working, value }) {
  if (value === null) return null;
  return <Calc>{name} = {working} = <b>{f(value, 2)} N/mm</b></Calc>;
}

export default function BeamForm({ d, set, beamConfig, catalog, missing, mat }) {
  const E = mat.E, NU = mat.nu, G = E / (2 * (1 + NU));
  const F = (k, extra = {}) => (
    <Field label={BEAM_LABELS[k]} value={d[k]} onChange={(v) => set(k, v)} missing={missing.includes(BEAM_LABELS[k])} {...extra} />
  );
  const v = Object.fromEntries(Object.keys(BEAM_LABELS).map((k) => [k, pos(d[k])]));
  const con = beamConfig?.connector || {};
  const bm = beamConfig?.beam || {};
  const hint = (x) => (x ? `Card value: ${g(x)} mm` : null);
  const grade = catalog.grades.find((x) => x.grade === beamConfig?.grade);
  const qualities = grade ? grade.qualities.map((q) => q.q) : [];

  const hb = v.H && v.H_t && v.beam_depth ? v.H - (v.H_t + v.beam_depth) : null;
  const K1 = v.I_b && v.L_b ? 3 * E * v.I_b / v.L_b ** 3 : null;
  const K2 = v.I_h && v.L_h ? 3 * E * v.I_h / v.L_h ** 3 : null;
  const K3 = v.A_h && v.L_h ? G * v.A_h / v.L_h : null;
  const K5 = v.I_u && v.L_u ? 3 * E * v.I_u / v.L_u ** 3 : null;
  const K6 = v.b_l && v.t_l && v.L_l ? E * v.b_l * v.t_l ** 3 / (4 * v.L_l ** 3) : null;

  return (
    <>
      <Panel>
        <SectionHead>Material — {mat.type}{beamConfig?.code_name ? ` · ${beamConfig.code_name}` : " · IS 2062 : 2011"}</SectionHead>
        <div style={grid(150)}>
          <Field label="Grade designation">
            <input readOnly value={beamConfig?.grade || "—"} style={{ padding: "7px 9px", border: `1px solid ${COLORS.border}`,
                                                                       borderRadius: 2, background: COLORS.disabled, fontSize: 13 }} />
          </Field>
          <Field label="Quality">
            {qualities.length ? (
              <Select value={d.quality || qualities[0]} onChange={(x) => set("quality", x)}
                      options={qualities.map((q) => ({ value: q, label: q }))} />
            ) : (
              <input value={d.quality || ""} onChange={(e) => set("quality", e.target.value)} placeholder="Enter value"
                     style={{ padding: "7px 9px", border: `1px solid ${COLORS.border}`, borderRadius: 2, fontSize: 13 }} />
            )}
          </Field>
        </div>
        <div style={{ fontSize: 11.5, color: COLORS.inkMuted, marginTop: 8 }}>
          Material constants (Material Setup): E = {f(E, 0)} N/mm² · G = E / [2(1+ν)] = {f(G, 0)} N/mm² · ν = {NU}
        </div>
      </Panel>

      <Panel>
        <SectionHead>Hook Connector & Beam Geometry</SectionHead>
        <div style={grid(150)}>
          {F("H", { hint: hint(con.H), unit: "mm" })}
          {F("t_p", { hint: hint(con.t ?? con.T), unit: "mm" })}
          {F("beam_depth", { hint: hint(bm.H), unit: "mm" })}
          {F("H_t", { unit: "mm" })}
        </div>
        {hb !== null && v.t_p && (hb > 0 ? (
          <Calc>
            H_b = H − (H_t + beam depth) = {g(v.H)} − ({g(v.H_t)} + {g(v.beam_depth)}) = <b>{g(hb)} mm</b> ·
            t_p / H_b = {g(v.t_p)}/{g(hb)} = <b>{(v.t_p / hb).toFixed(5)} rad</b> (for reference — θ_available is entered in C4)
          </Calc>
        ) : (
          <Alert style={{ marginTop: 8 }}>
            H_b = {g(v.H)} − ({g(v.H_t)} + {g(v.beam_depth)}) = {g(hb)} mm. It must be greater than 0.
          </Alert>
        ))}
      </Panel>

      <Panel>
        <SectionHead>Component Stiffness</SectionHead>
        <div style={{ display: "grid", gap: 12 }}>
          <Comp title="C1 · Beam local deformation" formula="K1 = 3·E·I_b / L_b³">
            <div style={grid(150)}>{F("I_b", { hint: "Also used in δ_max = P·a²(3l − a)/(6·E·I)." })}{F("L_b")}</div>
            <KLine name="K1" working={`3 × ${f(E, 0)} × ${g(v.I_b)} / ${g(v.L_b)}³`} value={K1} />
          </Comp>
          <Comp title="C2 · Hook bending" formula="K2 = 3·E·I_h / L_h³">
            <div style={grid(150)}>{F("I_h")}{F("L_h", { hint: "Used by C2 and C3." })}</div>
            <KLine name="K2" working={`3 × ${f(E, 0)} × ${g(v.I_h)} / ${g(v.L_h)}³`} value={K2} />
          </Comp>
          <Comp title="C3 · Hook shear" formula="K3 = G·A_h / L_h">
            <div style={grid(150)}>{F("A_h")}</div>
            <div style={{ fontSize: 11.5, color: COLORS.inkMuted, marginTop: 4 }}>L_h is taken from C2.</div>
            <KLine name="K3" working={`${f(G, 0)} × ${g(v.A_h)} / ${g(v.L_h)}`} value={K3} />
          </Comp>
          <Comp title="C4 · Hook–upright bearing" formula="K4 = F / θ_available  (kN/rad)">
            <div style={grid(150)}>{F("F_kN")}{F("theta_avail", { hint: "Enter in radians. It is not converted to mm." })}</div>
            {v.F_kN && v.theta_avail && (
              <Calc>K4 = {g(v.F_kN)} / {g(v.theta_avail)} = <b>{f(v.F_kN / v.theta_avail, 4)} kN/rad</b></Calc>
            )}
          </Comp>
          <Comp title="C5 · Upright local deformation" formula="K5 = 3·E·I_u / L_u³">
            <div style={grid(150)}>{F("I_u")}{F("L_u")}</div>
            <KLine name="K5" working={`3 × ${f(E, 0)} × ${g(v.I_u)} / ${g(v.L_u)}³`} value={K5} />
          </Comp>
          <Comp title="C6 · Upright lip deformation" formula="K6 = E·b_l·t_l³ / (4·L_l³)">
            <div style={grid(120)}>{F("b_l")}{F("t_l")}{F("L_l")}</div>
            <KLine name="K6" working={`${f(E, 0)} × ${g(v.b_l)} × ${g(v.t_l)}³ / (4 × ${g(v.L_l)}³)`} value={K6} />
          </Comp>
        </div>
      </Panel>

      <Panel>
        <SectionHead>Max Deflection (test stop)</SectionHead>
        <div style={{ fontFamily: fontMono, fontSize: 11.5, color: COLORS.inkMuted, marginBottom: 8 }}>
          δ_max = [P·a²·(3l − a)] / (6·E·I) · P = max load, a = 400 mm, l = 500 mm, I = I_b (from C1)
        </div>
        <div style={grid(150)}>
          {F("P_max_kN", { hint: "Max load, used only to calculate δ_max — not the step load." })}
          {F("increment", { hint: "Load starts at 0 kN and increases by this amount every step until the max deflection is reached." })}
        </div>
        {v.P_max_kN && v.I_b && (
          <Calc>
            δ_max = {f(v.P_max_kN * 1000, 0)} × {g(LOAD_ARM)}² × (3 × {g(BEAM_LENGTH)} − {g(LOAD_ARM)}) / (6 × {f(E, 0)} × {g(v.I_b)}) ={" "}
            <b>{(v.P_max_kN * 1000 * LOAD_ARM ** 2 * (3 * BEAM_LENGTH - LOAD_ARM) / (6 * E * v.I_b)).toFixed(4)} mm</b>
          </Calc>
        )}
      </Panel>
    </>
  );
}

function Comp({ title, formula, children }) {
  return (
    <div style={{ border: `1px solid ${COLORS.border}`, borderRadius: 4, padding: "10px 12px", background: "#fff" }}>
      <div style={{ fontSize: 12.5, fontWeight: 700 }}>{title}</div>
      <div style={{ fontFamily: fontMono, fontSize: 11, color: COLORS.accent, margin: "2px 0 8px" }}>{formula}</div>
      {children}
    </div>
  );
}
