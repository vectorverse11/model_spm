"""Virtual stub column test — section properties against textbook formulas."""
import pytest

from stub import E, StubInputs, gross_properties, rho_of, run

BASE = dict(pitch=60, n_web=0, d_web=0, n_fl=0, d_fl=0, c=300, cap_L=130, cap_W=110, cap_t=30,
            base_L=130, base_W=110, base_t=10, fy=350, gamma_M0=1.0, alternative=1,
            least_count=0.01)


def inp(**over):
    return StubInputs(**{**dict(W=110, D=90, t=2, lip=20, n_web=2, d_web=10, n_fl=1, d_fl=8),
                         **{k: v for k, v in BASE.items() if k not in ("n_web", "d_web",
                                                                       "n_fl", "d_fl")},
                         **over})


def channel():
    # plain channel, centreline web h = 100, flange b = 50, t = 2
    return StubInputs(W=102, D=51, t=2, lip=0, **BASE)


def test_channel_properties_match_textbook():
    g = gross_properties(channel())
    h, b, t = 100, 50, 2
    assert g["A"] == pytest.approx(t * (h + 2 * b))
    assert g["Ix"] == pytest.approx(t * h**3 / 12 + 2 * b * t * (h / 2) ** 2)
    assert g["Iw"] == pytest.approx(t * b**3 * h**2 * (3 * b + 2 * h) / (12 * (6 * b + h)))
    assert g["xs"] + g["xc"] == pytest.approx(-3 * b**2 / (h + 6 * b))   # shear centre


def test_effective_width_formula():
    rho, lam = rho_of(108, 2, 4.0, True, 350, 350)
    assert lam == pytest.approx((108 / 2) / (28.4 * (235 / 350) ** 0.5 * 2))
    assert rho == pytest.approx((lam - 0.22) / lam**2)


def test_virtual_test_runs_to_failure():
    r = run(inp(), 1.0)
    rows = r["rows"]
    assert rows[0]["N"] == 0 and rows[-1]["N"] == pytest.approx(r["N_u"])
    assert all(b["dial"] >= a["dial"] for a, b in zip(rows, rows[1:]))
    assert r["A_net"] < r["gross"]["A"] and r["eff"]["A_eff"] <= r["A_net"]
    assert r["A_eff_test"] == pytest.approx(r["R_k"] / 350)                # lambda <= 0.2
    assert 0 < r["N_proof"] <= r["N_u"]
    assert rows[-1]["delta"] == pytest.approx(r["N_u"] * 300 / (E * rows[-1]["A_eff"]))


def test_alternative_2_is_concentric_and_not_lower():
    r1, r2 = run(inp(alternative=1), 1.0), run(inp(alternative=2), 1.0)
    assert r2["e"] == 0 and r2["N_u"] >= r1["N_u"]
    assert r1["cr"]["L_F"] == 380 and r2["cr"]["L_F"] == r2["cr"]["L_T"] == 300


def test_bad_holes_rejected():
    with pytest.raises(ValueError):
        run(inp(n_web=20, d_web=10), 1.0)


def test_plate_projection_checked_along_web_only():
    chk = {c["Criterion"]: c for c in run(inp(cap_L=130, cap_W=100, base_L=130, base_W=100),
                                          1.0)["checks"]}
    row = next(v for k, v in chk.items() if k.startswith("Plates project"))
    assert row["OK"]                                     # (130 − 110)/2 = 10 ≥ 10
    row = next(v for k, v in {c["Criterion"]: c for c in run(inp(cap_L=120), 1.0)["checks"]}
               .items() if k.startswith("Plates project"))
    assert not row["OK"]                                 # (120 − 110)/2 = 5 < 10


def test_area_adjusted_when_slenderness_exceeds_0_2():
    r = run(inp(alternative=2, c=1500), 1.0)
    assert r["cr"]["L_F"] == r["cr"]["L_T"] == 1500                # full length for Alt 2
    assert r["lambda_bar"] > 0.2 and r["chi"] < 1
    assert r["A_eff_test"] > r["R_k"] / 350                         # area adjusted
    assert r["A_eff_test"] == pytest.approx(r["eff"]["A_eff"], rel=1e-6)
    assert r["N_b_Rd"] == pytest.approx(r["R_k"] / 1.0)             # N_b,Rd = R_k / γ_M0


def test_custom_cg_moves_alt1_load_position():
    r0 = run(inp(alternative=1), 1.0)
    r1 = run(inp(alternative=1, cg_x=40.0), 1.0)
    assert r0["x_cg"] == pytest.approx(r0["x_gross"]) and not r0["cg_custom"]
    assert r1["x_cg"] == 40.0 and r1["cg_custom"] and r1["N_u"] != r0["N_u"]


def test_lipped_channel_cg_closed_form():
    from stub import gross_properties
    g = gross_properties(inp())
    bw, bf, bl = 108, 88, 19
    assert g["xc"] == pytest.approx(bf * (bf + 2 * bl) / (bw + 2 * bf + 2 * bl))


def test_eccentric_curve_secant_formula():
    from math import cos, pi, sqrt
    from stub import eccentric_test
    i = inp(alternative=2)
    r = run(i, 1.0)
    ec = eccentric_test(i, r, 5.0, 1.0)
    assert 0 < ec["N_ue"] < r["N_u"]
    last = ec["rows"][-1]
    assert last["w"] == pytest.approx(5.0 * (1 / cos(pi / 2 * sqrt(last["N"] / ec["N_cr"])) - 1))
    U = ec["N_ue"] / ec["N_c"] + last["M"] / (ec["W_eff"] * 350)
    assert U == pytest.approx(1.0, rel=1e-6)
    assert eccentric_test(i, r, 0.0, 1.0)["N_ue"] == pytest.approx(r["N_u"])


def test_grade_yield_by_thickness():
    import catalog
    assert catalog.grade_yield("E 350", 2.0) == 350
    assert catalog.grade_yield("E 350", 25.0) == 330
    assert list(catalog.STEEL_GRADES)[-1] == "E 650"


def test_pdf_report_with_and_without_graph():
    from stub import eccentric_test
    from stub_report import build_report
    i = inp(alternative=2)
    r = run(i, 1.0)
    ec = eccentric_test(i, r, 5.0, 1.0)
    a = build_report(i, r, "Client", "E 350", "Standard formula", 1.0, ec, with_graph=True)
    b = build_report(i, r, "Client", "E 350", "Standard formula", 1.0, None, with_graph=False)
    assert a[:4] == b[:4] == b"%PDF" and len(a) > len(b)


def test_column_buckling_half_length():
    from stub_report import build_report
    s = run(inp(alternative=2, c=1200), 5.0)
    c = run(inp(alternative=2, c=1200, half_length=True), 5.0)
    assert c["b"] == 1200 + 2 * 30 + 2 * 10                      # L = L1 + 2a + 2b
    assert s["cr"]["L_F"] == 1200 and c["cr"]["L_F"] == c["cr"]["L_T"] == 640   # L/2
    assert c["N_u"] > s["N_u"]                                   # shorter buckling length
    a1 = run(inp(alternative=1, c=1200, half_length=True), 5.0)
    assert a1["cr"]["L_F"] == 1280 and a1["cr"]["L_T"] == 640    # Alt 1: L, L/2
    pdf = build_report(inp(c=1200, half_length=True), c, "X", "E 350", "Standard formula", 5.0,
                       column=True)
    assert pdf[:4] == b"%PDF"


def test_column_eccentric_uses_euler_with_K():
    from math import pi, sqrt
    from stub import eccentric_test
    i = inp(alternative=2, c=1029, half_length=True)
    r = run(i, 5.0)
    ec = eccentric_test(i, r, 5.0, 5.0, K=0.5)
    eu = ec["euler"]
    rad = sqrt(r["gross"]["Iy"] / r["gross"]["A"])
    assert eu["L"] == r["b"] and eu["r"] == pytest.approx(rad)
    assert eu["sigma_cr"] == pytest.approx(pi**2 * E / (0.5 * r["b"] / rad) ** 2)
    assert ec["N_cr"] == pytest.approx(eu["sigma_cr"] * r["gross"]["A"])
    assert ec["N_ue"] < min(r["N_u"], eu["P_cr"])
    k1 = eccentric_test(i, r, 5.0, 5.0, K=1.0)                    # longer → lower load
    assert k1["N_ue"] < ec["N_ue"]


def test_eccentric_effect_at_N_b_Rd():
    from math import cos, pi, sqrt
    from stub import eccentric_test
    i = inp(alternative=2, c=1029, half_length=True)
    r = run(i, 5.0)
    ec = eccentric_test(i, r, 5.0, 5.0, K=0.5)
    nb, Nb = ec["at_Nb"], r["N_b_Rd"]
    amp = 1 / cos(pi / 2 * sqrt(Nb / ec["N_cr"]))
    assert nb["amp"] == pytest.approx(amp)
    assert nb["w"] == pytest.approx(5.0 * (amp - 1))
    assert nb["M_max"] == pytest.approx(Nb * (5.0 + nb["w"]))
    assert nb["U"] == pytest.approx(Nb / ec["N_c"] + nb["M_max"] / (ec["W_eff"] * 350))
    assert ec["N_ue_d"] == pytest.approx(ec["N_ue"] / i.gamma_M0)
    assert eccentric_test(i, r, 0.0, 5.0, K=0.5)["at_Nb"]["M_max"] == 0


def test_alt2_user_eccentricity_reduces_failure_load():
    r0 = run(inp(alternative=2), 1.0)
    assert r0["e"] == 0 and r0["N_u"] == pytest.approx(r0["N_c"])
    r = run(inp(alternative=2, e_alt2=4.0), 1.0)
    expect = 1 / (1 / r["N_c"] + 4.0 / (r["eff"]["W_eff"] * 350))
    assert r["e"] == 4.0 and r["N_u"] == pytest.approx(expect) and r["N_u"] < r0["N_u"]


def test_alt2_cg_does_not_change_result_when_e_is_given():
    a = run(inp(alternative=2, e_alt2=3.0), 1.0)
    b = run(inp(alternative=2, e_alt2=3.0, cg_x=25.0), 1.0)
    assert a["N_u"] == pytest.approx(b["N_u"]) and b["x_cg"] == 25.0


def test_effective_length_factor_table():
    import k_factor
    K = [k_factor.k_value(i) for i in range(len(k_factor.END_CONDITIONS))]
    assert K == [2.0, 2.0, 1.0, 1.2, 0.8, 0.65]                      # IS 800 Table 11
    assert k_factor.label(5) == "Restrained, Restrained   —   Restrained, Restrained"
    assert k_factor.schematic(0) is not None


def test_column_K_sets_buckling_length_and_N_b_Rd():
    i_half = inp(alternative=2, c=1029, half_length=True)
    i_k05 = inp(alternative=2, c=1029, half_length=True, K_eff=0.5)
    i_k10 = inp(alternative=2, c=1029, half_length=True, K_eff=1.0)
    r_half, r05, r10 = run(i_half, 5.0), run(i_k05, 5.0), run(i_k10, 5.0)
    L = r05["b"]
    assert r05["cr"]["L_F"] == r05["cr"]["L_T"] == pytest.approx(0.5 * L)
    assert r05["N_b_Rd"] == pytest.approx(r_half["N_b_Rd"])          # K = 0.5 ≡ old L/2 rule
    assert r10["cr"]["L_F"] == pytest.approx(L) and r10["N_b_Rd"] < r05["N_b_Rd"]
    r1 = run(inp(alternative=1, c=1029, half_length=True, K_eff=0.65), 5.0)
    assert r1["cr"]["L_F"] == r1["cr"]["L_T"] == pytest.approx(0.65 * L)


def test_euler_sigma_cr_from_user_I_and_A():
    from math import pi, sqrt
    from stub import eccentric_test
    i = inp(alternative=2, c=1029, half_length=True, K_eff=0.65)
    r = run(i, 5.0)
    ec = eccentric_test(i, r, 0.0, 5.0, K=0.65, I_user=500000.0, A_user=600.0)
    eu = ec["euler"]
    rad = sqrt(500000.0 / 600.0)
    assert eu["user"] and eu["r"] == pytest.approx(rad)
    assert eu["sigma_cr"] == pytest.approx(pi**2 * E / (0.65 * r["b"] / rad) ** 2)
    assert eu["P_cr"] == pytest.approx(eu["sigma_cr"] * 600.0)
    assert not eccentric_test(i, r, 0.0, 5.0, K=0.65)["euler"]["user"]


def test_user_I_and_A_change_N_cr_and_N_b_Rd():
    from math import pi
    base = dict(alternative=2, c=1029, half_length=True, K_eff=1.0)
    r0 = run(inp(**base), 5.0)
    g = r0["gross"]
    same = run(inp(**base, I_user=g["Iy"], A_user=g["A"]), 5.0)      # same values → same result
    assert same["N_b_Rd"] == pytest.approx(r0["N_b_Rd"])
    r = run(inp(**base, I_user=0.2 * g["Iy"], A_user=g["A"]), 5.0)     # flexural now governs
    cr = r["cr"]
    assert cr["user_IA"] and cr["N_cr_y"] == pytest.approx(pi**2 * E * 0.2 * g["Iy"] / cr["L_F"]**2)
    assert cr["i0_sq"] == pytest.approx((g["Ix"] + 0.2 * g["Iy"]) / g["A"] + g["x0"]**2)
    assert cr["N_cr"] == pytest.approx(cr["N_cr_y"]) and r["N_b_Rd"] < r0["N_b_Rd"]
