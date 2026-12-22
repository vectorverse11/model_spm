import React, { useState } from "react";
import { api } from "../api.js";
import {
  Alert, BackLink, COLORS, CriteriaNote, Eyebrow, FieldLabel, ItemCard, LabeledInput, MaterialImage, ModeTabs,
  PrimaryButton, SpecGrid, TechFrame, ToleranceTable, checkCriteria, controlBase, fontMono,
} from "../ui.jsx";
import { BEAM_IMG, CONNECTOR_IMG, UPRIGHT_IMG } from "../assets/images.js";
import { ASSEMBLY_LEGEND, assemblyLine } from "../assembly.js";
import { codeShort, materialName } from "../material.js";

const nospace = (s) => String(s || "").replace(/\s+/g, "");
const assemblyCode = (beamCode, beamType, uprightCode, connectorCode) =>
  [beamCode, nospace(beamType), uprightCode, connectorCode].every((x) => String(x || "").trim())
    ? `${String(beamCode).trim()}_${nospace(beamType)}_${String(uprightCode).trim()}_${String(connectorCode).trim()}`
    : "";
const posNum = (v) => v !== "" && v !== null && v !== undefined && Number.isFinite(Number(v)) && Number(v) > 0;

/* Beam Stiffness Test — Configuration (from the design file). Section lists come from the database;
   sections entered under Customize are added to the lists when the run is saved. */
export default function BeamConfig({ catalog, refreshCatalog, test, material, initial, onBack, onProceed }) {
  const UPRIGHT_DATA = catalog.uprights;
  const BEAM_DATA = catalog.beams;
  const CONNECTOR_DATA = catalog.connectors;
  const TOLERANCE_STIFFENED = catalog.tolerance_stiffened;
  const TOLERANCE_UNSTIFFENED = catalog.tolerance_unstiffened;
  const init = initial || {};
  const clientName = test.client.name;

  const [numTests, setNumTests] = useState(init.tests || 1);
  const [mode, setMode] = useState(init.mode || "select");
  const [removeError, setRemoveError] = useState("");

  const pick = (list, label) => (list.find((d) => d.label === label) ? label : list[0]?.label || "");
  const [uprightSel, setUprightSel] = useState(pick(UPRIGHT_DATA, init.mode === "select" ? init.upright?.label : ""));
  const [beamSel, setBeamSel] = useState(pick(BEAM_DATA, init.mode === "select" ? init.beam?.label : ""));
  const [connectorSel, setConnectorSel] = useState(pick(CONNECTOR_DATA, init.mode === "select" ? init.connector?.label : ""));

  const selUpright = UPRIGHT_DATA.find((d) => d.label === uprightSel);
  const selBeam = BEAM_DATA.find((d) => d.label === beamSel);
  const selConnector = CONNECTOR_DATA.find((d) => d.label === connectorSel);

  const autoCode = selUpright && selBeam && selConnector
    ? assemblyCode(selBeam.code, selBeam.type, selUpright.code, selConnector.code) : "";

  const str = (v) => (v === undefined || v === null ? "" : String(v));
  const ci = init.mode === "customize" ? init : {};
  const [custUpright, setCustUpright] = useState({ D: str(ci.upright?.D), W: str(ci.upright?.W), b: str(ci.upright?.b),
                                                   t: str(ci.upright?.t), code: str(ci.upright?.code) });
  const [custBeam, setCustBeam] = useState({ H: str(ci.beam?.H), W: str(ci.beam?.W), t: str(ci.beam?.t),
                                             type: str(ci.beam?.type), code: str(ci.beam?.code) });
  const [custConnector, setCustConnector] = useState({ lips: str(ci.connector?.lips), H: str(ci.connector?.H), D: str(ci.connector?.D),
                                                       W: str(ci.connector?.W), t: str(ci.connector?.t) });
  const [addToCatalog, setAddToCatalog] = useState(ci.add_to_catalog !== undefined ? !!ci.add_to_catalog : true);

  const custUprightType = custUpright.W && custUpright.t ? `${custUpright.W} x ${custUpright.t}` : "";
  const lipsOk = posNum(custConnector.lips) && Number.isInteger(Number(custConnector.lips));
  const custConnectorCode = lipsOk ? `${Number(custConnector.lips)}L` : "";
  const customCode = assemblyCode(custBeam.code, custBeam.type, custUpright.code, custConnectorCode);

  const uprightCriteria = checkCriteria(parseFloat(custUpright.t), parseFloat(custUpright.b), TOLERANCE_UNSTIFFENED);
  const beamCriteria = checkCriteria(parseFloat(custBeam.t), parseFloat(custBeam.W), TOLERANCE_STIFFENED);
  const connectorCriteria = checkCriteria(parseFloat(custConnector.t), parseFloat(custConnector.W), TOLERANCE_UNSTIFFENED);

  const custComplete = ["D", "W", "b", "t"].every((k) => posNum(custUpright[k])) && custUpright.code.trim() &&
    ["H", "W", "t"].every((k) => posNum(custBeam[k])) && custBeam.type.trim() && custBeam.code.trim() &&
    ["H", "D", "W", "t"].every((k) => posNum(custConnector[k])) && lipsOk;
  const canSave = numTests >= 1 && (mode === "select" ? !!autoCode : !!(custComplete && customCode));
  const gradeName = material.grade === "custom" ? (material.custom?.grade || "Custom grade") : material.grade;

  const num = (o) => Object.fromEntries(Object.entries(o).map(([k, v]) =>
    [k, k === "type" || k === "code" ? String(v).trim() : (v === "" ? null : Number(v))]));
  const customCfg = {
    upright: { label: `Custom upright${custUprightType ? " " + custUprightType : ""}`, type: custUprightType, ...num(custUpright) },
    beam: { label: custBeam.type.trim() || "Custom beam", ...num(custBeam) },
    connector: { label: custConnectorCode ? `Custom ${custConnectorCode} connector` : "Custom connector",
                 type: custConnectorCode ? `${Number(custConnector.lips)} lip Connectors` : "",
                 code: custConnectorCode, ...num(custConnector) },
  };
  const shownCfg = mode === "select" ? { upright: selUpright, beam: selBeam, connector: selConnector } : customCfg;

  function handleSave() {
    const cfg = mode === "select"
      ? { mode, upright: selUpright, beam: selBeam, connector: selConnector, code: autoCode }
      : { mode, code: customCode, add_to_catalog: addToCatalog, ...customCfg };
    onProceed({ ...cfg, tests: numTests, grade: gradeName, quality: init.quality || "",
                code_name: material.code === "custom" ? "Custom grade" : codeShort(material.code) });
  }

  async function remove(kind, item, list, setSel) {
    if (!item) return;
    if (!window.confirm(`Remove "${item.label}" from the list?\n\nSaved tests keep their own copy of the dimensions, ` +
                        "so their results do not change.")) return;
    setRemoveError("");
    try {
      await api.removeSection(kind, item.id);
      const next = list.find((d) => d.id !== item.id);
      setSel(next?.label || "");
      await refreshCatalog();
    } catch (e) {
      setRemoveError(e.message);
    }
  }

  const cardsGrid = { display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(260px, 1fr))", gap: 16, marginBottom: 24 };
  const code = mode === "select" ? autoCode : customCode;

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
      {removeError && <Alert style={{ marginBottom: 14 }}>{removeError}</Alert>}

      {mode === "select" ? (
        <div style={cardsGrid}>
          <ItemCard>
            <MaterialImage src={UPRIGHT_IMG} alt="Upright cross-section" />
            <FieldLabel>Dimensions of Upright</FieldLabel>
            <ListSelect list={UPRIGHT_DATA} value={uprightSel} onChange={setUprightSel}
                        onRemove={() => remove("uprights", selUpright, UPRIGHT_DATA, setUprightSel)} />
            {selUpright && <SpecGrid rows={[["Type", selUpright.type], ["D (mm)", selUpright.D], ["W (mm)", selUpright.W],
                                            ["b (mm)", selUpright.b], ["t (mm)", selUpright.t], ["Code", selUpright.code]]} />}
          </ItemCard>
          <ItemCard>
            <MaterialImage src={BEAM_IMG} alt="Beam cross-section" />
            <FieldLabel>Dimensions of Beam</FieldLabel>
            <ListSelect list={BEAM_DATA} value={beamSel} onChange={setBeamSel}
                        onRemove={() => remove("beams", selBeam, BEAM_DATA, setBeamSel)} />
            {selBeam && <SpecGrid rows={[["Type", selBeam.type], ["H (mm)", selBeam.H], ["W (mm)", selBeam.W],
                                         ["t (mm)", selBeam.t], ["Code", selBeam.code]]} />}
          </ItemCard>
          <ItemCard>
            <MaterialImage src={CONNECTOR_IMG} alt="Hook connector detail" />
            <FieldLabel>Dimensions of Hook Connector</FieldLabel>
            <ListSelect list={CONNECTOR_DATA} value={connectorSel} onChange={setConnectorSel}
                        onRemove={() => remove("connectors", selConnector, CONNECTOR_DATA, setConnectorSel)} />
            {selConnector && <SpecGrid rows={[["No. of lip", selConnector.lips], ["H (mm)", selConnector.H], ["D (mm)", selConnector.D],
                                              ["W (mm)", selConnector.W], ["t (mm)", selConnector.t], ["Code", selConnector.code]]} />}
          </ItemCard>
        </div>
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
                <LabeledInput label="Upright code (e.g. PI14)" text value={custUpright.code}
                              onChange={(v) => setCustUpright({ ...custUpright, code: v })} />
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
                <LabeledInput label="Enter type of beam (e.g. RFB 80)" text value={custBeam.type} onChange={(v) => setCustBeam({ ...custBeam, type: v })} />
                <LabeledInput label="Beam code (e.g. ELLI)" text value={custBeam.code} onChange={(v) => setCustBeam({ ...custBeam, code: v })} />
              </div>
              <CriteriaNote result={beamCriteria} />
            </ItemCard>
            <ItemCard>
              <MaterialImage src={CONNECTOR_IMG} alt="Hook connector detail" />
              <FieldLabel>Customize Hook Connector</FieldLabel>
              <div style={{ display: "grid", gap: 10 }}>
                <LabeledInput label="No. of lip" value={custConnector.lips} onChange={(v) => setCustConnector({ ...custConnector, lips: v })} />
                {["H", "D", "W", "t"].map((k) => (
                  <LabeledInput key={k} label={`${k} (mm)`} value={custConnector[k]} onChange={(v) => setCustConnector({ ...custConnector, [k]: v })} />
                ))}
              </div>
              {custConnectorCode && <SpecGrid rows={[["Connector code", custConnectorCode]]} />}
              <CriteriaNote result={connectorCriteria} />
            </ItemCard>
          </div>
          <label style={{ display: "flex", alignItems: "flex-start", gap: 8, fontSize: 13, marginBottom: 22, cursor: "pointer", maxWidth: 720 }}>
            <input type="checkbox" checked={addToCatalog} onChange={(e) => setAddToCatalog(e.target.checked)} style={{ marginTop: 3 }} />
            <span>
              <b>Add these sections to the catalogue</b> when the test is saved, so they can be picked from the list next time.
              <span style={{ color: COLORS.inkMuted }}> A section that is already in the list (same dimensions and code) is not added twice.</span>
            </span>
          </label>
        </>
      )}

      <NumTests value={numTests} onChange={setNumTests} />

      <TechFrame style={{ marginBottom: 24 }}>
        <div style={{ border: `1px solid ${COLORS.accent}`, background: COLORS.accentSoft, padding: "16px 20px",
                      display: "grid", gap: 14 }}>
          <div>
            <Eyebrow>Assembly Dimensions</Eyebrow>
            <div className="vmtm-fade" style={{ fontFamily: fontMono, fontSize: 18, fontWeight: 700, color: COLORS.ink,
                                                marginTop: 4, wordBreak: "break-word" }}>
              {assemblyLine(shownCfg)}
            </div>
            <div style={{ fontFamily: fontMono, fontSize: 10.5, color: COLORS.inkMuted, marginTop: 2 }}>{ASSEMBLY_LEGEND}</div>
          </div>
          <div>
            <Eyebrow>Assembly Identification Code</Eyebrow>
            <div className="vmtm-fade" style={{ fontFamily: fontMono, fontSize: 22, fontWeight: 700, color: COLORS.accent,
                                                marginTop: 4, letterSpacing: "0.02em", wordBreak: "break-word" }}>
              {code || "—"}
            </div>
            <div style={{ fontFamily: fontMono, fontSize: 10.5, color: COLORS.inkMuted, marginTop: 2 }}>
              Beam code _ Beam type _ Upright code _ Connector code
              {mode === "customize" && !code && " — fill in all dimensions and codes above"}
            </div>
          </div>
        </div>
      </TechFrame>

      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12 }}>
        <div style={{ fontSize: 12, color: COLORS.inkMuted }}>
          {materialName(material) || "Steel"}: {material.code !== "custom" ? `${codeShort(material.code)} ` : ""}{gradeName} (from Material Setup)
        </div>
        <PrimaryButton disabled={!canSave} onClick={handleSave}>Save and Proceed for loading</PrimaryButton>
      </div>
    </div>
  );
}

function ListSelect({ list, value, onChange, onRemove }) {
  return (
    <div style={{ display: "flex", gap: 6 }}>
      <select style={{ ...controlBase, maxWidth: "100%", flex: 1, minWidth: 0, cursor: "pointer" }} value={value}
              onChange={(e) => onChange(e.target.value)}>
        {list.map((d) => (<option key={d.id ?? d.label} value={d.label}>{d.label}</option>))}
      </select>
      <button type="button" onClick={onRemove} title="Remove the selected item from the list" className="vmtm-btn-ghost"
              disabled={list.length <= 1}
              style={{ fontSize: 11.5, padding: "0 10px", border: `1px solid ${COLORS.border}`, borderRadius: 2,
                       background: COLORS.panel, color: COLORS.warnText, cursor: "pointer", whiteSpace: "nowrap" }}>
        Remove
      </button>
    </div>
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
