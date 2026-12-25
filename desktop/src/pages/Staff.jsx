import React, { useEffect, useState } from "react";
import { api } from "../api.js";
import {
  Alert, BackLink, COLORS, Eyebrow, Field, GhostButton, PrimaryButton, Spinner, TechFrame, fontMono,
} from "../ui.jsx";

const DOMAIN = "@7frames.co.in";

/* Administrator only: add staff, send a code to set the password, disable / enable accounts,
   make administrators and clear lock-outs. Accounts are never deleted (saved tests keep their author). */
export default function Staff({ me, onBack }) {
  const [rows, setRows] = useState(null);
  const [err, setErr] = useState("");
  const [msg, setMsg] = useState(null);          // { ok, text, code? }
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [makeAdmin, setMakeAdmin] = useState(false);
  const [busy, setBusy] = useState("");

  async function load() {
    try { setRows((await api.staff()).users); setErr(""); } catch (e) { setErr(e.message); }
  }
  useEffect(() => { load(); }, []);

  async function act(key, fn, okText) {
    setBusy(key);
    setMsg(null);
    try {
      const r = await fn();
      setMsg({ ok: true, text: r.message || okText, code: r.code });
      await load();
      return r;
    } catch (e) {
      setMsg({ ok: false, text: e.message });
      return null;
    } finally {
      setBusy("");
    }
  }

  async function add(e) {
    e.preventDefault();
    if (!email.trim().toLowerCase().endsWith(DOMAIN)) {
      setMsg({ ok: false, text: `Use a company e-mail address ending in ${DOMAIN}.` });
      return;
    }
    const r = await act("add", () => api.addStaff({ full_name: name, email, is_admin: makeAdmin }));
    if (r) { setName(""); setEmail(""); setMakeAdmin(false); }
  }

  const confirmThen = (text, fn) => () => { if (window.confirm(text)) fn(); };

  return (
    <div className="vmtm-enter" style={{ maxWidth: 980, margin: "0 auto" }}>
      <BackLink onClick={onBack}>← Back</BackLink>
      <Eyebrow>VMTM · Administration</Eyebrow>
      <h1 style={{ fontSize: 26, fontWeight: 800, margin: "8px 0 2px", letterSpacing: "-0.01em" }}>Staff</h1>
      <p style={{ fontSize: 13.5, color: COLORS.inkMuted, margin: "0 0 22px", maxWidth: 720 }}>
        Only the people listed here can log in. A new member receives an e-mail with a code; in VMTM they choose
        <b> Set or reset password</b>, enter the code and choose their password. Disable an account when someone
        leaves — their saved tests and reports keep their name.
      </p>

      <TechFrame style={{ marginBottom: 22 }}>
        <form onSubmit={add} style={{ background: COLORS.panel, border: `1px solid ${COLORS.border}`, padding: "18px 20px" }}>
          <div style={{ fontSize: 14.5, fontWeight: 700, marginBottom: 12 }}>Add a staff member</div>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))", gap: 12, alignItems: "end" }}>
            <Field label="Full name" type="text" value={name} onChange={setName} autoComplete="off" />
            <Field label="Company e-mail" type="email" inputMode="email" autoComplete="off" value={email}
                   onChange={setEmail} missing={email && !email.trim().toLowerCase().endsWith(DOMAIN)} />
            <label style={{ display: "flex", gap: 8, alignItems: "center", fontSize: 13, cursor: "pointer", paddingBottom: 8 }}>
              <input type="checkbox" checked={makeAdmin} onChange={(e) => setMakeAdmin(e.target.checked)} />
              Administrator (can manage staff)
            </label>
          </div>
          <div style={{ display: "flex", justifyContent: "flex-end", marginTop: 14 }}>
            <PrimaryButton type="submit" disabled={!!busy || !name.trim() || !email.trim()}>
              {busy === "add" ? <Spinner /> : "Add and send code"}
            </PrimaryButton>
          </div>
        </form>
      </TechFrame>

      {msg && (
        <Alert kind={msg.ok ? "ok" : "warn"} style={{ marginBottom: 18 }}>
          {msg.text}
          {msg.code && (
            <div style={{ fontFamily: fontMono, fontSize: 26, fontWeight: 800, letterSpacing: "0.2em", marginTop: 8 }}>
              {msg.code}
            </div>
          )}
        </Alert>
      )}
      {err && <Alert style={{ marginBottom: 18 }}>{err}</Alert>}
      {!rows && !err && <div style={{ color: COLORS.inkMuted }}><Spinner /> Loading…</div>}

      {rows && (
        <div style={{ display: "grid", gap: 10 }}>
          {rows.map((u) => {
            const self = u.id === me?.id;
            const status = !u.is_active ? ["Disabled", COLORS.warnText]
              : u.locked ? ["Locked (wrong passwords)", COLORS.warnText]
              : !u.password_set ? ["Waiting to set password", COLORS.inkMuted]
              : ["Active", "#1F7A4D"];
            return (
              <div key={u.id} className="vmtm-staff-row"
                   style={{ background: COLORS.panel, border: `1px solid ${COLORS.border}`, borderRadius: 6,
                            padding: "12px 14px", display: "flex", gap: 12, alignItems: "center", flexWrap: "wrap",
                            opacity: u.is_active ? 1 : 0.7 }}>
                <div style={{ flex: "1 1 240px", minWidth: 0 }}>
                  <div style={{ fontWeight: 700, fontSize: 14 }}>
                    {u.full_name}{self && <span style={{ color: COLORS.inkMuted, fontWeight: 400 }}> (you)</span>}
                    {u.is_admin && (
                      <span style={{ marginLeft: 8, fontFamily: fontMono, fontSize: 10, padding: "2px 6px",
                                     border: `1px solid ${COLORS.accent}`, color: COLORS.accent, borderRadius: 2 }}>
                        ADMIN
                      </span>
                    )}
                  </div>
                  <div style={{ fontFamily: fontMono, fontSize: 11.5, color: COLORS.inkMuted, wordBreak: "break-all" }}>{u.email}</div>
                  <div style={{ fontSize: 12, color: status[1], marginTop: 2 }}>{status[0]}</div>
                </div>
                <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                  {u.is_active && !u.password_set && (
                    <GhostButton small disabled={!!busy} onClick={() => act(`inv${u.id}`, () => api.inviteStaff(u.id))}>
                      Send new code
                    </GhostButton>
                  )}
                  {u.is_active && u.password_set && (
                    <GhostButton small disabled={!!busy}
                                 onClick={confirmThen(`Send ${u.full_name} a code to set a new password?`,
                                                      () => act(`inv${u.id}`, () => api.inviteStaff(u.id)))}>
                      Send password code
                    </GhostButton>
                  )}
                  {u.locked && (
                    <GhostButton small disabled={!!busy}
                                 onClick={() => act(`un${u.id}`, () => api.unlockStaff(u.id), `${u.full_name} can log in again.`)}>
                      Unlock
                    </GhostButton>
                  )}
                  {!self && u.is_active && (
                    <GhostButton small disabled={!!busy}
                                 onClick={confirmThen(u.is_admin ? `Remove administrator rights from ${u.full_name}?`
                                                                 : `Make ${u.full_name} an administrator?`,
                                                      () => act(`ad${u.id}`, () => api.updateStaff(u.id, { is_admin: !u.is_admin }),
                                                                u.is_admin ? `${u.full_name} is no longer an administrator.`
                                                                           : `${u.full_name} is now an administrator.`))}>
                      {u.is_admin ? "Remove admin" : "Make admin"}
                    </GhostButton>
                  )}
                  {!self && (
                    <GhostButton small disabled={!!busy}
                                 onClick={confirmThen(u.is_active ? `Disable ${u.full_name}? They will be logged out and cannot log in.`
                                                                  : `Enable ${u.full_name} again?`,
                                                      () => act(`ac${u.id}`, () => api.updateStaff(u.id, { is_active: !u.is_active }),
                                                                u.is_active ? `${u.full_name} is disabled.` : `${u.full_name} is enabled.`))}
                                 style={{ color: u.is_active ? COLORS.warnText : undefined }}>
                      {u.is_active ? "Disable" : "Enable"}
                    </GhostButton>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
