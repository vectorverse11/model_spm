import React, { useState } from "react";
import {
  COLORS, CodeReference, Eyebrow, FieldLabel, GradeSelect, LabeledInput, PrimaryButton, TechFrame,
  controlBase, fontMono, tdStyle, thStyle,
} from "../ui.jsx";

const fx = (v, n) => (typeof v === "number" ? v.toFixed(n) : v ?? "—");

/* Fixed material properties (Steel) — constants, not user-editable. */
const MATERIAL_E = 210000; // N/mm²
const MATERIAL_V = 0.3;
const MATERIAL_G = (MATERIAL_E / (2 * (1 + MATERIAL_V))).toFixed(2);

const FIXED_PROPERTIES = [
  { symbol: "E", name: "Modulus of Elasticity", value: `${MATERIAL_E}`, unit: "N/mm²" },
  { symbol: "G", name: "Shear Modulus", formula: "G = E / [2(1+ν)]", value: MATERIAL_G, unit: "N/mm²" },
  { symbol: "ν", name: "Poisson's Ratio", value: `${MATERIAL_V}`, unit: "" },
  { symbol: "α", name: "Coefficient of Linear Thermal Expansion", value: "12 × 10⁻⁶", unit: "per °C" },
  { symbol: "ρ", name: "Density", value: "7850", unit: "kg/m³" },
];


export const EMPTY_CUSTOM_GRADE = {
  grade: "", tensile: "", yLt20: "", y20_40: "", yGt40: "", elongation: "",
  bendLe25: "", bendGt25: "", charpyTemp: "", charpyMin: "",
};

/* IS 2062 : 2011 — Table 2, Mechanical Properties (grade lookup + customize) */
function MechanicalPropertiesTable({ data, selected, setSelected, custom, setCustom }) {
  const grades = data.map((d) => d.grade);
  const row = data.find((d) => d.grade === selected);
  const isCustom = selected === "custom";

  return (
    <TechFrame style={{ marginBottom: 28 }}>
      <div style={{ background: COLORS.panel, border: `1px solid ${COLORS.border}`, padding: "18px 20px" }}>
        <CodeReference
          code="IS 2062 : 2011"
          tableName="Mechanical Properties"
          clauses="(Clauses 5, 10.3, 10.3.1, 11.3.1, 12.2 and 12.4)"
        />

        <div style={{ maxWidth: 320, marginBottom: 18 }}>
          <FieldLabel>Grade Designation</FieldLabel>
          <GradeSelect value={selected} onChange={setSelected} grades={grades} />
        </div>

        {!isCustom && row && (
          <div style={{ overflowX: "auto" }}>
            <table style={{ borderCollapse: "collapse", width: "100%", fontFamily: fontMono, fontSize: 11 }}>
              <thead>
                <tr>
                  <th style={thStyle}>Quality</th>
                  <th style={thStyle}>Tensile Strength Rm, Min MPa</th>
                  <th style={thStyle}>Yield Stress &lt;20</th>
                  <th style={thStyle}>Yield Stress 20-40</th>
                  <th style={thStyle}>Yield Stress &gt;40</th>
                  <th style={thStyle}>% Elongation</th>
                  <th style={thStyle}>Bend Dia ≤25</th>
                  <th style={thStyle}>Bend Dia &gt;25</th>
                  <th style={thStyle}>Charpy Temp °C</th>
                  <th style={thStyle}>Charpy Min J</th>
                </tr>
              </thead>
              <tbody>
                {row.qualities.map((ql) => (
                  <tr key={ql.q}>
                    <td style={{ ...tdStyle, fontWeight: 700, color: COLORS.ink }}>{ql.q}</td>
                    <td style={tdStyle}>{row.tensile}</td>
                    <td style={tdStyle}>{row.yLt20}</td>
                    <td style={tdStyle}>{row.y20_40}</td>
                    <td style={tdStyle}>{row.yGt40}</td>
                    <td style={tdStyle}>{row.elongation}</td>
                    <td style={tdStyle}>{row.bendLe25}</td>
                    <td style={tdStyle}>{row.bendGt25}</td>
                    <td style={tdStyle}>{ql.temp}</td>
                    <td style={tdStyle}>{ql.min}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {isCustom && (
          <div className="vmtm-fade">
            <div style={{ maxWidth: 320, marginBottom: 16 }}>
              <LabeledInput
                text
                label="Grade / Quality Designation"
                value={custom.grade}
                onChange={(v) => setCustom({ ...custom, grade: v })}
              />
            </div>
            <div
              style={{
                display: "grid",
                gridTemplateColumns: "repeat(auto-fit, minmax(160px, 1fr))",
                columnGap: 18,
                rowGap: 18,
              }}
            >
              <LabeledInput label="Tensile Strength (MPa)" value={custom.tensile} onChange={(v) => setCustom({ ...custom, tensile: v })} />
              <LabeledInput label="Yield Stress <20 (MPa)" value={custom.yLt20} onChange={(v) => setCustom({ ...custom, yLt20: v })} />
              <LabeledInput label="Yield Stress 20-40 (MPa)" value={custom.y20_40} onChange={(v) => setCustom({ ...custom, y20_40: v })} />
              <LabeledInput label="Yield Stress >40 (MPa)" value={custom.yGt40} onChange={(v) => setCustom({ ...custom, yGt40: v })} />
              <LabeledInput label="% Elongation" value={custom.elongation} onChange={(v) => setCustom({ ...custom, elongation: v })} />
              <LabeledInput text label="Bend Dia ≤25 (t)" value={custom.bendLe25} onChange={(v) => setCustom({ ...custom, bendLe25: v })} />
              <LabeledInput text label="Bend Dia >25 (t)" value={custom.bendGt25} onChange={(v) => setCustom({ ...custom, bendGt25: v })} />
              <LabeledInput text label="Charpy Temp (°C)" value={custom.charpyTemp} onChange={(v) => setCustom({ ...custom, charpyTemp: v })} />
              <LabeledInput label="Charpy Min (J)" value={custom.charpyMin} onChange={(v) => setCustom({ ...custom, charpyMin: v })} />
            </div>
          </div>
        )}
      </div>
    </TechFrame>
  );
}

/* ---------------------------------------------------------------------
   IS 2062 : 2011 — Table 1, Chemical Composition (grade lookup + customize)

/* IS 2062 : 2011 — Table 1, Chemical Composition (grade lookup + customize) */
function ChemicalCompositionTable({ data, initial }) {
  const grades = data.map((d) => d.grade);
  const [selected, setSelected] = useState(initial || grades[0]);
  const [custom, setCustom] = useState({
    grade: "",
    C: "",
    Mn: "",
    S: "",
    P: "",
    Si: "",
    CE: "",
    deox: "",
  });

  const row = data.find((d) => d.grade === selected);
  const isCustom = selected === "custom";

  return (
    <TechFrame style={{ marginBottom: 28 }}>
      <div style={{ background: COLORS.panel, border: `1px solid ${COLORS.border}`, padding: "18px 20px" }}>
        <CodeReference
          code="IS 2062 : 2011"
          tableName="Chemical Properties"
          clauses="(Clauses 5, 8.1 and 8.2)"
        />

        <div style={{ maxWidth: 320, marginBottom: 18 }}>
          <FieldLabel>Grade Designation</FieldLabel>
          <GradeSelect value={selected} onChange={setSelected} grades={grades} />
        </div>

        {!isCustom && row && (
          <div style={{ overflowX: "auto" }}>
            <table style={{ borderCollapse: "collapse", width: "100%", fontFamily: fontMono, fontSize: 11 }}>
              <thead>
                <tr>
                  <th style={thStyle}>Quality</th>
                  <th style={thStyle}>C, Max %</th>
                  <th style={thStyle}>Mn, Max %</th>
                  <th style={thStyle}>S, Max %</th>
                  <th style={thStyle}>P, Max %</th>
                  <th style={thStyle}>Si, Max %</th>
                  <th style={thStyle}>Carbon Equiv. (CE), Max</th>
                  <th style={thStyle}>Mode of Deoxidation</th>
                </tr>
              </thead>
              <tbody>
                {row.rows.map((r) => (
                  <tr key={r.q}>
                    <td style={{ ...tdStyle, fontWeight: 700, color: COLORS.ink }}>{r.q}</td>
                    <td style={tdStyle}>{fx(r.C, 2)}</td>
                    <td style={tdStyle}>{fx(r.Mn, 2)}</td>
                    <td style={tdStyle}>{fx(r.S, 3)}</td>
                    <td style={tdStyle}>{fx(r.P, 3)}</td>
                    <td style={tdStyle}>{fx(r.Si, 2)}</td>
                    <td style={tdStyle}>{fx(r.CE, 2)}</td>
                    <td style={tdStyle}>{r.deox}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {isCustom && (
          <div className="vmtm-fade">
            <div style={{ maxWidth: 320, marginBottom: 16 }}>
              <LabeledInput
                text
                label="Grade / Quality Designation"
                value={custom.grade}
                onChange={(v) => setCustom({ ...custom, grade: v })}
              />
            </div>
            <div
              style={{
                display: "grid",
                gridTemplateColumns: "repeat(auto-fit, minmax(160px, 1fr))",
                columnGap: 18,
                rowGap: 18,
              }}
            >
              <LabeledInput label="C, Max %" value={custom.C} onChange={(v) => setCustom({ ...custom, C: v })} />
              <LabeledInput label="Mn, Max %" value={custom.Mn} onChange={(v) => setCustom({ ...custom, Mn: v })} />
              <LabeledInput label="S, Max %" value={custom.S} onChange={(v) => setCustom({ ...custom, S: v })} />
              <LabeledInput label="P, Max %" value={custom.P} onChange={(v) => setCustom({ ...custom, P: v })} />
              <LabeledInput label="Si, Max %" value={custom.Si} onChange={(v) => setCustom({ ...custom, Si: v })} />
              <LabeledInput label="Carbon Equivalent (CE), Max" value={custom.CE} onChange={(v) => setCustom({ ...custom, CE: v })} />
              <LabeledInput text label="Mode of Deoxidation" value={custom.deox} onChange={(v) => setCustom({ ...custom, deox: v })} />
            </div>
          </div>
        )}
      </div>
    </TechFrame>
  );
}

export default function Material({ catalog, material, setMaterial, onNext }) {
  const mechData = catalog.grades;
  const chemData = catalog.grades.map((g) => ({ grade: g.grade, rows: g.chemical || [] }));
  const custom = material.custom || EMPTY_CUSTOM_GRADE;
  const canProceedMaterial = material.type.trim().length > 0 &&
    (material.grade !== "custom" || (custom.grade.trim() && Number(custom.yLt20) > 0));

  return (
    <div className="vmtm-enter" style={{ maxWidth: 720, margin: "0 auto" }}>
      <Eyebrow>VMTM · Material Setup</Eyebrow>
      <h1 style={{ fontSize: 26, fontWeight: 800, margin: "8px 0 2px", letterSpacing: "-0.01em" }}>
        Mechanical and Chemical Properties of Raw Materials
      </h1>
      <p style={{ fontSize: 13.5, color: COLORS.inkMuted, margin: "0 0 24px" }}>
        Confirm the material and its properties before selecting a test.
      </p>

      <div style={{ maxWidth: 320, marginBottom: 26 }}>
        <FieldLabel>Material Type</FieldLabel>
        <input
          style={{ ...controlBase, maxWidth: "100%" }}
          value={material.type}
          onChange={(e) => setMaterial({ ...material, type: e.target.value })}
        />
      </div>

      <TechFrame style={{ marginBottom: 24 }}>
        <div style={{ background: COLORS.panel, border: `1px solid ${COLORS.border}`, padding: "18px 20px" }}>
          <Eyebrow>Fixed Properties</Eyebrow>
          <div style={{ fontSize: 14.5, fontWeight: 700, margin: "4px 0 14px", color: COLORS.ink }}>
            Standard mechanical constants
          </div>
          <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
            {FIXED_PROPERTIES.map((p) => (
              <div
                key={p.symbol}
                style={{
                  display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12,
                  padding: "10px 12px", background: COLORS.accentSoft, border: `1px solid ${COLORS.border}`,
                  borderRadius: 4, flexWrap: "wrap",
                }}
              >
                <div>
                  <span style={{ fontFamily: fontMono, fontWeight: 700, color: COLORS.accent, marginRight: 8 }}>
                    {p.symbol}
                  </span>
                  <span style={{ fontSize: 13, color: COLORS.ink }}>{p.name}</span>
                  {p.formula && (
                    <div style={{ fontFamily: fontMono, fontSize: 10.5, color: COLORS.inkMuted, marginTop: 2 }}>
                      {p.formula}
                    </div>
                  )}
                </div>
                <div style={{ fontFamily: fontMono, fontSize: 14, fontWeight: 700, color: COLORS.ink, whiteSpace: "nowrap" }}>
                  {p.value} {p.unit}
                </div>
              </div>
            ))}
          </div>
        </div>
      </TechFrame>

      <ChemicalCompositionTable data={chemData} initial={material.grade !== "custom" ? material.grade : undefined} />

      <MechanicalPropertiesTable
        data={mechData}
        selected={material.grade}
        setSelected={(g) => setMaterial({ ...material, grade: g })}
        custom={custom}
        setCustom={(c) => setMaterial({ ...material, custom: c })}
      />

      <div style={{ display: "flex", justifyContent: "flex-end" }}>
        <PrimaryButton disabled={!canProceedMaterial} onClick={onNext}>
          Save and Continue to Test Selection
        </PrimaryButton>
      </div>
    </div>
  );
}
