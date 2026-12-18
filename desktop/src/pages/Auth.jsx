import React, { useState } from "react";
import { api, setToken } from "../api.js";
import { Alert, COLORS, Eyebrow, Field, GhostButton, PrimaryButton, Spinner, TechFrame, fontMono } from "../ui.jsx";
import logoUrl from "../assets/logo.png";

const DOMAIN = "@7frames.co.in";

export default function Auth({ onLoggedIn, onSettings }) {
  const [mode, setMode] = useState("login");             // login | signup | forgot | reset
  const [email, setEmail] = useState("");
  const [name, setName] = useState("");
  const [pw, setPw] = useState("");
  const [pw2, setPw2] = useState("");
  const [otp, setOtp] = useState("");
  const [msg, setMsg] = useState(null);
  const [busy, setBusy] = useState(false);

  const emailOk = email.trim().toLowerCase().endsWith(DOMAIN);

  function go(m) { setMode(m); setMsg(null); setPw(""); setPw2(""); setOtp(""); }

  async function submit(e) {
    e.preventDefault();
    setMsg(null);
    if (mode !== "login" && !emailOk) { setMsg({ ok: false, text: `Use your company e-mail address ending in ${DOMAIN}.` }); return; }
    if ((mode === "signup" || mode === "reset") && pw !== pw2) { setMsg({ ok: false, text: "The two passwords do not match." }); return; }
    setBusy(true);
    try {
      if (mode === "login" || mode === "signup") {
        const r = mode === "login"
          ? await api.login({ email, password: pw })
          : await api.signup({ full_name: name, email, password: pw });
        setToken(r.token);
        onLoggedIn(r.user);
      } else if (mode === "forgot") {
        const r = await api.forgot(email);
        setMode("reset");
        setMsg({ ok: true, text: r.message });
      } else {
        const r = await api.reset({ email, otp, new_password: pw });
        go("login");
        setMsg({ ok: true, text: r.message });
      }
    } catch (err) {
      setMsg({ ok: false, text: err.message });
    } finally {
      setBusy(false);
    }
  }

  const titles = { login: "Log in", signup: "Create account", forgot: "Forgot password", reset: "Reset password" };
  const buttons = { login: "Log in", signup: "Sign up", forgot: "Send code", reset: "Change password" };

  return (
    <div className="vmtm-scroll" style={{ flex: 1, overflow: "auto", display: "flex", alignItems: "center",
                                          justifyContent: "center", padding: 24 }}>
      <div className="vmtm-enter" style={{ width: 420 }}>
        <div style={{ textAlign: "center", marginBottom: 22 }}>
          <img src={logoUrl} alt="7 FRAMES Structural Consultants" style={{ width: 260, height: "auto" }} />
        </div>
        <TechFrame>
          <form onSubmit={submit} style={{ background: COLORS.panel, border: `1px solid ${COLORS.border}`,
                                           padding: "22px 24px", display: "grid", gap: 14 }}>
            <div>
              <Eyebrow>VMTM · Virtual Material Testing Machine</Eyebrow>
              <div style={{ fontSize: 20, fontWeight: 800, marginTop: 4 }}>{titles[mode]}</div>
            </div>

            {(mode === "login" || mode === "signup") && (
              <div style={{ display: "flex", border: `1px solid ${COLORS.border}`, borderRadius: 4, overflow: "hidden" }}>
                {[["login", "Log in"], ["signup", "Sign up"]].map(([id, label]) => (
                  <button key={id} type="button" onClick={() => go(id)}
                          style={{ flex: 1, padding: "8px 0", border: "none", cursor: "pointer", fontWeight: 600,
                                   fontSize: 13, background: mode === id ? COLORS.accent : "#fff",
                                   color: mode === id ? "#fff" : COLORS.ink }}>
                    {label}
                  </button>
                ))}
              </div>
            )}

            {mode === "signup" && <Field label="Full name" type="text" value={name} onChange={setName} />}
            <Field label="Company e-mail" type="text" value={email} onChange={setEmail}
                   hint={mode !== "login" ? `Only ${DOMAIN} addresses` : null}
                   missing={mode !== "login" && email && !emailOk} />
            {mode === "reset" && (
              <Field label="6-digit code from the e-mail" type="text" value={otp}
                     onChange={(v) => setOtp(v.replace(/\D/g, "").slice(0, 6))} />
            )}
            {mode !== "forgot" && (
              <Field label={mode === "reset" ? "New password" : "Password"} type="password" value={pw} onChange={setPw}
                     hint={mode === "signup" || mode === "reset" ? "At least 8 characters, with a letter and a number" : null} />
            )}
            {(mode === "signup" || mode === "reset") && (
              <Field label="Confirm password" type="password" value={pw2} onChange={setPw2} />
            )}

            {msg && <Alert kind={msg.ok ? "ok" : "warn"}>{msg.text}</Alert>}

            <PrimaryButton type="submit" disabled={busy || !email || (mode !== "forgot" && !pw) ||
                                                   (mode === "signup" && !name.trim()) ||
                                                   (mode === "reset" && otp.length !== 6)}>
              {busy ? <Spinner /> : buttons[mode]}
            </PrimaryButton>

            <div style={{ display: "flex", justifyContent: "space-between", fontSize: 12 }}>
              {mode === "login" && <LinkBtn onClick={() => go("forgot")}>Forgot password?</LinkBtn>}
              {mode === "reset" && <LinkBtn onClick={() => go("forgot")}>Send a new code</LinkBtn>}
              {(mode === "forgot" || mode === "reset") && <LinkBtn onClick={() => go("login")}>Back to log in</LinkBtn>}
              <span />
            </div>
          </form>
        </TechFrame>
        <div style={{ textAlign: "center", marginTop: 16 }}>
          <GhostButton small onClick={onSettings}>Server settings</GhostButton>
        </div>
        <div style={{ textAlign: "center", fontFamily: fontMono, fontSize: 10.5, color: COLORS.inkMuted, marginTop: 10 }}>
          7 FRAMES Structural Consultants
        </div>
      </div>
    </div>
  );
}

function LinkBtn({ children, onClick }) {
  return (
    <button type="button" onClick={onClick}
            style={{ background: "none", border: "none", padding: 0, color: COLORS.accent, cursor: "pointer", fontSize: 12 }}>
      {children}
    </button>
  );
}
