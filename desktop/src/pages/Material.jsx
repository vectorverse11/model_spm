import React, { useEffect, useState } from "react";
import { CODES, CUSTOM_TYPE, STD, codeShort, gradesFor, matConstants, materialName } from "../material.js";
import {
  COLORS, CodeReference, Eyebrow, FieldLabel, GradeSelect, LabeledInput, PrimaryButton, TechFrame,
  Alert, Segmented, controlBase, fontMono, tdStyle, thStyle,
} from "../ui.jsx";

const fx = (v, n) => (typeof v === "number" ? v.toFixed(n) : v ?? "—");

export const EMPTY_CUSTOM_GRADE = {
  grade: "", tensile: "", yLt20: "", y20_40: "", yGt40: "", elongation: "",
  bendLe25: "", bendGt25: "", charpyTemp: "", charpyMin: "",
};

/* IS 2062 : 2011 — Table 2, Mechanical Properties (grade lookup + customize) */
function MechanicalPropertiesTable({ data, selected, setSelected, custom, setCustom, isCustom, codeLabel }) {
  const grades = data.map((d) => d.grade);
  const row = data.find((d) => d.grade === selected);

  return (
    <TechFrame style={{ marginBottom: 28 }}>
      <div style={{ background: COLORS.panel, border: `1px solid ${COLORS.border}`, padding: "18px 20px" }}>
        <CodeReference
          code={codeLabel}
          tableName="Mechanical Properties"
          clauses={codeLabel === "IS 2062 : 2011" ? "(Clauses 5, 10.3, 10.3.1, 11.3.1, 12.2 and 12.4)" : ""}
        />

        {!isCustom && (
          <div style={{ maxWidth: 320, marginBottom: 18 }}>
            <FieldLabel>Grade Designation</FieldLabel>
            <GradeSelect value={selected} onChange={setSelected} grades={grades} allowCustom={false} />
          </div>
        )}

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
function ChemicalCompositionTable({ data, initial, isCustom, codeLabel }) {
  const grades = data.map((d) => d.grade);
  const [selected, setSelected] = useState(initial || grades[0]);
  useEffect(() => { if (!grades.includes(selected)) setSelected(initial || grades[0]); },
            [grades.join("|")]); // eslint-disable-line react-hooks/exhaustive-deps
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

  return (
    <TechFrame style={{ marginBottom: 28 }}>
      <div style={{ background: COLORS.panel, border: `1px solid ${COLORS.border}`, padding: "18px 20px" }}>
        <CodeReference
          code={codeLabel}
          tableName="Chemical Properties"
          clauses={codeLabel === "IS 2062 : 2011" ? "(Clauses 5, 8.1 and 8.2)" : ""}
        />

        {!isCustom && (
          <div style={{ maxWidth: 320, marginBottom: 18 }}>
            <FieldLabel>Grade Designation</FieldLabel>
            <GradeSelect value={selected} onChange={setSelected} grades={grades} allowCustom={false} />
          </div>
        )}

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

const FIXED_ROWS = [
  { key: "E", symbol: "E", name: "Modulus of Elasticity", unit: "N/mm²" },
  { key: "G", symbol: "G", name: "Shear Modulus", formula: "G = E / [2(1+ν)]", unit: "N/mm²" },
  { key: "nu", symbol: "ν", name: "Poisson's Ratio", unit: "" },
  { key: "alpha", symbol: "α", name: "Coefficient of Linear Thermal Expansion", unit: "× 10⁻⁶ per °C" },
  { key: "rho", symbol: "ρ", name: "Density", unit: "kg/m³" },
];

function FixedProperties({ material, setMaterial }) {
  const p = material.props;
  const custom = p.mode === "custom";
  const c = matConstants(material);
  const setP = (k, v) => setMaterial({ ...material, props: { ...p, [k]: v } });
  const shown = (k) => {
    if (k === "G") return Number.isFinite(c.G) && c.ok ? c.G.toFixed(2) : "—";
    return custom ? p[k] : STD[k];
  };
  return (
    <TechFrame style={{ marginBottom: 24 }}>
      <div style={{ background: COLORS.panel, border: `1px solid ${COLORS.border}`, padding: "18px 20px" }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 12, flexWrap: "wrap" }}>
          <div>
            <Eyebrow>Fixed Properties</Eyebrow>
            <div style={{ fontSize: 14.5, fontWeight: 700, margin: "4px 0 14px", color: COLORS.ink }}>
              {custom ? "Custom mechanical constants" : "Standard mechanical constants"}
            </div>
          </div>
          <Segmented value={p.mode} onChange={(m) => setMaterial({ ...material, props: { ...p, mode: m } })}
                     options={[{ value: "standard", label: "Standard (steel)" }, { value: "custom", label: "Customize" }]} />
        </div>
        <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
          {FIXED_ROWS.map((r) => (
            <div key={r.key}
                 style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12,
                          padding: "10px 12px", background: COLORS.accentSoft, border: `1px solid ${COLORS.border}`,
                          borderRadius: 4, flexWrap: "wrap" }}>
              <div>
                <span style={{ fontFamily: fontMono, fontWeight: 700, color: COLORS.accent, marginRight: 8 }}>{r.symbol}</span>
                <span style={{ fontSize: 13, color: COLORS.ink }}>{r.name}</span>
                {r.formula && (
                  <div style={{ fontFamily: fontMono, fontSize: 10.5, color: COLORS.inkMuted, marginTop: 2 }}>{r.formula}</div>
                )}
              </div>
              {custom && r.key !== "G" ? (
                <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                  <input aria-label={r.name} type="number" step="any" value={p[r.key]} onChange={(e) => setP(r.key, e.target.value)}
                         style={{ ...controlBase, width: 130, fontFamily: fontMono, fontWeight: 700, textAlign: "right" }} />
                  <span style={{ fontFamily: fontMono, fontSize: 12.5, color: COLORS.ink, minWidth: 92 }}>{r.unit}</span>
                </div>
              ) : (
                <div style={{ fontFamily: fontMono, fontSize: 14, fontWeight: 700, color: COLORS.ink, whiteSpace: "nowrap" }}>
                  {shown(r.key)} {r.unit}
                </div>
              )}
            </div>
          ))}
        </div>
        <div style={{ fontSize: 11.5, color: COLORS.inkMuted, marginTop: 10, lineHeight: 1.5 }}>
          E and ν (and G calculated from them) are used in the calculations of all three tests and are saved with each test.
        </div>
        {custom && !c.ok && <Alert style={{ marginTop: 10 }}>{c.problem}</Alert>}
      </div>
    </TechFrame>
  );
}

export default function Material({ catalog, material, setMaterial, onNext }) {
  const grades = gradesFor(catalog, material.code);
  const mechData = grades;
  const chemData = grades.map((g) => ({ grade: g.grade, rows: g.chemical || [] }));
  const custom = material.custom || EMPTY_CUSTOM_GRADE;
  const isCustomCode = material.code === "custom";
  const name = materialName(material);
  const consts = matConstants(material);
  const gradeOk = isCustomCode ? !!(custom.grade.trim() && Number(custom.yLt20) > 0)
                               : grades.some((g) => g.grade === material.grade);
  const canProceedMaterial = name.length > 0 && consts.ok && gradeOk;

  // keep the selected grade valid for the selected code
  useEffect(() => {
    if (isCustomCode) {
      if (material.grade !== "custom") setMaterial({ ...material, grade: "custom" });
    } else if (!grades.some((g) => g.grade === material.grade)) {
      setMaterial({ ...material, grade: grades[0]?.grade || "" });
    }
  }, [material.code, grades.length]); // eslint-disable-line react-hooks/exhaustive-deps

  function setType(v) {
    const next = { ...material, typeSel: v };
    if (v === CUSTOM_TYPE) next.props = { ...material.props, mode: "custom" };   // other materials: enter their constants
    setMaterial(next);
  }

  return (
    <div className="vmtm-enter" style={{ maxWidth: 720, margin: "0 auto" }}>
      <Eyebrow>VMTM · Material Setup</Eyebrow>
      <h1 style={{ fontSize: 26, fontWeight: 800, margin: "8px 0 2px", letterSpacing: "-0.01em" }}>
        Mechanical and Chemical Properties of Raw Materials
      </h1>
      <p style={{ fontSize: 13.5, color: COLORS.inkMuted, margin: "0 0 24px" }}>
        Confirm the material and its properties before selecting a test.
      </p>

      <div style={{ display: "flex", gap: 14, flexWrap: "wrap", marginBottom: 26 }}>
        <div style={{ width: 320, maxWidth: "100%" }}>
          <FieldLabel>Material Type</FieldLabel>
          <select aria-label="Material Type" style={{ ...controlBase, maxWidth: "100%", cursor: "pointer" }}
                  value={material.typeSel} onChange={(e) => setType(e.target.value)}>
            <option value="Steel">Steel</option>
            <option value={CUSTOM_TYPE}>Customize…</option>
          </select>
        </div>
        {material.typeSel === CUSTOM_TYPE && (
          <div className="vmtm-fade" style={{ width: 320, maxWidth: "100%" }}>
            <FieldLabel>Enter material type</FieldLabel>
            <input aria-label="Enter material type" style={{ ...controlBase, maxWidth: "100%" }} placeholder="e.g. Aluminium"
                   value={material.typeCustom} onChange={(e) => setMaterial({ ...material, typeCustom: e.target.value })} />
          </div>
        )}
      </div>

      <FixedProperties material={material} setMaterial={setMaterial} />

      <TechFrame style={{ marginBottom: 24 }}>
        <div style={{ background: COLORS.panel, border: `1px solid ${COLORS.border}`, padding: "18px 20px" }}>
          <Eyebrow>Mechanical and Chemical Properties</Eyebrow>
          <div style={{ fontSize: 14.5, fontWeight: 700, margin: "4px 0 12px", color: COLORS.ink }}>Design code</div>
          <div style={{ maxWidth: 320 }}>
            <FieldLabel>Select code</FieldLabel>
            <select aria-label="Select code" style={{ ...controlBase, maxWidth: "100%", cursor: "pointer" }}
                    value={material.code} onChange={(e) => setMaterial({ ...material, code: e.target.value })}>
              {CODES.map((c) => <option key={c.id} value={c.id}>{c.label}</option>)}
            </select>
          </div>
          <div style={{ fontSize: 11.5, color: COLORS.inkMuted, marginTop: 8 }}>
            The grade lists below show the grades of the selected code. Choose Customize to enter your own grade.
          </div>
        </div>
      </TechFrame>

      {material.code === "EN" && grades.length === 0 ? (
        <Alert kind="info" style={{ marginBottom: 24 }}>
          Euro code (EN 10025) grades have not been added yet. Select the IS code or Customize for now.
        </Alert>
      ) : (
        <>
          <ChemicalCompositionTable key={material.code} data={chemData} isCustom={isCustomCode}
                                    codeLabel={isCustomCode ? "Custom grade" : codeShort(material.code)}
                                    initial={!isCustomCode ? material.grade : undefined} />
          <MechanicalPropertiesTable
            data={mechData}
            isCustom={isCustomCode}
            codeLabel={isCustomCode ? "Custom grade" : codeShort(material.code)}
            selected={material.grade}
            setSelected={(g) => setMaterial({ ...material, grade: g })}
            custom={custom}
            setCustom={(c) => setMaterial({ ...material, custom: c })}
          />
        </>
      )}

      <div style={{ display: "flex", justifyContent: "flex-end" }}>
        <PrimaryButton disabled={!canProceedMaterial} onClick={onNext}>
          Save and Continue to Test Selection
        </PrimaryButton>
      </div>
    </div>
  );
}
