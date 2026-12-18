import React, { useEffect, useState } from "react";
import { api } from "../api.js";
import {
  Alert, BackLink, COLORS, Eyebrow, Field, GhostButton, PrimaryButton, Spinner, TechFrame, controlBase,
  fontMono, tdStyle, thStyle,
} from "../ui.jsx";
import { TEST_NAMES } from "../constants.js";

export default function ClientStep({ testType, onBack, onOpen }) {
  const [choice, setChoice] = useState(null);           // new | existing
  return (
    <div className="vmtm-enter" style={{ maxWidth: 900, margin: "0 auto" }}>
      <BackLink onClick={onBack}>← Back to test selection</BackLink>
      <Eyebrow>VMTM · {TEST_NAMES[testType]}</Eyebrow>
      <h1 style={{ fontSize: 26, fontWeight: 800, margin: "8px 0 2px", letterSpacing: "-0.01em" }}>Client</h1>
      <p style={{ fontSize: 13.5, color: COLORS.inkMuted, margin: "0 0 24px" }}>
        Start with a new client, or open an existing client to edit a saved test or create a new one.
      </p>
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 18, marginBottom: 24 }}>
        <ChoiceCard n="1" title="New client" text="Add the client and create the first test (a new project number)."
                    active={choice === "new"} onClick={() => setChoice("new")} />
        <ChoiceCard n="2" title="Existing client" text="Pick a client, then edit one of their tests or create a new test."
                    active={choice === "existing"} onClick={() => setChoice("existing")} />
      </div>
      {choice === "new" && <NewClient testType={testType} onOpen={onOpen} />}
      {choice === "existing" && <ExistingClient testType={testType} onOpen={onOpen} />}
    </div>
  );
}

function ChoiceCard({ n, title, text, active, onClick }) {
  return (
    <TechFrame>
      <div className="vmtm-test-card available" onClick={onClick}
           style={{ background: active ? COLORS.accentSoft : COLORS.panel,
                    border: `1px solid ${active ? COLORS.accent : COLORS.border}`, padding: "18px 20px",
                    cursor: "pointer", minHeight: 110 }}>
        <div style={{ fontFamily: fontMono, fontSize: 12, color: COLORS.inkMuted }}>OPTION {n}</div>
        <div style={{ fontSize: 16, fontWeight: 700, margin: "6px 0 4px", color: active ? COLORS.accent : COLORS.ink }}>
          {title}
        </div>
        <div style={{ fontSize: 12.5, color: COLORS.inkMuted, lineHeight: 1.5 }}>{text}</div>
      </div>
    </TechFrame>
  );
}

function NewClient({ testType, onOpen }) {
  const [name, setName] = useState("");
  const [title, setTitle] = useState("");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);

  async function create() {
    setBusy(true);
    setErr("");
    try {
      const c = await api.createClient(name);
      const t = await api.createTest(c.id, testType, title);
      onOpen(t, null);
    } catch (e) {
      setErr(e.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <TechFrame className="vmtm-enter-fast">
      <div style={{ background: COLORS.panel, border: `1px solid ${COLORS.border}`, padding: "18px 20px",
                    display: "grid", gap: 14, maxWidth: "100%" }}>
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 14 }}>
          <Field label="Client name" type="text" value={name} onChange={setName} />
          <Field label="Test description (optional)" type="text" value={title} onChange={setTitle}
                 hint="e.g. specimen or site reference" />
        </div>
        {err && <Alert>{err}</Alert>}
        <div style={{ display: "flex", justifyContent: "flex-end" }}>
          <PrimaryButton disabled={busy || !name.trim()} onClick={create}>
            {busy ? <Spinner /> : `Create client and start ${TEST_NAMES[testType]} →`}
          </PrimaryButton>
        </div>
      </div>
    </TechFrame>
  );
}

function ExistingClient({ testType, onOpen }) {
  const [q, setQ] = useState("");
  const [clients, setClients] = useState(null);
  const [sel, setSel] = useState(null);
  const [mode, setMode] = useState(null);                 // edit | new
  const [tests, setTests] = useState(null);
  const [title, setTitle] = useState("");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const h = setTimeout(() => {
      api.clients(q, testType).then(setClients).catch((e) => setErr(e.message));
    }, 200);
    return () => clearTimeout(h);
  }, [q, testType]);

  useEffect(() => {
    setTests(null);
    if (sel && mode === "edit") api.clientTests(sel.id, testType).then((r) => setTests(r.tests)).catch((e) => setErr(e.message));
  }, [sel, mode, testType]);

  async function openExisting(t) {
    setBusy(true);
    setErr("");
    try {
      const detail = await api.test(t.id);
      const last = detail.runs[detail.runs.length - 1];
      const run = last ? await api.run(last.id) : null;
      onOpen(detail, run ? run.inputs : null);
    } catch (e) {
      setErr(e.message);
    } finally {
      setBusy(false);
    }
  }

  async function createNew() {
    setBusy(true);
    setErr("");
    try {
      onOpen(await api.createTest(sel.id, testType, title), null);
    } catch (e) {
      setErr(e.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="vmtm-enter-fast" style={{ display: "grid", gridTemplateColumns: "300px 1fr", gap: 18 }}>
      <TechFrame>
        <div style={{ background: COLORS.panel, border: `1px solid ${COLORS.border}`, padding: 14 }}>
          <input style={{ ...controlBase, maxWidth: "100%", marginBottom: 10 }} placeholder="Search clients"
                 value={q} onChange={(e) => setQ(e.target.value)} />
          <div className="vmtm-scroll" style={{ maxHeight: 360, overflow: "auto" }}>
            {clients === null && <div style={{ fontSize: 12, color: COLORS.inkMuted }}>Loading…</div>}
            {clients?.length === 0 && <div style={{ fontSize: 12, color: COLORS.inkMuted }}>No clients found.</div>}
            {clients?.map((c) => (
              <div key={c.id} className="vmtm-row" onClick={() => { setSel(c); setMode(null); }}
                   style={{ padding: "8px 10px", borderRadius: 3, display: "flex", justifyContent: "space-between",
                            background: sel?.id === c.id ? COLORS.accentSoft : undefined,
                            border: `1px solid ${sel?.id === c.id ? COLORS.accent : "transparent"}` }}>
                <span style={{ fontSize: 13, fontWeight: 600 }}>{c.name}</span>
                <span style={{ fontFamily: fontMono, fontSize: 11, color: COLORS.inkMuted }}>
                  {c.tests} test{c.tests === 1 ? "" : "s"}
                </span>
              </div>
            ))}
          </div>
        </div>
      </TechFrame>

      <div>
        {!sel && <div style={{ fontSize: 13, color: COLORS.inkMuted, paddingTop: 10 }}>Select a client on the left.</div>}
        {sel && (
          <TechFrame>
            <div style={{ background: COLORS.panel, border: `1px solid ${COLORS.border}`, padding: "16px 18px" }}>
              <Eyebrow>Client</Eyebrow>
              <div style={{ fontSize: 17, fontWeight: 800, margin: "4px 0 14px" }}>{sel.name}</div>
              <div style={{ display: "flex", gap: 10, marginBottom: 16 }}>
                <ModeButton active={mode === "edit"} onClick={() => setMode("edit")}>Edit existing tests</ModeButton>
                <ModeButton active={mode === "new"} onClick={() => setMode("new")}>Create a new test</ModeButton>
              </div>
              {mode === "edit" && (
                tests === null ? <Spinner /> : tests.length === 0 ? (
                  <div style={{ fontSize: 12.5, color: COLORS.inkMuted }}>
                    No {TEST_NAMES[testType]} saved for this client yet — choose “Create a new test”.
                  </div>
                ) : (
                  <div className="vmtm-scroll" style={{ overflow: "auto", maxHeight: 340 }}>
                    <table style={{ borderCollapse: "collapse", width: "100%", fontSize: 12 }}>
                      <thead>
                        <tr>
                          {["Project", "Description", "Revisions", "Latest result", "Updated", ""].map((h) => (
                            <th key={h} style={{ ...thStyle, position: "sticky", top: 0 }}>{h}</th>
                          ))}
                        </tr>
                      </thead>
                      <tbody>
                        {tests.map((t) => (
                          <tr key={t.id} className="vmtm-row" onClick={() => !busy && openExisting(t)}>
                            <td style={{ ...tdStyle, fontFamily: fontMono, color: COLORS.accent, fontWeight: 700 }}>{t.project_no}</td>
                            <td style={{ ...tdStyle, whiteSpace: "normal" }}>{t.title || "—"}</td>
                            <td style={tdStyle}>{t.revisions}</td>
                            <td style={{ ...tdStyle, whiteSpace: "normal" }}>{t.latest?.summary?.headline || "not saved yet"}</td>
                            <td style={tdStyle}>{t.updated_at}</td>
                            <td style={tdStyle}><GhostButton small>Open</GhostButton></td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )
              )}
              {mode === "new" && (
                <div style={{ display: "grid", gap: 12, maxWidth: 420 }}>
                  <Field label="Test description (optional)" type="text" value={title} onChange={setTitle} />
                  <div>
                    <PrimaryButton disabled={busy} onClick={createNew}>
                      {busy ? <Spinner /> : `Create new ${TEST_NAMES[testType]} →`}
                    </PrimaryButton>
                  </div>
                </div>
              )}
              {err && <Alert style={{ marginTop: 12 }}>{err}</Alert>}
            </div>
          </TechFrame>
        )}
      </div>
    </div>
  );
}

function ModeButton({ active, children, onClick }) {
  return active ? <PrimaryButton small onClick={onClick}>{children}</PrimaryButton>
                : <GhostButton small onClick={onClick}>{children}</GhostButton>;
}
