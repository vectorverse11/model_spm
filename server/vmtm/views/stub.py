"""Stub Column Test and Column Buckling Test — run and result view, ported from stub_ui.py."""
import matplotlib.pyplot as plt
import numpy as np

import k_factor
from stub import ALPHA_B, E, StubInputs, eccentric_test, run
from stub_report import axial_figure, section_figure

from .common import (InputError, details, download, figure, h, md, metric, metrics, need,
                     note, table)

CUSTOM = "Customize..."


def _c_label(column):
    return ("Length L1 — upright between the plates (mm)" if column
            else "Length c — cold-formed section (mm)")


def resolve_K(inputs: dict):
    """K for the Column Buckling Test: dropdown index (Alt 1/2), custom, or numeric (Alt 3)."""
    alt = int(inputs.get("alternative") or 1)
    if alt in (1, 2):
        k_i = int(inputs.get("k_index", 5))
        if k_i < 0:
            v = need(inputs, [("K_custom", "Custom effective length factor K")])
            return v["K_custom"], k_i
        if not 0 <= k_i < len(k_factor.END_CONDITIONS):
            raise InputError("Choose the end conditions for K.")
        return k_factor.k_value(k_i), k_i
    v = need(inputs, [("K", "Effective length factor K (Euler: σ_cr = π²E / (K·L/r)²)")])
    if v["K"] < 0.01:
        raise InputError("Effective length factor K must be at least 0.01.")
    return v["K"], None


def compute(inputs: dict, mode: str, grade_lookup):
    """grade_lookup(name) -> {"y_lt20", "y_20_40", "y_gt40"} or None."""
    column = mode == "column"
    fields = [("W", "Width W — web (mm)"), ("D", "Depth D — flange (mm)"),
              ("t", "Thickness t (mm)"), ("lip", "Lip length (mm) — 0 if no lip"),
              ("c", _c_label(column)),
              ("pitch", "Perforation pitch (mm)"),
              ("n_web", "Holes across the web in one row"),
              ("d_web", "Width of one web hole (mm)"),
              ("n_fl", "Holes across each flange in one row"),
              ("d_fl", "Width of one flange hole (mm)"),
              ("cap_W", "Cap width (mm)"), ("cap_t", "Cap thickness (mm)"),
              ("base_W", "Base width (mm)"), ("base_t", "Base thickness (mm)"),
              ("gamma_M0", "γ_M0"),
              ("least_count", "Dial gauge least count (mm/div)"),
              ("increment", "Load increment per step (kN)")]
    cg_custom = inputs.get("cg_mode") == "custom"
    if cg_custom:
        fields.append(("cg_x", "CG distance y_CG from the web centreline (mm)"))
    grade = inputs.get("grade") or CUSTOM
    if grade == CUSTOM:
        fields.append(("fy", "Yield stress f_y (N/mm²)"))
    user_IA = column and inputs.get("ia_mode") == "user"
    if user_IA:
        fields += [("I_user", "Moment of inertia I (mm⁴)"), ("A_user", "Cross-section area A (mm²)")]
    v = need(inputs, fields, allow_zero=("lip", "n_web", "d_web", "n_fl", "d_fl"))

    if grade == CUSTOM:
        fy = v["fy"]
    else:
        g = grade_lookup(grade)
        if g is None:
            raise InputError(f"Unknown steel grade {grade}.")
        fy = float(g["y_lt20"] if v["t"] < 20 else (g["y_20_40"] if v["t"] <= 40 else g["y_gt40"]))

    alt = int(inputs.get("alternative") or 1)
    if alt not in (1, 2, 3):
        raise InputError("Choose Alternative 1, 2 or 3.")
    e_alt2 = None
    if alt == 2:
        try:
            e_alt2 = float(inputs.get("e_alt2") or 0.0)
        except (TypeError, ValueError):
            raise InputError("Eccentricity e (Alternative 2) must be a number.")
    K = k_i = ecc = None
    if column:
        K, k_i = resolve_K(inputs)
        try:
            ecc = float(inputs.get("ecc") or 0.0)
        except (TypeError, ValueError):
            raise InputError("Eccentricity e of the load must be a number.")
        if ecc < 0:
            raise InputError("Eccentricity e of the load must be 0 or more.")
    I_u = v.get("I_user") if user_IA else None
    A_u = v.get("A_user") if user_IA else None
    cap_L = base_L = v["W"] + 2 * v["base_t"]
    inp = StubInputs(W=v["W"], D=v["D"], t=v["t"], lip=v["lip"], pitch=v["pitch"],
                     n_web=int(v["n_web"]), d_web=v["d_web"], n_fl=int(v["n_fl"]), d_fl=v["d_fl"],
                     c=v["c"], cap_L=cap_L, cap_W=v["cap_W"], cap_t=v["cap_t"],
                     base_L=base_L, base_W=v["base_W"], base_t=v["base_t"], fy=fy,
                     gamma_M0=v["gamma_M0"], alternative=alt, least_count=v["least_count"],
                     distortional=bool(inputs.get("distortional")) and alt == 3,
                     cg_x=v.get("cg_x") if cg_custom else None, e_alt2=e_alt2,
                     half_length=column, K_eff=K if column else None, I_user=I_u, A_user=A_u)
    try:
        res = run(inp, v["increment"])
        ecc_res = (eccentric_test(inp, res, ecc, v["increment"], K=K, I_user=I_u, A_user=A_u)
                   if ecc is not None else None)
    except ValueError as exc:
        raise InputError(str(exc))
    meta = {"grade": grade if grade != CUSTOM else "Customized f_y",
            "cg_mode": "Standard formula" if not cg_custom else "User value",
            "inc": v["increment"], "column": column, "k_index": k_i}
    return inp, res, ecc_res, meta


def summary(inp, r, ecc) -> dict:
    s = {"R_k_kN": round(r["R_k"] / 1000, 6), "N_b_Rd_kN": round(r["N_b_Rd"] / 1000, 6),
         "A_eff_test_mm2": round(r["A_eff_test"], 6), "N_proof_kN": round(r["N_proof"] / 1000, 6),
         "fy": inp.fy, "alternative": inp.alternative,
         "headline": f"N_b,Rd = {r['N_b_Rd'] / 1000:.2f} kN"}
    if ecc is not None:
        s["N_ue_kN"] = round(ecc["N_ue"] / 1000, 6)
        s["e_mm"] = ecc["e"]
    return s


def view(inputs: dict, inp, r, ecc_res, meta) -> dict:
    column = meta["column"]
    CL = "L1" if column else "c"
    client = inputs.get("client") or ""
    g, eff, cr = r["gross"], r["eff"], r["cr"]
    rows = r["rows"]
    N_kN = np.array([x["N"] for x in rows]) / 1000
    dial = np.array([x["dial"] for x in rows])

    head = [
        h(f"Results{' — ' + client if client else ''}"),
        note("success",
             f"⏹ The specimen buckled and accepted no more load at **{r['N_u'] / 1000:.2f} kN** "
             f"(failure load) after {len(rows)} readings · dial = **{dial[-1]:.1f} div** "
             f"({rows[-1]['delta']:.4f} mm shortening)."),
        metrics(
            metric("Failure load R_k", f"{r['R_k'] / 1000:.2f} kN",
                   "R_k = max load the virtual specimen carries (see step 5)"),
            metric("Effective area A_eff = R_k / f_y", f"{r['A_eff_test']:.2f} mm²",
                   f"A_eff = {r['R_k']:,.0f} / {inp.fy:g} = **{r['R_k'] / inp.fy:.2f} mm²**"
                   + ("" if r["lambda_test"] <= 0.2 else
                      f" → λ̄ = {r['lambda_test']:.3f} > 0.2, adjusted so χ·A_eff·f_y = R_k: "
                      f"**{r['A_eff_test']:.2f} mm²**")),
            metric("N_b,Rd = R_k / γ_M0 (design capacity)", f"{r['N_b_Rd'] / 1000:.2f} kN",
                   f"N_b,Rd = {r['R_k'] / 1000:.2f} / {inp.gamma_M0:g} = "
                   f"**{r['N_b_Rd'] / 1000:.2f} kN**", highlight=True),
            metric("Proof load", f"{r['N_proof'] / 1000:.2f} kN",
                   "Load at which the first plate starts to buckle locally (end of the linear part)"),
        ),
    ]

    graphs = [figure(axial_figure(r)), figure(section_figure(inp, r)),
              note("caption", "δ = N·c / (E·A_eff(σ)) at each load step (see “How the curves "
                              "are built”).")]

    if column:
        graphs.append(h("Eccentric Load vs Displacement"))
        ec = ecc_res
        er = ec["rows"]
        Ne = np.array([x["N"] for x in er]) / 1000
        fig4, ax4 = plt.subplots(figsize=(9, 4.4))
        ax4.plot([x["w"] for x in er], Ne, "-", lw=2, color="#d62728",
                 label="Lateral displacement at mid-height w")
        ax4.plot([x["delta"] for x in er], Ne, "--", lw=1.6, color="#1f77b4",
                 label="Axial displacement δ")
        ax4.axhline(ec["N_ue"] / 1000, color="grey", lw=0.8, ls=":")
        ax4.set(xlabel="Displacement (mm)", ylabel="Eccentric load N (kN)",
                title=f"Eccentric Load vs Displacement (e = {ec['e']:g} mm)",
                ylim=(0, Ne[-1] * 1.12 if Ne[-1] > 0 else 1))
        ax4.grid(alpha=0.3)
        ax4.legend(fontsize=8, loc="lower right")
        graphs.append(figure(fig4))
        eu = ec.get("euler")
        if eu:
            graphs.append(md(f"""
            * **Euler equation** (effective length factor K): σ_cr = P_cr / A = π²·E / (K·L / r)²
            * I and A {'entered by the user' if eu.get('user') else 'from the section (gross A, minor-axis I_y)'}:
              I = {eu['I']:,.1f} mm⁴ · A = {eu['A']:,.2f} mm²
            * r = √(I / A) = √({eu['I']:,.0f} / {eu['A']:.2f}) = **{eu['r']:.3f} mm** ·
              K·L / r = {eu['K']:g} × {eu['L']:g} / {eu['r']:.3f} = **{eu['slender']:.2f}**
            * σ_cr = π² × {E:,.0f} / {eu['slender']:.2f}² = **{eu['sigma_cr']:,.2f} N/mm²** →
              P_cr = σ_cr × A = {eu['sigma_cr']:,.2f} × {eu['A']:.2f} = **{eu['P_cr'] / 1000:,.2f} kN**
              (the eccentric load cannot exceed P_cr and is amplified by it below)
            """))
        nb, e_ = ec["at_Nb"], ec["e"]
        Pc = "P_cr" if eu else "N_cr"
        graphs.append(md(f"**How the eccentricity e = {e_:g} mm acts at N_b,Rd**"))
        graphs.append(md(f"""
        * **1 · Load ratio:** N_b,Rd / {Pc} = {nb['N_b_Rd'] / 1000:.2f} / {ec['N_cr'] / 1000:,.2f} =
          **{nb['ratio_cr']:.4f}**
        * **2 · Amplification factor:** π/2 · √(N_b,Rd / {Pc}) = 1.5708 × √{nb['ratio_cr']:.4f} =
          {nb['arg']:.4f} rad → sec({nb['arg']:.4f}) = 1 / cos({nb['arg']:.4f}) = **{nb['amp']:.4f}**
        * **3 · First-order moment:** M₀ = N_b,Rd · e = {nb['N_b_Rd'] / 1000:.2f} kN × {e_:g} mm =
          **{nb['M0'] / 1e6:.4f} kN·m**
        * **4 · Lateral deflection at mid-height:** w = e · [sec(π/2·√(N_b,Rd / {Pc})) − 1] =
          {e_:g} × ({nb['amp']:.4f} − 1) = **{nb['w']:.4f} mm**
        * **5 · Amplified moment:** M_max = N_b,Rd · e · sec(…) = N_b,Rd · (e + w) =
          {nb['N_b_Rd'] / 1000:.2f} × ({e_:g} + {nb['w']:.4f}) = **{nb['M_max'] / 1e6:.4f} kN·m**
        * **6 · Interaction check:** N_b,Rd / N_c + M_max / (W_eff · f_y) =
          {nb['N_b_Rd'] / 1000:.2f} / {ec['N_c'] / 1000:.2f} + {nb['M_max']:,.0f} / ({ec['W_eff']:,.1f} × {inp.fy:g}) =
          {nb['U_N']:.4f} + {nb['U_M']:.4f} = **{nb['U']:.4f}**
          {'≤ 1 → N_b,Rd can be carried at this eccentricity ✅' if nb['U'] <= 1 else '> 1 → N_b,Rd cannot be carried at this eccentricity ❌'}
        * **7 · Eccentric failure load:** solve N / N_c + N·e·sec(π/2·√(N / {Pc})) / (W_eff·f_y) = 1 →
          **N_ue = {ec['N_ue'] / 1000:.2f} kN** ({ec['ratio'] * 100:.1f} % of the concentric failure load
          R_k = {r['R_k'] / 1000:.2f} kN)
        * **8 · Eccentric design load:** N_ue / γ_M0 = {ec['N_ue'] / 1000:.2f} / {inp.gamma_M0:g} =
          **{ec['N_ue_d'] / 1000:.2f} kN** (compare N_b,Rd = {nb['N_b_Rd'] / 1000:.2f} kN at e = 0)
        """))

    # ---------------- step by step ----------------
    b = r["widths"]
    steps = [h("Step-by-step"), md("**1 · Specimen checks (EN 15512 A.2.1.2)**")]
    ck = r["checks"]
    if ck:
        cols = list(ck[0].keys())
        steps.append(table(cols, [[("✅" if x["OK"] else "❌") if k == "OK" else x[k] for k in cols]
                                  for x in ck]))
    steps.append(md("**2 · Section properties (centreline, square corners)**"))
    steps.append(md(f"""
    * Flat widths: web b_w = W − t = {inp.W:g} − {inp.t:g} = **{b['web']:g} mm** · flange b_f =
      {'D − t' if inp.lip > 0 else 'D − t/2'} = **{b['flange']:g} mm**""" + (
        f" · lip b_l = d_l − t/2 = **{b['lip']:g} mm**" if inp.lip > 0 else "") + f"""
    * Gross area A_g = t × Σb = {inp.t:g} × {sum(x['b'] * x['count'] for x in eff['elements']):g} =
      **{g['A']:.2f} mm²** · centroid from web x_g = **{g['xc']:.3f} mm** · CG used for the load
      position y_CG = **{r['x_cg']:.3f} mm** ({'user value' if r['cg_custom'] else 'standard formula'})
    * Net (minimum) area A_net = A_g − holes = {g['A']:.2f} − ({inp.n_web} × {inp.d_web:g} + 2 ×
      {inp.n_fl} × {inp.d_fl:g}) × {inp.t:g} = **{r['A_net']:.2f} mm²** · x_net = **{r['x_net']:.3f} mm**
    * I_x = {g['Ix']:,.0f} mm⁴ · I_y = {g['Iy']:,.0f} mm⁴ · J = Σ b t³/3 = {g['J']:,.2f} mm⁴ ·
      I_w = {g['Iw']:,.0f} mm⁶ · shear centre x_0 = {g['xs']:.3f} mm from the centroid ·
      i_0² = {g['i0_sq']:.2f} mm²
    """))

    dsm = r.get("dsm")
    if dsm is None:
        steps.append(md("**3 · Effective widths at f_y (EN 1993-1-5 §4.4, uniform compression)**"))
        steps.append(note("caption",
                          "λ_p = (b/t) / (28.4·ε·√k_σ), ε = √(235/f_y) · internal: ρ = (λ_p − 0.22)/λ_p² · "
                          "outstand: ρ = (λ_p − 0.188)/λ_p² · holes removed only where they overlap the "
                          "effective strips"))
        steps.append(table(["Element", "b (mm)", "Type", "k_σ", "λ_p", "ρ", "holes (mm)", "b_eff (mm)"],
                           [[f"{e['name']} (×{e['count']})", round(e["b"], 3),
                             "internal" if e["internal"] else "outstand", e["k"],
                             round(e["lambda_p"], 4), round(e["rho"], 4), e["hole"],
                             round(e["b_eff"], 3)] for e in eff["elements"]]))
        steps.append(md(
            f"A_eff = t × Σ b_eff = **{eff['A_eff']:.2f} mm²** · x_eff = **{eff['x_eff']:.3f} mm** · "
            f"W_eff = I_eff / c_max = {eff['I_eff']:,.0f} / {max(eff['x_eff'], b['flange'] - eff['x_eff']):.3f}"
            f" = **{eff['W_eff']:,.1f} mm³** · Q = A_eff / A_g = **{r['Q']:.3f}**"))
    else:
        steps.append(md("**3 · Finite strip analysis (CUFSM method) — signature curve**"))
        fig3, ax3 = plt.subplots(figsize=(9, 3.6))
        ax3.semilogx(dsm["lengths"], dsm["sigma"], "-", color="#1f77b4", lw=1.8)
        ax3.plot(dsm["local"]["a"], dsm["local"]["sigma"], "o", color="#d62728",
                 label=f"Local: σ_crl = {dsm['local']['sigma']:.1f} N/mm² at {dsm['local']['a']:.0f} mm")
        if dsm["dist"]:
            ax3.plot(dsm["dist"]["a"], dsm["dist"]["sigma"], "s", color="#2ca02c",
                     label=f"Distortional: σ_crd = {dsm['dist']['sigma']:.1f} N/mm² at "
                           f"{dsm['dist']['a']:.0f} mm")
        ax3.axhline(inp.fy, color="grey", lw=0.8, ls=":", label=f"f_y = {inp.fy:g}")
        ax3.set(xlabel="Half-wavelength (mm)", ylabel="Buckling stress σ_cr (N/mm²)",
                ylim=(0, min(max(dsm["sigma"]) * 1.05, 4 * max(inp.fy, dsm["local"]["sigma"]))))
        ax3.grid(alpha=0.3, which="both")
        ax3.legend(fontsize=8)
        steps.append(figure(fig3))
        steps.append(note("caption",
                          f"{dsm['n_strips']} strips, {dsm['n_nodes']} nodes · each strip: linear membrane + "
                          "cubic bending shape across, one sine half-wave along · K φ = λ K_g φ at each "
                          "half-wavelength · first minimum = local, next minimum = distortional"))
        steps.append(md(f"P_crl = σ_crl × A_g = {dsm['local']['sigma']:.2f} × {g['A']:.2f} = "
                        f"**{dsm['P_crl'] / 1000:.2f} kN**" + (
                            f" · P_crd = σ_crd × A_g = {dsm['dist']['sigma']:.2f} × {g['A']:.2f} = "
                            f"**{dsm['P_crd'] / 1000:.2f} kN**" if dsm["dist"] else
                            " · no distortional minimum on the curve")))

    steps.append(md("**4 · Buckling of the stub (EN 1993-1-1 §6.3.1, EN 1993-1-3 §6.2.3)**"))
    steps.append(md(f"""
    * Buckling lengths (Alternative {inp.alternative}{f", K = {inp.K_eff:g}: L_F = L_T = K·L = {inp.K_eff:g} × {r['b']:g}" if inp.K_eff else ""}): flexural L_F = **{cr['L_F']:g} mm**,
      torsional L_T = **{cr['L_T']:g} mm** ({'L' if column else 'b'} = {r['b']:g} mm, {CL} = {inp.c:g} mm)
    * N_cr,x = π²·E·I_x / L_F² = **{cr['N_cr_x'] / 1000:,.1f} kN** · N_cr,y = π²·E·{'I' if cr['user_IA'] else 'I_y'} / L_F² =
      {'π² × 210,000 × ' + format(cr['I_y'], ',.1f') + ' / ' + format(cr['L_F'], 'g') + '² = ' if cr['user_IA'] else ''}**{cr['N_cr_y'] / 1000:,.1f} kN**
    """ + (f"""* I and A entered by the user: I = {cr['I_y']:,.1f} mm⁴ (used as I_y), A = {cr['A']:,.2f} mm² →
      i_0² = (I_x + I)/A + x_0² = ({g['Ix']:,.0f} + {cr['I_y']:,.1f}) / {cr['A']:,.2f} + {g['x0']:.2f}² =
      **{cr['i0_sq']:.2f} mm²**
    """ if cr['user_IA'] else "") + f"""* N_cr,T = (G·J + π²·E·I_w / L_T²) / i_0² = **{cr['N_cr_T'] / 1000:,.1f} kN** ·
      lowest root of the torsional-flexural equation = **{cr['N_cr_TF'] / 1000:,.1f} kN**
    """ + ("" if dsm else f"""* λ̄ = √(A_eff·f_y / N_cr) = √({eff['A_eff']:.2f} × {inp.fy:g} / {cr['N_cr']:,.0f}) =
      **{r['lambda_bar']:.4f}** → χ = **{r['chi']:.4f}** (curve b, α = {ALPHA_B};
      χ = 1 when λ̄ ≤ 0.2)
    * N_c = χ·A_eff·f_y = {r['chi']:.4f} × {eff['A_eff']:.2f} × {inp.fy:g} = **{r['N_c'] / 1000:.2f} kN**
    """)))

    steps.append(md("**5 · Failure load**"))
    if dsm:
        fmt = lambda v: "—" if v is None else f"{v / 1000:,.2f}"  # noqa: E731
        steps.append(md(f"""
    * **Global** (P_cre = N_cr above): λ_c = √(P_y / P_cre) = √({dsm['P_y'] / 1000:.2f} /
      {dsm['P_cre'] / 1000:,.1f}) = **{dsm['lam_c']:.4f}** → P_ne = 0.658^(λ_c²)·P_y
      (0.877/λ_c²·P_y if λ_c > 1.5), ≤ P_ynet = A_net·f_y = {dsm['P_ynet'] / 1000:.2f} →
      **P_ne = {dsm['P_ne'] / 1000:.2f} kN**
    * **Local**: λ_l = √(P_ne / P_crl) = √({dsm['P_ne'] / 1000:.2f} / {dsm['P_crl'] / 1000:.2f}) =
      **{dsm['lam_l']:.4f}** → P_nl = P_ne if λ_l ≤ 0.776, else
      [1 − 0.15(P_crl/P_ne)^0.4](P_crl/P_ne)^0.4·P_ne, ≤ P_ynet → **P_nl = {dsm['P_nl'] / 1000:.2f} kN**
    * **Distortional**: λ_d = √(P_y / P_crd) = {'—' if dsm['lam_d'] is None else f"{dsm['lam_d']:.4f}"}
      → P_nd = **{fmt(dsm['P_nd'])} kN** (net-section form for members with holes)
      {'— **included**' if dsm['distortional_used'] else '— not included (stub test excludes distortional buckling)'}
    * **P_n = {'min(P_nl, P_nd)' if dsm['distortional_used'] else 'P_nl'} = {dsm['P_n'] / 1000:.2f} kN**
      (governed by {dsm['governs']} buckling) → N_u = **{r['N_u'] / 1000:.2f} kN**
    """))
        steps.append(note("caption", "P_y = A_g·f_y = " f"{dsm['P_y'] / 1000:.2f} kN · DSM: AISI S100 "
                                     "(Direct Strength Method) · Q = R_k / (A_g·f_y)"))
    elif inp.alternative == 1:
        steps.append(md(f"""
    * Load position swept from the gross centroid (x = {r['x_gross']:.3f} mm) to the net centroid
      (x = {r['x_net']:.3f} mm); maximum at x = **{r['x_load']:.3f} mm**
    * Eccentricity to the effective centroid e = {r['x_load']:.3f} − {eff['x_eff']:.3f} =
      **{r['e']:.3f} mm**
    * N_u = 1 / (1/N_c + |e| / (W_eff·f_y)) = 1 / (1/{r['N_c']:,.0f} + {abs(r['e']):.3f} /
      ({eff['W_eff']:,.1f} × {inp.fy:g})) = **{r['N_u'] / 1000:.2f} kN**
    """))
    else:
        steps.append(md(f"""
    * Platen clamped: eccentricity e = **{r['e']:.3f} mm** (entered; CG line x_CG = {r['x_cg']:.3f} mm
      is reported only)
    * N_u = 1 / (1/N_c + |e| / (W_eff·f_y)) = 1 / (1/{r['N_c']:,.0f} + {abs(r['e']):.3f} /
      ({eff['W_eff']:,.1f} × {inp.fy:g})) = **{r['N_u'] / 1000:.2f} kN**
    """))
    if dsm:
        steps.append(md(f"* Proof load = 0.776² × σ_crl × A_net (where the DSM local curve starts to drop) = "
                        f"**{r['N_proof'] / 1000:.2f} kN**"))
    else:
        steps.append(md(f"* Proof load = σ at first local buckling × A_net = **{r['N_proof'] / 1000:.2f} kN**"))
    graphs.append(details("How the curves are built", [md(f"""
    * Load rises from 0 in {meta['inc']:g} kN steps up to the failure load.
    * At each load N the edge stress σ = N / A_eff(σ) is found by iteration; A_eff falls once the
      plates buckle locally, so the curve bends over.
    * Alternative 3: A_eff(σ) = A_g × DSM local ratio [1 − 0.15(σ_crl/σ)^0.4](σ_crl/σ)^0.4
      (1 below λ = 0.776), capped at A_net.
    * Shortening δ = N·c / (E·A_eff(σ)) and dial reading = δ / {inp.least_count:g} mm per div.
    """)]))

    t_cols = ["Load in kN", "Dial Gauge Reading in div", "Shortening (mm)", "A_eff (mm²)"]
    t_rows = [[round(float(n), 3), round(float(d), 2), round(x["delta"], 5), round(x["A_eff"], 2)]
              for n, d, x in zip(N_kN, dial, rows)]
    data = [h("Readings"), table(t_cols, t_rows)]

    s_rows = [
        ["Client", client],
        ["Test arrangement", f"Alternative {inp.alternative}"],
        ["CG y_CG from web (mm)", f"{r['x_cg']:.3f}"],
        ["A_g (mm²)", f"{g['A']:.2f}"],
        ["A_net (mm²)", f"{r['A_net']:.2f}"],
        ["A_eff at f_y (mm²)", f"{eff['A_eff']:.2f}"],
        ["Q = A_eff / A_g", f"{r['Q']:.4f}"],
        ["Buckling length b (mm)", f"{r['b']:g}"],
        ["λ̄", f"{r['lambda_bar']:.4f}"],
        ["χ", f"{r['chi']:.4f}"],
        ["Failure load R_k (kN)", f"{r['R_k'] / 1000:.3f}"],
        ["A_eff = R_k / f_y (mm²)", f"{r['A_eff_test']:.2f}"],
        ["N_b,Rd = R_k / γ_M0 (kN)", f"{r['N_b_Rd'] / 1000:.3f}"],
        ["Proof load (kN)", f"{r['N_proof'] / 1000:.3f}"],
    ]
    if ecc_res:
        s_rows += [["Eccentricity e (mm)", f"{ecc_res['e']:g}"],
                   ["Eccentric failure load (kN)", f"{ecc_res['N_ue'] / 1000:.3f}"]]

    return {
        "tabs": [{"id": "summary", "title": "Summary", "blocks": head},
                 {"id": "graphs", "title": "Graphs", "blocks": graphs},
                 {"id": "steps", "title": "Step-by-step", "blocks": steps},
                 {"id": "data", "title": "Readings", "blocks": data}],
        "downloads": [download("Readings (CSV)", "stub_column_readings.csv", t_cols, t_rows),
                      download("Results (CSV)", "stub_column_results.csv", ["Item", "Value"], s_rows)],
    }
