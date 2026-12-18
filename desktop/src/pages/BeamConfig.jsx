import React, { useState } from "react";
import {
  BackLink, COLORS, CriteriaNote, Eyebrow, FieldLabel, ItemCard, LabeledInput, MaterialImage, ModeTabs,
  PrimaryButton, SpecGrid, TechFrame, ToleranceTable, checkCriteria, controlBase, fontMono,
} from "../ui.jsx";
import { BEAM_IMG, CONNECTOR_IMG, UPRIGHT_IMG } from "../assets/images.js";

/* Beam Stiffness Test — Configuration (from the design file). Section lists come from the database. */
export default function BeamConfig({ catalog, test, material, initial, onBack, onProceed }) {
  const UPRIGHT_DATA = catalog.uprights;
  const BEAM_DATA = catalog.beams;
  const CONNECTOR_DATA = catalog.connectors;
  const TOLERANCE_STIFFENED = catalog.tolerance_stiffened;
  const TOLERANCE_UNSTIFFENED = catalog.tolerance_unstiffened;
  const init = initial || {};
  const clientName = test.client.name;

  const [numTests, setNumTests] = useState(init.tests || 1);
  const [mode, setMode] = useState(init.mode || "select");

  const pick = (list, label) => (list.find((d) => d.label === label) ? label : list[0]?.label || "");
  const [uprightSel, setUprightSel] = useState(pick(UPRIGHT_DATA, init.mode === "select" ? init.upright?.label : ""));
  const [beamSel, setBeamSel] = useState(pick(BEAM_DATA, init.mode === "select" ? init.beam?.label : ""));
  const [connectorSel, setConnectorSel] = useState(pick(CONNECTOR_DATA, init.mode === "select" ? init.connector?.label : ""));

  const selUpright = UPRIGHT_DATA.find((d) => d.label === uprightSel);
  const selBeam = BEAM_DATA.find((d) => d.label === beamSel);
  const selConnector = CONNECTOR_DATA.find((d) => d.label === connectorSel);

  const autoCode =
    selUpright && selBeam && selConnector
      ? `${selBeam.code}_${selBeam.type.replace(/\s+/g, "")}_${selUpright.code}_${selConnector.code}`
      : "";

  const str = (v) => (v === undefined || v === null ? "" : String(v));
  const ci = init.mode === "customize" ? init : {};
  const [custUpright, setCustUpright] = useState({ D: str(ci.upright?.D), W: str(ci.upright?.W), b: str(ci.upright?.b), t: str(ci.upright?.t) });
  const [custBeam, setCustBeam] = useState({ H: str(ci.beam?.H), W: str(ci.beam?.W), t: str(ci.beam?.t), type: str(ci.beam?.type) });
  const [custConnector, setCustConnector] = useState({ lips: str(ci.connector?.lips), H: str(ci.connector?.H), D: str(ci.connector?.D), W: str(ci.connector?.W), t: str(ci.connector?.t) });
  const [customCode, setCustomCode] = useState(init.mode === "customize" ? init.code || "" : "");

  const custUprightType = custUpright.W && custUpright.t ? `${custUpright.W}${custUpright.t}` : "";
  const custConnectorType = custConnector.lips ? `${custConnector.lips}L` : "";

  const uprightCriteria = checkCriteria(parseFloat(custUpright.t), parseFloat(custUpright.b), TOLERANCE_UNSTIFFENED);
  const beamCriteria = checkCriteria(parseFloat(custBeam.t), parseFloat(custBeam.W), TOLERANCE_STIFFENED);
  const connectorCriteria = checkCriteria(parseFloat(custConnector.t), parseFloat(custConnector.W), TOLERANCE_UNSTIFFENED);

  const canSave = numTests >= 1 && (mode === "select" ? !!autoCode : customCode.trim().length > 0);
  const gradeName = material.grade === "custom" ? (material.custom?.grade || "Custom grade") : material.grade;

  function handleSave() {
    const num = (o) => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, k === "type" ? v : (v === "" ? null : Number(v))]));
    const cfg = mode === "select"
      ? { mode, upright: selUpright, beam: selBeam, connector: selConnector, code: autoCode }
      : { mode, code: customCode.trim(),
          upright: { label: `Custom upright${custUprightType ? " " + custUprightType : ""}`, ...num(custUpright) },
          beam: { label: custBeam.type || "Custom beam", ...num(custBeam) },
          connector: { label: custConnectorType ? `Custom ${custConnectorType} connector` : "Custom connector",
                       ...num(custConnector) } };
    onProceed({ ...cfg, tests: numTests, grade: gradeName, quality: init.quality || "" });
  }

  const cardsGrid = { display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(260px, 1fr))", gap: 16, marginBottom: 24 };

  return (
    <div className="vmtm-enter" style={{ maxWidth: 980, margin: "0 auto" }}>
      <BackLink onClick={onBack}>← Back to client</BackLink>
      <Eyebrow>VMTM · Test 01 · {test.project_no}</Eyebrow>
      <h1 style={{ fontSize: 26, fontWeight: 800, margin: "8px 0 2px", letterSpacing: "-0.01em" }}>
        Beam Stiffness Test — Configuration
      </h1>
      <p style={{ fontSize: 13.5, color: COLORS.inkMuted, margin: "0 0 24px" }}>
        Choose from the standard list, or switch to Customize to enter your own dimensions.
      </p>

      <div style={{ maxWidth: 380, marginBottom: 26 }}>
        <FieldLabel>Client Name</FieldLabel>
        <input style={{ ...controlBase, maxWidth: "100%", background: COLORS.disabled }} value={clientName} readOnly />
      </div>

      <ModeTabs mode={mode} setMode={setMode} />

      {mode === "select" ? (
        <>
          <div style={cardsGrid}>
            <ItemCard>
              <MaterialImage src={UPRIGHT_IMG} alt="Upright cross-section" />
              <FieldLabel>Select Upright</FieldLabel>
              <ListSelect list={UPRIGHT_DATA} value={uprightSel} onChange={setUprightSel} />
              {selUpright && <SpecGrid rows={[["D (mm)", selUpright.D], ["W (mm)", selUpright.W], ["b (mm)", selUpright.b], ["t (mm)", selUpright.t]]} />}
            </ItemCard>
            <ItemCard>
              <MaterialImage src={BEAM_IMG} alt="Beam cross-section" />
              <FieldLabel>Select Type of Beam</FieldLabel>
              <ListSelect list={BEAM_DATA} value={beamSel} onChange={setBeamSel} />
              {selBeam && <SpecGrid rows={[["H (mm)", selBeam.H], ["W (mm)", selBeam.W], ["t (mm)", selBeam.t]]} />}
            </ItemCard>
            <ItemCard>
              <MaterialImage src={CONNECTOR_IMG} alt="Hook connector detail" />
              <FieldLabel>Connector Type</FieldLabel>
              <ListSelect list={CONNECTOR_DATA} value={connectorSel} onChange={setConnectorSel} />
              {selConnector && <SpecGrid rows={[["No. of lip", selConnector.lips], ["H (mm)", selConnector.H], ["D (mm)", selConnector.D], ["W (mm)", selConnector.W], ["t (mm)", selConnector.t]]} />}
            </ItemCard>
          </div>
          <NumTests value={numTests} onChange={setNumTests} />
          <TechFrame style={{ marginBottom: 24 }}>
            <div style={{ border: `1px solid ${COLORS.accent}`, background: COLORS.accentSoft, padding: "16px 20px" }}>
              <Eyebrow>Assembly Identification Code</Eyebrow>
              <div className="vmtm-fade" style={{ fontFamily: fontMono, fontSize: 22, fontWeight: 700, color: COLORS.accent,
                                                  marginTop: 4, letterSpacing: "0.02em" }}>
                {autoCode}
              </div>
            </div>
          </TechFrame>
        </>
      ) : (
        <>
          <TechFrame style={{ marginBottom: 24 }}>
            <div style={{ background: COLORS.panel, border: `1px solid ${COLORS.border}`, padding: "18px 20px" }}>
              <Eyebrow>Check Criteria for Customization</Eyebrow>
              <div style={{ fontSize: 14.5, fontWeight: 700, margin: "4px 0 14px", color: COLORS.ink }}>
                Geometrical Aspect Ratio
              </div>
              <ToleranceTable title="Table 4 — Tolerances on width b₀ of stiffened plane elements" table={TOLERANCE_STIFFENED} />
              <ToleranceTable title="Table 5 — Tolerances on width b₀ of un-stiffened plane elements" table={TOLERANCE_UNSTIFFENED} />
              <div style={{ fontSize: 11.5, color: COLORS.inkMuted, lineHeight: 1.5 }}>
                Keep the width-to-thickness ratio of each custom part within the ranges above. Entries outside
                this range are flagged under the relevant field.
              </div>
            </div>
          </TechFrame>
          <div style={cardsGrid}>
            <ItemCard>
              <MaterialImage src={UPRIGHT_IMG} alt="Upright cross-section" />
              <FieldLabel>Customize Upright</FieldLabel>
              <div style={{ display: "grid", gap: 10 }}>
                {["D", "W", "b", "t"].map((k) => (
                  <LabeledInput key={k} label={`${k} (mm)`} value={custUpright[k]} onChange={(v) => setCustUpright({ ...custUpright, [k]: v })} />
                ))}
              </div>
              {custUprightType && <SpecGrid rows={[["Type of upright", custUprightType]]} />}
              <CriteriaNote result={uprightCriteria} />
            </ItemCard>
            <ItemCard>
              <MaterialImage src={BEAM_IMG} alt="Beam cross-section" />
              <FieldLabel>Customize Beam</FieldLabel>
              <div style={{ display: "grid", gap: 10 }}>
                {["H", "W", "t"].map((k) => (
                  <LabeledInput key={k} label={`${k} (mm)`} value={custBeam[k]} onChange={(v) => setCustBeam({ ...custBeam, [k]: v })} />
                ))}
                <LabeledInput label="Enter type of beam" text value={custBeam.type} onChange={(v) => setCustBeam({ ...custBeam, type: v })} />
              </div>
              <CriteriaNote result={beamCriteria} />
            </ItemCard>
            <ItemCard>
              <MaterialImage src={CONNECTOR_IMG} alt="Hook connector detail" />
              <FieldLabel>Customize Connector</FieldLabel>
              <div style={{ display: "grid", gap: 10 }}>
                <LabeledInput label="No. of lip" value={custConnector.lips} onChange={(v) => setCustConnector({ ...custConnector, lips: v })} />
                {["H", "D", "W", "t"].map((k) => (
                  <LabeledInput key={k} label={`${k} (mm)`} value={custConnector[k]} onChange={(v) => setCustConnector({ ...custConnector, [k]: v })} />
                ))}
              </div>
              {custConnectorType && <SpecGrid rows={[["Type of connector", custConnectorType]]} />}
              <CriteriaNote result={connectorCriteria} />
            </ItemCard>
          </div>
          <NumTests value={numTests} onChange={setNumTests} />
          <div style={{ maxWidth: 420, marginBottom: 24 }}>
            <FieldLabel>Add Assembly Identification Code</FieldLabel>
            <input style={{ ...controlBase, maxWidth: "100%" }} placeholder="e.g. ELLI_RFB80_PI0_4L"
                   value={customCode} onChange={(e) => setCustomCode(e.target.value)} />
          </div>
        </>
      )}

      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12 }}>
        <div style={{ fontSize: 12, color: COLORS.inkMuted }}>
          Steel: IS 2062 {gradeName} (from Material Setup)
        </div>
        <PrimaryButton disabled={!canSave} onClick={handleSave}>Save and Proceed for loading</PrimaryButton>
      </div>
    </div>
  );
}

function ListSelect({ list, value, onChange }) {
  return (
    <select style={{ ...controlBase, maxWidth: "100%", cursor: "pointer" }} value={value} onChange={(e) => onChange(e.target.value)}>
      {list.map((d) => (<option key={d.label} value={d.label}>{d.label}</option>))}
    </select>
  );
}

function NumTests({ value, onChange }) {
  return (
    <div style={{ maxWidth: 220, marginBottom: 24 }}>
      <FieldLabel>No. of Tests</FieldLabel>
      <input type="number" min={1} style={{ ...controlBase, maxWidth: "100%" }} value={value}
             onChange={(e) => onChange(Math.max(1, Number(e.target.value) || 1))} />
    </div>
  );
}
