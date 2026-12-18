"""
Beam Stiffness Test (CBFEM) — PDF report.

    build_report(inp, res, increment, info, with_graph=True, footer_line=None, date_text=None)

info: {"client", "upright", "beam", "connector", "steel", "code", "tests"} (text shown in the
header and the input table). Uses the same fonts and table style as the stub column report.
"""
import io
from datetime import date

import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt  # noqa: E402
import numpy as np  # noqa: E402
from reportlab.lib import colors  # noqa: E402
from reportlab.lib.pagesizes import A4  # noqa: E402
from reportlab.lib.styles import ParagraphStyle  # noqa: E402
from reportlab.lib.units import mm  # noqa: E402
from reportlab.platypus import (KeepTogether, Paragraph, SimpleDocTemplate, Spacer,  # noqa: E402
                                Table, TableStyle)

from cbfem import BEAM_LENGTH, E, G, LOAD_ARM, NU, X_D2, X_D3  # noqa: E402
from stub_report import GREEN, LINE, NAVY, _fonts, _png, _scaled, _table  # noqa: E402


def curves_figure(res, increment):
    """Load–displacement and moment–rotation curves side by side."""
    rec, a = res["record"], LOAD_ARM
    P_kN = np.array(rec["P"]) / 1000
    fig, ax = plt.subplots(1, 2, figsize=(11, 4.2))
    ax[0].plot(rec["D1"], P_kN, "g-", lw=2, label=f"D1 piston ({a:g} mm)")
    ax[0].plot(rec["D3"], P_kN, "r--", lw=1.5, label=f"D3 ({X_D3:g} mm)")
    ax[0].plot(rec["D2"], P_kN, "b-", lw=1.5, label=f"D2 ({X_D2:g} mm)")
    ax[0].axvline(res["delta_max"], color="grey", ls=":", label="δ_max (test stop)")
    ax[0].set(xlabel="Displacement (mm)", ylabel="Load P (kN)", title="Load vs Displacement")
    ax[0].grid(alpha=0.3)
    ax[0].legend(loc="lower right", fontsize=8)
    th = np.array(rec["theta"])
    ax[1].plot(th, np.array(rec["M"]) / 1e6, "r-", lw=2.2, label="Virtual test")
    th_ini = res["M_el"] / res["S_j_ini"]
    ax[1].plot([0, th_ini * 1.15], [0, res["S_j_ini"] * th_ini * 1.15 / 1e6], "k:", lw=1.3,
               label="Initial stiffness S_j,ini")
    ax[1].plot([0, th[-1]], [0, res["M_max"] / 1e6], "b--", lw=1.3,
               label="Secant stiffness S_j = S_j,ini/2")
    ax[1].axhline(res["M_max"] / 1e6, color="grey", ls=":", label="M = P_stop × a")
    ax[1].set(xlabel="Rotation θ (rad)", ylabel="Moment M (kN·m)", title="Moment vs Rotation")
    ax[1].grid(alpha=0.3)
    ax[1].legend(loc="lower right", fontsize=8)
    plt.tight_layout()
    return fig


def build_report(inp, res, increment, info, with_graph=True, footer_line=None,
                 date_text=None) -> bytes:
    _fonts()
    buf = io.BytesIO()
    W_page, _ = A4
    margin = 16 * mm
    cw = W_page - 2 * margin
    title = ParagraphStyle("t", fontName="RPT-B", fontSize=20, leading=24, textColor=colors.white)
    sub = ParagraphStyle("s", fontName="RPT", fontSize=9, leading=12,
                         textColor=colors.HexColor("#dbe6f1"))
    h2 = ParagraphStyle("h2", fontName="RPT-B", fontSize=11.5, leading=15,
                        textColor=colors.HexColor(NAVY), spaceBefore=10, spaceAfter=5)
    cell = ParagraphStyle("c", fontName="RPT", fontSize=8, leading=9.6)
    small = ParagraphStyle("sm", fontName="RPT", fontSize=7.8, leading=10,
                           textColor=colors.HexColor("#5b6b7b"))
    name = "Beam Stiffness Test Report"
    story = []

    head = Table([[Paragraph(name, title)],
                  [Paragraph("Virtual CBFEM test of the hook-connector joint (upright + beam + hook "
                             f"connector) · a = {LOAD_ARM:g} mm, l = {BEAM_LENGTH:g} mm, "
                             f"D2 @ {X_D2:g} mm, D3 @ {X_D3:g} mm", sub)]], colWidths=[cw])
    head.setStyle(TableStyle([("BACKGROUND", (0, 0), (-1, -1), colors.HexColor(NAVY)),
                              ("LEFTPADDING", (0, 0), (-1, -1), 12),
                              ("TOPPADDING", (0, 0), (0, 0), 12),
                              ("BOTTOMPADDING", (0, -1), (-1, -1), 11)]))
    story += [head, Spacer(1, 8)]

    meta = _table([["Client", info.get("client") or "—", "Date",
                    date_text or date.today().strftime("%d %b %Y")],
                   ["Specimen code", info.get("code") or "—", "Load step", f"{increment:g} kN"]],
                  [28 * mm, cw / 2 - 28 * mm, 24 * mm, cw / 2 - 24 * mm], header=False, zebra=False)
    meta.setStyle(TableStyle([("FONT", (0, 0), (0, -1), "RPT-B", 9),
                              ("FONT", (2, 0), (2, -1), "RPT-B", 9),
                              ("TEXTCOLOR", (0, 0), (0, -1), colors.HexColor(NAVY)),
                              ("TEXTCOLOR", (2, 0), (2, -1), colors.HexColor(NAVY))]))
    story.append(meta)

    story.append(Paragraph("Input parameters", h2))
    rows = [
        ("Assembly", "Upright", info.get("upright") or "—"),
        ("Assembly", "Beam", info.get("beam") or "—"),
        ("Assembly", "Hook connector", info.get("connector") or "—"),
        ("Assembly", "Steel", info.get("steel") or "—"),
        ("Material", "E · G · ν", f"{E:,.0f} N/mm² · {G:,.0f} N/mm² · {NU}"),
        ("Geometry", "H (= h) · t_p", f"{inp.H:g} mm · {inp.t_p:g} mm"),
        ("Geometry", "Beam depth · H_t", f"{inp.beam_depth:g} mm · {inp.H_t:g} mm"),
        ("Geometry", "H_b = H − (H_t + depth)", f"{res['H_b']:g} mm"),
        ("C1 beam", "I_b · L_b", f"{inp.I_b:g} mm⁴ · {inp.L_b:g} mm"),
        ("C2/C3 hook", "I_h · L_h · A_h", f"{inp.I_h:g} mm⁴ · {inp.L_h:g} mm · {inp.A_h:g} mm²"),
        ("C4 bearing", "F · θ_available", f"{inp.F_kN:g} kN · {inp.theta_avail:g} rad"),
        ("C5 upright", "I_u · L_u", f"{inp.I_u:g} mm⁴ · {inp.L_u:g} mm"),
        ("C6 lip", "b_l · t_l · L_l", f"{inp.b_l:g} · {inp.t_l:g} · {inp.L_l:g} mm"),
        ("Test", "Max load P", f"{inp.P_max_kN:g} kN"),
    ]
    if info.get("tests"):
        rows.append(("Test", "No. of tests", str(info["tests"])))
    t_rows, last = [["Group", "Parameter", "Value"]], None
    for grp, par, val in rows:
        t_rows.append([grp if grp != last else "", Paragraph(par, cell), Paragraph(val, cell)])
        last = grp
    story.append(_table(t_rows, [30 * mm, 48 * mm, cw - 78 * mm], size=8))

    story.append(Paragraph("Component stiffness", h2))
    c_rows = [["Component", "Formula", "Working", "K"]]
    for c in res["components"]:
        unit = "N/rad" if c["C"] == "C4" else "N/mm"
        c_rows.append([Paragraph(f"{c['C']} {c['Component']}", cell), Paragraph(c["Formula"], cell),
                       Paragraph(c["Working"], cell), Paragraph(f"{c['K']:,.2f} {unit}", cell)])
    story.append(_table(c_rows, [38 * mm, 40 * mm, cw - 38 * mm - 40 * mm - 30 * mm, 30 * mm],
                        size=8))

    r_rows = [["Result", "Value"],
              ["Max deflection δ_max = P·a²(3l − a)/(6·E·I_b)", f"{res['delta_max']:.4f} mm"],
              ["Load at max deflection P_stop", f"{res['P_stop'] / 1000:.3f} kN"],
              ["Moment M = P_stop × a", f"{res['M_max'] / 1e6:.4f} kN·m"],
              ["K4 = F / θ_available", f"{res['K4_kN_rad']:,.4f} kN/rad"],
              ["1/K1 + … + 1/K6", f"{res['sum_inv_K']:.6g}"],
              ["Initial stiffness S_j,ini = E·h² / Σ(1/K)", f"{res['S_j_ini'] / 1e6:,.3f} kN·m/rad"],
              ["Secant stiffness S_j = S_j,ini / 2", f"{res['S_j'] / 1e6:,.3f} kN·m/rad"],
              ["Check S_j,ini > 0.5·E·I_b / L_b",
               f"{res['S_j_ini'] / 1e6:,.3f} {'>' if res['check_ok'] else '≤'} "
               f"{res['check_limit'] / 1e6:,.3f} → {'satisfied' if res['check_ok'] else 'not satisfied'}"]]
    rt = _table(r_rows, [95 * mm, cw - 95 * mm], zebra=False)
    rt.setStyle(TableStyle([("BACKGROUND", (0, 6), (-1, 7), colors.HexColor("#e8f5ee")),
                            ("TEXTCOLOR", (0, 6), (-1, 7), colors.HexColor(GREEN)),
                            ("FONT", (0, 6), (-1, 7), "RPT-B", 10),
                            ("BOX", (0, 6), (-1, 7), 1.4, colors.HexColor(GREEN))]))
    story.append(KeepTogether([Paragraph("Results", h2), rt]))

    if with_graph:
        story.append(KeepTogether([
            Paragraph("Curves", h2),
            _scaled(_png(curves_figure(res, increment)), cw),
            Paragraph(f"Load rises from 0 in {increment:g} kN steps until D1 reaches δ_max. "
                      "M–θ: slope S_j,ini up to ⅔·M, then straight to the stop point where the "
                      "secant is S_j = S_j,ini / 2.", small)]))

    story += [Spacer(1, 10),
              Paragraph("Virtual test — results are calculated from the entered geometry and "
                        "component properties (component method) and do not replace a physical "
                        "test.", small)]

    def footer(c, d):
        c.saveState()
        c.setStrokeColor(colors.HexColor(LINE))
        c.line(margin, 11 * mm, W_page - margin, 11 * mm)
        c.setFont("RPT", 7.5)
        c.setFillColor(colors.HexColor("#7b8a99"))
        c.drawString(margin, 7 * mm, footer_line or f"Virtual SPM · {name}")
        c.drawRightString(W_page - margin, 7 * mm, f"Page {d.page}")
        c.restoreState()

    SimpleDocTemplate(buf, pagesize=A4, leftMargin=margin, rightMargin=margin,
                      topMargin=14 * mm, bottomMargin=16 * mm, title=name,
                      author="Virtual SPM").build(story, onFirstPage=footer, onLaterPages=footer)
    return buf.getvalue()
