import React, { useEffect, useState } from "react";
import { IS_WEB, api, hasToken, setToken, setUnauthorizedHandler } from "./api.js";
import { COLORS, GLOBAL_CSS, fontMono, fontSans, pageBg } from "./ui.jsx";
import Splash from "./pages/Splash.jsx";
import Auth from "./pages/Auth.jsx";
import Settings from "./pages/Settings.jsx";
import Material from "./pages/Material.jsx";
import SelectTest from "./pages/SelectTest.jsx";
import ClientStep from "./pages/ClientStep.jsx";
import BeamConfig from "./pages/BeamConfig.jsx";
import Workbench from "./pages/Workbench.jsx";
import Staff from "./pages/Staff.jsx";
import markUrl from "./assets/mark.png";
import { initialMaterial } from "./material.js";


export default function App() {
  const [phase, setPhase] = useState("splash");          // splash | auth | app
  const [user, setUser] = useState(null);
  const [catalog, setCatalog] = useState(null);
  const [catalogError, setCatalogError] = useState("");
  const [showSettings, setShowSettings] = useState(false);
  const [showStaff, setShowStaff] = useState(false);       // administrator's Staff page

  // flow state
  const [step, setStep] = useState("material");          // material | select-test | client | beam-config | workbench
  const [material, setMaterial] = useState(initialMaterial);
  const [testType, setTestType] = useState(null);
  const [test, setTest] = useState(null);                 // test record (project) from the server
  const [draft, setDraft] = useState(null);               // inputs being edited (kept across steps)
  const [beamConfig, setBeamConfig] = useState(null);

  useEffect(() => {
    setUnauthorizedHandler(() => { setUser(null); setPhase("auth"); });
    const t0 = Date.now();
    const done = (next) => setTimeout(() => setPhase(next), Math.max(0, 1500 - (Date.now() - t0)));
    if (hasToken()) {
      api.me().then((u) => { setUser(u); done("app"); }).catch(() => { setToken(null); done("auth"); });
    } else done("auth");
  }, []);

  useEffect(() => {
    if (phase !== "app" || catalog) return;
    api.catalog().then((c) => {
      setCatalog(c);
      setMaterial((m) => ({ ...m, grade: m.grade || c.grades[0]?.grade || "" }));
    }).catch((e) => setCatalogError(e.message));
  }, [phase, catalog]);

  async function refreshCatalog() {
    try { setCatalog(await api.catalog()); } catch (e) { setCatalogError(e.message); }
  }

  function logout() {
    setToken(null);
    setUser(null);
    setShowStaff(false);
    setStep("material");
    setTest(null);
    setPhase("auth");
  }

  function openTest(t, inputs) {
    setTest(t);
    const { config, client, ...rest } = inputs || {};
    setDraft(inputs ? rest : null);
    if (t.test_type === "beam") {
      setBeamConfig(inputs?.config || null);
      setStep("beam-config");
    } else setStep("workbench");
  }

  if (phase === "splash") return (<><style>{GLOBAL_CSS}</style><Splash /></>);

  return (
    <div style={{ ...pageBg, height: "100%", display: "flex", flexDirection: "column" }}>
      <style>{GLOBAL_CSS}</style>
      {phase === "auth" ? (
        <Auth onLoggedIn={(u) => { setUser(u); setPhase("app"); setStep("material"); }}
              onSettings={() => setShowSettings(true)} />
      ) : (
        <>
          <header style={{ display: "flex", alignItems: "center", gap: 12, padding: "10px 22px", flexWrap: "wrap",
                           background: COLORS.panel, borderBottom: `1px solid ${COLORS.border}`, flex: "0 0 auto" }}>
            <img src={markUrl} alt="" style={{ width: 28, height: 28 }} />
            <div style={{ fontWeight: 800, letterSpacing: "0.02em" }}>VMTM</div>
            {!showStaff && <Crumbs step={step} testType={testType} test={test} onGo={setStep} />}
            <div style={{ marginLeft: "auto", display: "flex", alignItems: "center", gap: 10, fontSize: 12.5, flexWrap: "wrap" }}>
              <span style={{ color: COLORS.inkMuted }}>{user?.full_name}</span>
              {user?.is_admin && (
                <HeaderLink active={showStaff} onClick={() => setShowStaff((v) => !v)}>Staff</HeaderLink>
              )}
              {!IS_WEB && <HeaderLink onClick={() => setShowSettings(true)}>Settings</HeaderLink>}
              <HeaderLink onClick={logout}>Log out</HeaderLink>
            </div>
          </header>
          <main className="vmtm-scroll" style={{ flex: "1 1 auto", overflow: step === "workbench" && !showStaff ? "hidden" : "auto",
                                                 padding: step === "workbench" && !showStaff ? 0 : "36px 24px" }}>
            {showStaff ? <Staff me={user} onBack={() => setShowStaff(false)} /> : <>
            {catalogError && <div style={{ color: COLORS.warnText, padding: 20 }}>{catalogError}</div>}
            {!catalog && !catalogError && <div style={{ padding: 30, color: COLORS.inkMuted }}>Loading…</div>}
            {catalog && step === "material" && (
              <Material catalog={catalog} material={material} setMaterial={setMaterial}
                        onNext={() => setStep("select-test")} />
            )}
            {catalog && step === "select-test" && (
              <SelectTest onBack={() => setStep("material")}
                          onSelect={(t) => { setTestType(t); setTest(null); setStep("client"); }} />
            )}
            {catalog && step === "client" && (
              <ClientStep testType={testType} onBack={() => setStep("select-test")} onOpen={openTest} />
            )}
            {catalog && step === "beam-config" && test && (
              <BeamConfig catalog={catalog} refreshCatalog={refreshCatalog} test={test} material={material} initial={beamConfig}
                          onBack={() => setStep("client")}
                          onProceed={(cfg) => { setBeamConfig(cfg); setStep("workbench"); }} />
            )}
            {catalog && step === "workbench" && test && (
              <Workbench key={test.id} catalog={catalog} refreshCatalog={refreshCatalog} test={test}
                         setTest={setTest} material={material} beamConfig={beamConfig}
                         draft={draft} setDraft={setDraft}
                         onBack={() => setStep(test.test_type === "beam" ? "beam-config" : "client")} />
            )}
            </>}
          </main>
        </>
      )}
      {showSettings && <Settings onClose={() => setShowSettings(false)} />}
    </div>
  );
}

function HeaderLink({ children, onClick, active }) {
  return (
    <button onClick={onClick} className="vmtm-btn-ghost"
            style={{ fontFamily: fontSans, fontSize: 12, background: active ? COLORS.accentSoft : "none",
                     border: `1px solid ${active ? COLORS.accent : COLORS.border}`,
                     borderRadius: 2, padding: "4px 10px", cursor: "pointer", color: COLORS.ink }}>
      {children}
    </button>
  );
}

function Crumbs({ step, testType, test, onGo }) {
  const items = [["material", "Material"], ["select-test", "Test"]];
  if (testType) items.push(["client", "Client"]);
  if (test?.test_type === "beam") items.push(["beam-config", "Configuration"]);
  if (test) items.push(["workbench", test.test_type === "beam" ? "Loading" : "Run"]);
  return (
    <nav style={{ display: "flex", gap: 6, marginLeft: 18, fontFamily: fontMono, fontSize: 11, flexWrap: "wrap" }}>
      {items.map(([id, label], i) => (
        <span key={id} style={{ display: "flex", gap: 6, alignItems: "center" }}>
          {i > 0 && <span style={{ color: COLORS.border }}>/</span>}
          <button onClick={() => onGo(id)} disabled={id === step}
                  style={{ background: "none", border: "none", padding: 0, fontFamily: fontMono, fontSize: 11,
                           cursor: id === step ? "default" : "pointer",
                           color: id === step ? COLORS.accent : COLORS.inkMuted, fontWeight: id === step ? 700 : 400 }}>
            {label}
          </button>
        </span>
      ))}
    </nav>
  );
}
