import React from "react";
import { BackLink, BeamIcon, BucklingIcon, COLORS, Eyebrow, PrimaryButton, StubColumnIcon, TechFrame, fontMono } from "../ui.jsx";

/* TESTS — the test-selection landing page (from the design file); all three are available. */
const TESTS = [
  { id: "beam", code: "01", name: "Beam Stiffness Test", icon: BeamIcon,
    blurb: "Deflection under load for a simply supported beam." },
  { id: "stub", code: "02", name: "Stub Column Compression Test", icon: StubColumnIcon,
    blurb: "Axial compression capacity of a short column section." },
  { id: "column", code: "03", name: "Column Buckling Test", icon: BucklingIcon,
    blurb: "Critical buckling load of a slender column." },
];

export default function SelectTest({ onBack, onSelect }) {
  return (
    <div style={{ maxWidth: 900, margin: "0 auto" }}>
      <BackLink onClick={onBack}>← Back to Properties</BackLink>
      <Eyebrow>VMTM · Virtual Material Testing Machine</Eyebrow>
      <h1 style={{ fontSize: 26, fontWeight: 800, margin: "8px 0 2px", letterSpacing: "-0.01em" }}>Select a Test</h1>
      <p style={{ fontSize: 13.5, color: COLORS.inkMuted, margin: "0 0 28px" }}>
        Choose the test procedure to configure and run.
      </p>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(260px, 1fr))", gap: 18 }}>
        {TESTS.map((t, i) => {
          const Icon = t.icon;
          return (
            <TechFrame key={t.id} style={{ animation: "vmtm-rise 0.45s cubic-bezier(0.16, 1, 0.3, 1) both",
                                           animationDelay: `${i * 90}ms` }}>
              <div
                className="vmtm-test-card available"
                onClick={() => onSelect(t.id)}
                style={{ background: COLORS.panel, border: `1px solid ${COLORS.border}`, padding: "22px 20px",
                         display: "flex", flexDirection: "column", gap: 14, minHeight: 200, cursor: "pointer" }}
              >
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start" }}>
                  <span style={{ fontFamily: fontMono, fontSize: 12, color: COLORS.inkMuted }}>TEST {t.code}</span>
                  <span className="vmtm-icon" style={{ color: COLORS.accent }}><Icon /></span>
                </div>
                <div style={{ flex: 1 }}>
                  <div style={{ fontSize: 15.5, fontWeight: 700, marginBottom: 6 }}>{t.name}</div>
                  <div style={{ fontSize: 12.5, color: COLORS.inkMuted, lineHeight: 1.5 }}>{t.blurb}</div>
                </div>
                <div>
                  <PrimaryButton small onClick={(e) => { e.stopPropagation(); onSelect(t.id); }}>Select →</PrimaryButton>
                </div>
              </div>
            </TechFrame>
          );
        })}
      </div>
    </div>
  );
}
