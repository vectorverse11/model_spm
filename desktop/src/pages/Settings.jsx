import React, { useState } from "react";
import { api, getServer, setServer } from "../api.js";
import { Alert, COLORS, Field, GhostButton, PrimaryButton, Spinner, TechFrame, fontMono } from "../ui.jsx";

export default function Settings({ onClose }) {
  const [url, setUrl] = useState(getServer());
  const [state, setState] = useState(null);
  const [busy, setBusy] = useState(false);

  async function test() {
    setBusy(true);
    setState(null);
    const old = getServer();
    setServer(url);
    try {
      const h = await api.health();
      setState({ ok: true, text: `Connected — server software v${h.version}.` });
    } catch (e) {
      setServer(old);
      setState({ ok: false, text: e.message });
    } finally {
      setBusy(false);
    }
  }

  return (
    <div role="dialog" aria-modal="true"
         style={{ position: "fixed", inset: 0, background: "rgba(28,32,29,0.35)", display: "flex",
                  alignItems: "center", justifyContent: "center", zIndex: 50 }}>
      <TechFrame className="vmtm-enter-fast" style={{ width: 480 }}>
        <div style={{ background: COLORS.panel, border: `1px solid ${COLORS.border}`, padding: "20px 22px" }}>
          <div style={{ fontSize: 16, fontWeight: 800, marginBottom: 4 }}>Settings</div>
          <div style={{ fontSize: 12.5, color: COLORS.inkMuted, marginBottom: 16 }}>
            Address of the VMTM server on the office NAS (ask your administrator), for example
            <span style={{ fontFamily: fontMono }}> https://vmtm.office.lan</span>.
          </div>
          <Field label="Server address" type="text" value={url} onChange={setUrl} />
          {state && <Alert kind={state.ok ? "ok" : "warn"} style={{ marginTop: 12 }}>{state.text}</Alert>}
          <div style={{ display: "flex", gap: 10, justifyContent: "flex-end", marginTop: 18 }}>
            <GhostButton onClick={onClose}>Close</GhostButton>
            <PrimaryButton onClick={test} disabled={busy || !url.trim()}>
              {busy ? <Spinner /> : "Save and test connection"}
            </PrimaryButton>
          </div>
          <div style={{ fontFamily: fontMono, fontSize: 10.5, color: COLORS.inkMuted, marginTop: 14 }}>
            App v{window.vmtm?.version?.() || "web"}
          </div>
        </div>
      </TechFrame>
    </div>
  );
}
