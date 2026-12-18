"""Beam Stiffness Test (CBFEM) — run and result view, ported from stiffness_page.py."""
import matplotlib.pyplot as plt
import numpy as np

from cbfem import BEAM_LENGTH, E, LOAD_ARM, X_D2, X_D3, CBFEMInputs, run

from .common import (InputError, details, download, figure, h, md, metric, metrics, need,
                     note, table)

FIELDS = [
    ("H", "H — hook connector height, = h (mm)"),
    ("t_p", "t_p — connector thickness (mm)"),
    ("beam_depth", "Beam depth (mm)"),
    ("H_t", "H_t — connector above beam top (mm)"),
    ("I_b", "I_b — moment of inertia of beam, x-axis (mm⁴)"),
    ("L_b", "L_b — beam length (mm)"),
    ("I_h", "I_h — moment of inertia of hook connector (mm⁴)"),
    ("L_h", "L_h — effective hook bending / deformation length (mm)"),
    ("A_h", "A_h — effective hook shear area (mm²)"),
    ("F_kN", "F — force (kN)"),
    ("theta_avail", "θ_available (rad)"),
    ("I_u", "I_u — moment of inertia of upright, x-axis (mm⁴)"),
    ("L_u", "L_u — effective length of deforming upright portion (mm)"),
    ("b_l", "b_l — effective width of lip (mm)"),
    ("t_l", "t_l — lip thickness (mm)"),
    ("L_l", "L_l — effective lip length (mm)"),
    ("P_max_kN", "P — max load (kN)"),
    ("increment", "Load increment per step (kN)"),
]


def names(inputs: dict):
    cfg = inputs.get("config") or {}
    up, bm, con = (cfg.get(k) or {} for k in ("upright", "beam", "connector"))
    return (up.get("label") or "Custom upright",
            bm.get("label") or bm.get("type") or "Custom beam",
            con.get("label") or (f"Custom {con.get('lips')} lip connector" if con.get("lips")
                                 else "Custom connector"))


def steel(inputs: dict) -> str:
    cfg = inputs.get("config") or {}
    return f"IS 2062 {cfg.get('grade', '')} {cfg.get('quality', '')}".strip()


def compute(inputs: dict):
    v = need(inputs, FIELDS)
    inp = CBFEMInputs(H=v["H"], H_t=v["H_t"], beam_depth=v["beam_depth"], t_p=v["t_p"],
                      I_b=v["I_b"], L_b=v["L_b"], I_h=v["I_h"], L_h=v["L_h"], A_h=v["A_h"],
                      I_u=v["I_u"], L_u=v["L_u"], b_l=v["b_l"], t_l=v["t_l"], L_l=v["L_l"],
                      P_max_kN=v["P_max_kN"], F_kN=v["F_kN"], theta_avail=v["theta_avail"])
    try:
        res = run(inp, v["increment"])
    except ValueError as exc:
        raise InputError(str(exc))
    return inp, res, v["increment"]


def summary(inp, res) -> dict:
    """Key results stored with every saved run."""
    return {"delta_max_mm": round(res["delta_max"], 6), "P_stop_kN": round(res["P_stop"] / 1000, 6),
            "M_kNm": round(res["M_max"] / 1e6, 6), "K4_kN_rad": round(res["K4_kN_rad"], 6),
            "S_j_ini_kNm_rad": round(res["S_j_ini"] / 1e6, 6),
            "S_j_kNm_rad": round(res["S_j"] / 1e6, 6), "check_ok": bool(res["check_ok"]),
            "headline": f"S_j,ini = {res['S_j_ini'] / 1e6:,.3f} kN·m/rad · "
                        f"S_j = {res['S_j'] / 1e6:,.3f} kN·m/rad"}


def figures(res, inc):
    rec, a = res["record"], LOAD_ARM
    P_kN = np.array(rec["P"]) / 1000
    M_kNm = np.array(rec["M"]) / 1e6
    th = np.array(rec["theta"])

    f1, ax = plt.subplots(figsize=(7, 4.6))
    ax.plot(rec["D1"], P_kN, "g-", lw=2, label=f"D1 piston ({a:g} mm)")
    ax.plot(rec["D3"], P_kN, "r--", lw=1.5, label=f"D3 ({X_D3:g} mm)")
    ax.plot(rec["D2"], P_kN, "b-", lw=1.5, label=f"D2 ({X_D2:g} mm)")
    ax.axvline(res["delta_max"], color="grey", ls=":", label="δ_max (test stop)")
    ax.set(xlabel="Displacement (mm)", ylabel="Load P (kN)", title="Load vs Displacement")
    ax.grid(alpha=0.3)
    ax.legend(loc="lower right", fontsize=8)

    f2, ax = plt.subplots(figsize=(7, 4.6))
    ax.plot(th, M_kNm, "r-", lw=2.2, label="Virtual test")
    th_ini = res["M_el"] / res["S_j_ini"]
    ax.plot([0, th_ini * 1.15], [0, res["S_j_ini"] * th_ini * 1.15 / 1e6], "k:", lw=1.3,
            label="Initial stiffness S_j,ini")
    ax.plot([0, th[-1]], [0, res["M_max"] / 1e6], "b--", lw=1.3,
            label="Secant stiffness S_j = S_j,ini/2")
    ax.axhline(res["M_max"] / 1e6, color="grey", ls=":", label="M = P_stop × a")
    ax.set(xlabel="Rotation θ (rad)", ylabel="Moment M (kN·m)", title="Moment vs Rotation")
    ax.grid(alpha=0.3)
    ax.legend(loc="lower right", fontsize=8)

    f3, ax = plt.subplots(figsize=(7, 4.6))
    ax.plot(rec["step"], P_kN, "m-", lw=2)
    ax.set(xlabel="Step number", ylabel="Load P (kN)",
           title=f"Load vs Step (increment = {inc:g} kN)")
    ax.grid(alpha=0.3)
    return f1, f2, f3


def component_rows(res):
    return [[f"{c['C']} {c['Component']}", c["Formula"], c["Working"], round(c["K"], 3), c["1/K"]]
            for c in res["components"]]


COMP_COLS = ["Component", "Formula", "Working", "K (N/mm; K4 in N/rad)", "1/K"]


def view(inputs: dict, inp, res, inc) -> dict:
    rec, a = res["record"], LOAD_ARM
    client = inputs.get("client") or ""
    nm = names(inputs)

    head = [
        h(f"Results{' — ' + client if client else ''}"),
        note("caption", " · ".join(nm) + " · " + steel(inputs)),
        note("success",
             f"⏹ Test stopped when D1 reached the max deflection **δ_max = "
             f"{res['delta_max']:.4f} mm** after {res['steps']} steps. Load noted: "
             f"**P_stop = {res['P_stop']:,.2f} N ({res['P_stop'] / 1000:.3f} kN)** · moment "
             f"**M = P_stop × a = {res['M_max'] / 1e6:.4f} kN·m**."),
        metrics(
            metric("Max deflection δ_max", f"{res['delta_max']:.4f} mm",
                   f"δ_max = {res['P_max']:,.0f} × {a:g}² × (3 × {BEAM_LENGTH:g} − {a:g}) / "
                   f"(6 × {E:,.0f} × {inp.I_b:g}) = **{res['delta_max']:.4f} mm**"),
            metric("Load at max deflection P_stop", f"{res['P_stop'] / 1000:.3f} kN",
                   f"P_stop = load at which D1 = δ_max = {res['delta_max']:.4f} mm → "
                   f"**{res['P_stop']:,.2f} N = {res['P_stop'] / 1000:.3f} kN**"),
            metric("Moment M = P_stop × a", f"{res['M_max'] / 1e6:.4f} kN·m",
                   f"M = P_stop × a = {res['P_stop']:,.2f} × {a:g} = {res['M_max']:,.0f} N·mm = "
                   f"**{res['M_max'] / 1e6:.4f} kN·m**"),
            metric("K4 = F / θ_available", f"{res['K4_kN_rad']:,.4f} kN/rad",
                   f"K4 = F / θ_available = {inp.F_kN:g} kN / {inp.theta_avail:g} rad = "
                   f"**{res['K4_kN_rad']:,.4f} kN/rad** (used as {res['K4_kN_rad'] * 1000:,.1f} "
                   "N/rad in 1/K1 + … + 1/K6)"),
        ),
        metrics(
            metric("Initial stiffness S_j,ini", f"{res['S_j_ini'] / 1e6:,.3f} kN·m/rad",
                   f"S_j,ini = E × h² / (1/K1 + … + 1/K6) = {E:,.0f} × {res['h']:g}² / "
                   f"{res['sum_inv_K']:.6g} = {res['S_j_ini']:,.6g} N·mm/rad = "
                   f"**{res['S_j_ini'] / 1e6:,.3f} kN·m/rad**", highlight=True),
            metric("Secant stiffness S_j = S_j,ini / 2", f"{res['S_j'] / 1e6:,.3f} kN·m/rad",
                   f"S_j = S_j,ini / 2 = {res['S_j_ini'] / 1e6:,.3f} / 2 = "
                   f"**{res['S_j'] / 1e6:,.3f} kN·m/rad**", highlight=True),
            metric("Check: S_j,ini > 0.5·E·I_b / L_b",
                   "✅ Satisfied" if res["check_ok"] else "❌ Not satisfied",
                   f"limit {res['check_limit'] / 1e6:,.3f} kN·m/rad  \n"
                   f"0.5 × E × I_b / L_b = 0.5 × {E:,.0f} × {inp.I_b:g} / {inp.L_b:g} = "
                   f"{res['check_limit']:,.0f} N·mm/rad = **{res['check_limit'] / 1e6:,.3f} "
                   f"kN·m/rad** → {res['S_j_ini'] / 1e6:,.3f} "
                   f"{'>' if res['check_ok'] else '≤'} {res['check_limit'] / 1e6:,.3f}"),
        ),
    ]

    f1, f2, f3 = figures(res, inc)
    graphs = [figure(f1), figure(f2), figure(f3),
              details("How the curves are built", [md(f"""
                * Moment at the connector at every step: M = P × {a:g} mm.
                * Moment–rotation: slope **S_j,ini** up to ⅔·M (EN 1993-1-8 elastic limit), then
                  straight to the stop point so that the secant there is **S_j = S_j,ini / 2**.
                * Sensors: D(x) = P·x²·(3a − x)/(6·E·I_b) + x·tan θ at D1 = {a:g}, D2 = {X_D2:g} and
                  D3 = {X_D3:g} mm.
                """)])]

    terms = " + ".join(f"1/{c['K']:,.2f}" for c in res["components"])
    steps = [
        h("Component stiffness"),
        table(COMP_COLS, component_rows(res)),
        h("Step-by-step"),
        md(f"""
        1. **Max deflection** (P = max load = {res['P_max'] / 1000:g} kN):
           δ_max = [P·a²·(3l − a)] / (6·E·I) =
           {res['P_max']:,.0f} × {a:g}² × (3 × {BEAM_LENGTH:g} − {a:g}) / (6 × {E:,.0f} × {inp.I_b:g})
           = **{res['delta_max']:.4f} mm**
        2. **Virtual test:** the load rises from 0 in {inc:g} kN steps and the D1 piston
           reading grows with it. When D1 reaches δ_max the test stops and the load is noted:
           **P_stop = {res['P_stop']:,.2f} N**
        3. **Moment** M = P_stop × a = {res['P_stop']:,.2f} × {a:g} = {res['M_max']:,.0f} N·mm =
           **{res['M_max'] / 1e6:.4f} kN·m**
        4. **K4 = F / θ_available** = {inp.F_kN:g} kN / {inp.theta_avail:g} rad =
           **{res['K4_kN_rad']:,.4f} kN/rad** (θ_available in radians, not converted to mm)
        5. **1/K1 + 1/K2 + 1/K3 + 1/K4 + 1/K5 + 1/K6** = {terms} = **{res['sum_inv_K']:.6g}**
           (K4 used as {res['K4_kN_rad'] * 1000:,.1f} N/rad)
        6. **Initial stiffness** S_j,ini = E × h² / (1/K1 + … + 1/K6) =
           {E:,.0f} × {res['h']:g}² / {res['sum_inv_K']:.6g} = {res['S_j_ini']:,.4g}
           → **{res['S_j_ini'] / 1e6:,.3f} kN·m/rad**
        7. **Secant stiffness** S_j = S_j,ini / 2 = **{res['S_j'] / 1e6:,.3f} kN·m/rad**
        8. **Check** 0.5·E·I_b / L_b = 0.5 × {E:,.0f} × {inp.I_b:g} / {inp.L_b:g} =
           {res['check_limit'] / 1e6:,.3f} kN·m/rad → **{'satisfied' if res['check_ok'] else 'not satisfied'}**
        """),
    ]

    P_kN = np.array(rec["P"]) / 1000
    M_kNm = np.array(rec["M"]) / 1e6
    s_cols = ["Load (kN)", "Moment (kN·m)", "D1 piston (mm)", "D2 (mm)", "D3 (mm)"]
    s_rows = [[round(float(p), 4), round(float(m), 6), round(d1, 4), round(d2, 4), round(d3, 4)]
              for p, m, d1, d2, d3 in zip(P_kN, M_kNm, rec["D1"], rec["D2"], rec["D3"])]
    data = [h("Sensor Data"), table(s_cols, s_rows)]

    r_cols = ["Component", "Formula", "Working", "K (N/mm; K4 in N/rad)", "1/K"]
    r_rows = ([["Client", "", client, "", ""],
               ["Upright / Beam / Connector", "", " · ".join(nm), "", ""],
               ["Steel", "", steel(inputs), "", ""]]
              + component_rows(res)
              + [[k, "", w, "", ik] for k, w, ik in [
                  ("Max load P (kN)", f"{res['P_max'] / 1000:g}", ""),
                  ("Max deflection δ_max (mm)", f"{res['delta_max']:.4f}", ""),
                  ("P_stop — load at max deflection (N)", f"{res['P_stop']:.2f}", ""),
                  ("Moment M = P_stop × a (kN·m)", f"{res['M_max'] / 1e6:.4f}", ""),
                  ("K4 = F / θ_available (kN/rad)", f"{res['K4_kN_rad']:.4f}", ""),
                  ("1/K1 + … + 1/K6", "", res["sum_inv_K"]),
                  ("h (mm)", f"{res['h']:g}", ""),
                  ("S_j,ini (kN·m/rad)", f"{res['S_j_ini'] / 1e6:.4f}", ""),
                  ("S_j (kN·m/rad)", f"{res['S_j'] / 1e6:.4f}", ""),
                  ("Check limit 0.5·E·I_b/L_b (kN·m/rad)", f"{res['check_limit'] / 1e6:.4f}", ""),
                  ("Check satisfied", str(res["check_ok"]), "")]])

    return {
        "tabs": [{"id": "summary", "title": "Summary", "blocks": head},
                 {"id": "graphs", "title": "Graphs", "blocks": graphs},
                 {"id": "steps", "title": "Step-by-step", "blocks": steps},
                 {"id": "data", "title": "Sensor data", "blocks": data}],
        "downloads": [download("Sensor readings (CSV)", "cbfem_sensor_readings.csv", s_cols, s_rows),
                      download("Results (CSV)", "cbfem_results.csv", r_cols, r_rows)],
    }
