import React, { useEffect, useMemo, useState } from "react";
import { api, saveBlob } from "../api.js";
import { Alert, BackLink, COLORS, Eyebrow, GhostButton, PrimaryButton, Segmented, Spinner, TechFrame, fontMono,
         useNarrow } from "../ui.jsx";
import { TEST_CODES, TEST_NAMES } from "../constants.js";
import BeamForm, { beamInputs } from "./BeamForm.jsx";
import StubForm, { stubDefaults, stubInputs } from "./StubForm.jsx";
import { ResultTabs } from "./ResultView.jsx";
import { ASSEMBLY_LEGEND, assemblyLine } from "../assembly.js";
import { materialForInputs } from "../material.js";

export default function Workbench({ catalog, refreshCatalog, test, setTest, material, beamConfig, draft, setDraft, onBack }) {
  const type = test.test_type;
  const isBeam = type === "beam";
  // tablets in portrait (and small windows): inputs and results one at a time, switched by a toggle
  const narrow = useNarrow();
  const [pane, setPane] = useState("inputs");

  // inputs being edited; kept in the app so they survive going back to the configuration step
  const d = useMemo(() => {
    const firstQuality = catalog.grades.find((x) => x.grade === beamConfig?.grade)?.qualities?.[0]?.q || "";
    const base = isBeam ? { quality: beamConfig?.quality || firstQuality } : stubDefaults(material);
    return { ...base, ...(draft || {}) };
  }, [draft, isBeam, beamConfig, material, catalog]);
  const set = (k, v) => setDraft({ ...d, [k]: v });

  // material constants: the saved ones when a saved test is open, else those from Material Setup
  const mat = useMemo(() => d.material || materialForInputs(material), [d.material, material]);
  const inputs = useMemo(() => ({ ...(isBeam ? beamInputs(d, beamConfig) : stubInputs(d)), material: mat }),
                         [d, isBeam, beamConfig, mat]);
  const inputsKey = JSON.stringify(inputs);

  const [result, setResult] = useState(null);           // {view, summary, key}
  const [tab, setTab] = useState("summary");
  const [busy, setBusy] = useState("");                 // run | save | report
  const [error, setError] = useState(null);             // {message, missing}
  const [saved, setSaved] = useState(null);             // {run, created}
  const [prov, setProv] = useState(null);               // provenance after a report
  const [runs, setRuns] = useState(test.runs || []);

  const stale = result && result.key !== inputsKey;
  const missing = error?.missing || [];

  useEffect(() => { // opening a saved test: show its latest result straight away
    if (draft && !result) run(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function refreshTest() {
    const t = await api.test(test.id);
    setRuns(t.runs);
    setTest(t);
  }

  async function run(quiet) {
    setBusy("run");
    setError(null);
    try {
      const r = await api.calc(type, inputs);
      setResult({ view: r.view, summary: r.summary, key: inputsKey });
      if (!quiet) setPane("results");
    } catch (e) {
      if (!quiet || e.status !== 422) setError({ message: e.message, missing: e.missing });
      if (!quiet) setPane("results");
    } finally {
      setBusy("");
    }
  }

  async function save() {
    setBusy("save");
    setError(null);
    try {
      const r = await api.saveRun(test.id, inputs);
      setResult({ view: r.view, summary: r.run.summary, key: inputsKey });
      setSaved(r);
      await refreshTest();
      if (r.catalog_added?.length) await refreshCatalog();
      return r;
    } catch (e) {
      setError({ message: e.message, missing: e.missing });
      return null;
    } finally {
      setBusy("");
    }
  }

  async function report(kind) {
    const s = await save();
    if (!s) return;
    setBusy("report");
    try {
      const rep = await api.createReport(s.run.id, kind);
      const blob = await api.reportBlob(rep.id);
      saveBlob(blob, rep.filename);
      setProv({ ...rep, summary: s.run.summary });
      await refreshTest();
    } catch (e) {
      setError({ message: e.message });
    } finally {
      setBusy("");
    }
  }

  async function loadRevision(id) {
    setBusy("run");
    setError(null);
    try {
      const r = await api.run(id);
      const { config, client, ...rest } = r.inputs;
      setDraft(rest);
      const c = await api.calc(type, r.inputs);
      const m = rest.material || materialForInputs(material);
      setResult({ view: c.view, summary: c.summary,
                  key: JSON.stringify({ ...(isBeam ? beamInputs(rest, beamConfig) : stubInputs(rest)), material: m }) });
      if (!r.same_version) {
        setError({ message: `Revision ${r.revision} was calculated with software v${r.software_version}. ` +
                           "The result shown here is from the current version; to reproduce the original exactly, open it on the " +
                           `v${r.software_version} server.` });
      }
    } catch (e) {
      setError({ message: e.message });
    } finally {
      setBusy("");
    }
  }

  function downloadCsv(dl) {
    saveBlob(new Blob([dl.text], { type: dl.mime }), dl.filename);
  }

  const lastRev = runs.length ? runs[runs.length - 1] : null;

  return (
    <div style={{ height: "100%", display: "flex", flexDirection: "column" }}>
      {/* ---- top bar ---- */}
      <div style={{ display: "flex", alignItems: "center", gap: 16, padding: "12px 22px", borderBottom: `1px solid ${COLORS.border}`,
                    background: COLORS.panel, flexWrap: "wrap" }}>
        <div>
          <BackLink onClick={onBack}>{isBeam ? "← Back to configuration" : "← Back to client"}</BackLink>
          <Eyebrow>VMTM · Test {TEST_CODES[type]} · {test.project_no}</Eyebrow>
          <div style={{ fontSize: 19, fontWeight: 800, marginTop: 2 }}>
            {TEST_NAMES[type]} <span style={{ fontWeight: 500, color: COLORS.inkMuted }}>— {test.client.name}</span>
          </div>
          {isBeam && beamConfig && (
            <div style={{ marginTop: 6, display: "flex", gap: 14, alignItems: "baseline", flexWrap: "wrap" }}>
              <span title={ASSEMBLY_LEGEND}
                    style={{ fontFamily: fontMono, fontSize: 14, fontWeight: 700, color: COLORS.ink, background: COLORS.accentSoft,
                             border: `1px solid ${COLORS.accent}`, borderRadius: 3, padding: "3px 8px" }}>
                {assemblyLine(beamConfig)}
              </span>
              <span style={{ fontFamily: fontMono, fontSize: 11, color: COLORS.inkMuted }}>
                {ASSEMBLY_LEGEND} · {beamConfig.code} · No. of tests {beamConfig.tests}
              </span>
            </div>
          )}
        </div>
        <div style={{ marginLeft: "auto", display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
          {runs.length > 0 && (
            <select onChange={(e) => e.target.value && loadRevision(Number(e.target.value))} value=""
                    style={{ fontSize: 12, padding: "6px 8px", border: `1px solid ${COLORS.border}`, borderRadius: 2, background: "#fff" }}>
              <option value="">Saved revisions ({runs.length})…</option>
              {[...runs].reverse().map((r) => (
                <option key={r.id} value={r.id}>
                  Rev {r.revision} · {r.created_at} · {r.created_by} · v{r.software_version}
                </option>
              ))}
            </select>
          )}
          <GhostButton onClick={save} disabled={!!busy}>{busy === "save" ? <Spinner /> : "Save revision"}</GhostButton>
          <PrimaryButton onClick={() => run(false)} disabled={!!busy}>
            {busy === "run" ? <Spinner /> : isBeam ? "▶ Run Virtual Test" : type === "column" ? "▶ Run Column Buckling Test" : "▶ Run Stub Column Test"}
          </PrimaryButton>
        </div>
      </div>

      {narrow && (
        <div style={{ padding: "10px 16px", borderBottom: `1px solid ${COLORS.border}`, background: COLORS.panel,
                      display: "flex", justifyContent: "center" }}>
          <Segmented value={pane} onChange={setPane}
                     options={[{ value: "inputs", label: "Inputs" },
                               { value: "results", label: result ? (stale ? "Results (out of date)" : "Results") : "Results" }]} />
        </div>
      )}

      {/* ---- split: inputs | results (one at a time on narrow screens) ---- */}
      <div style={{ flex: 1, display: "grid", gridTemplateColumns: narrow ? "1fr" : "minmax(420px, 44%) 1fr", minHeight: 0 }}>
        <div className="vmtm-scroll" style={{ overflow: "auto", padding: narrow ? "16px 16px 40px" : "18px 18px 40px 22px",
                                              borderRight: narrow ? "none" : `1px solid ${COLORS.border}`,
                                              display: narrow && pane !== "inputs" ? "none" : "block" }}>
          {isBeam ? <BeamForm d={d} set={set} beamConfig={beamConfig} catalog={catalog} missing={missing} mat={mat} />
                  : <StubForm mode={type} d={d} set={set} catalog={catalog} missing={missing} mat={mat} />}
        </div>

        <div className="vmtm-scroll" style={{ overflow: "auto", padding: narrow ? "16px 16px 40px" : "18px 24px 40px",
                                              display: narrow && pane !== "results" ? "none" : "block" }}>
          {error && <Alert style={{ marginBottom: 14 }}>{error.message}</Alert>}
          {stale && (
            <Alert kind="info" style={{ marginBottom: 14 }}>
              Inputs changed since these results were calculated — press Run to update them.
            </Alert>
          )}
          {saved && !stale && (
            <div style={{ fontFamily: fontMono, fontSize: 11, color: COLORS.accent, marginBottom: 10 }}>
              {saved.created ? `Saved as revision ${saved.run.revision}` : `No changes — revision ${saved.run.revision} is current`} ·
              {" "}{test.project_no} · v{saved.run.software_version}
            </div>
          )}
          {!result && !error && (
            <div style={{ color: COLORS.inkMuted, fontSize: 13.5, paddingTop: 40, textAlign: "center", lineHeight: 1.7 }}>
              Enter the inputs{narrow ? "" : " on the left"} and press <b>Run</b>.<br />Results, graphs and the step-by-step working appear here.
              {lastRev && <><br />Last saved: revision {lastRev.revision} ({lastRev.summary?.headline}).</>}
            </div>
          )}
          {result && (
            <div style={{ opacity: stale ? 0.55 : 1, transition: "opacity 0.2s" }}>
              <ReportBar busy={busy} onReport={report} downloads={result.view.downloads} onCsv={downloadCsv} />
              {prov && <Provenance prov={prov} />}
              <ResultTabs view={result.view} tab={tab} setTab={setTab} />
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function ReportBar({ busy, onReport, downloads, onCsv }) {
  return (
    <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center", marginBottom: 14 }}>
      <PrimaryButton small onClick={() => onReport("internal")} disabled={!!busy}>
        {busy === "report" ? <Spinner size={12} /> : "📄 Internal Report (PDF)"}
      </PrimaryButton>
      <PrimaryButton small onClick={() => onReport("external")} disabled={!!busy}>
        {busy === "report" ? <Spinner size={12} /> : "📄 External Report — for Client (PDF)"}
      </PrimaryButton>
      <span style={{ flex: 1 }} />
      {downloads.map((dl) => (
        <GhostButton key={dl.filename} small onClick={() => onCsv(dl)}>📥 {dl.label}</GhostButton>
      ))}
    </div>
  );
}

function Provenance({ prov }) {
  const headline = prov.summary?.headline || "the same result";
  return (
    <TechFrame className="vmtm-enter-fast" style={{ marginBottom: 18 }}>
      <div style={{ border: `1px solid ${COLORS.accent}`, background: COLORS.accentSoft, padding: "14px 18px" }}>
        <Eyebrow>{prov.kind === "external" ? "External Report (for Client)" : "Internal Report"} {prov.report_no} downloaded · {prov.filename}</Eyebrow>
        <ul style={{ margin: "8px 0 0", paddingLeft: 18, fontSize: 12.5, lineHeight: 1.65, color: COLORS.ink }}>
          <li>Every PDF carries a footer like: <span style={{ fontFamily: fontMono, color: COLORS.accent }}>{prov.footer}</span></li>
          <li>The saved project (all inputs) and the exact software version are stored on the VMTM server.</li>
          <li>
            Two years later you can open project <b>{prov.project_no}</b>, run it on <b>v{prov.software_version}</b>, and get
            exactly <b>{headline}</b> again … because old versions are kept.
          </li>
        </ul>
      </div>
    </TechFrame>
  );
}
