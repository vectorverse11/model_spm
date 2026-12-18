import io
import re

import pytest
from pypdf import PdfReader

import k_factor
from cbfem import CBFEMInputs, run as cbfem_run
from stub import StubInputs, eccentric_test, run as stub_run
from vmtm import config

BEAM = dict(H=155.0, H_t=55.0, beam_depth=80.0, t_p=3.0, I_b=410438.0, L_b=400.0, L_h=155.0,
            I_u=378760.0, L_u=800.0, b_l=12.1, t_l=3.0, L_l=21.6, I_h=1.0e5, A_h=300.0,
            P_max_kN=3.86, F_kN=3.86, theta_avail=0.03634)
BEAM_IN = {**BEAM, "increment": 0.1,
           "config": {"upright": {"label": "Upright 90 x 1.4mm"}, "beam": {"label": "RFB 80 - 1.2mm"},
                      "connector": {"label": "3 Lip Connector"}, "grade": "E 250", "quality": "A",
                      "code": "ELLI_RFB80_PI0_3L", "tests": 1}}

STUB = dict(W=110, D=90, t=2, lip=20, pitch=60, n_web=2, d_web=10, n_fl=1, d_fl=8, c=300,
            cap_W=110, cap_t=30, base_W=110, base_t=10, gamma_M0=1.0, least_count=0.01)
STUB_IN = {**STUB, "grade": "Customize...", "fy": 350, "alternative": 1, "increment": 0.5,
           "cg_mode": "calc"}


def make_stub(column=False, K=None, alternative=1, fy=350, e_alt2=None, I_user=None, A_user=None):
    s = dict(STUB)
    cap_L = s["W"] + 2 * s["base_t"]
    return StubInputs(W=s["W"], D=s["D"], t=s["t"], lip=s["lip"], pitch=s["pitch"],
                      n_web=s["n_web"], d_web=s["d_web"], n_fl=s["n_fl"], d_fl=s["d_fl"], c=s["c"],
                      cap_L=cap_L, cap_W=s["cap_W"], cap_t=s["cap_t"], base_L=cap_L,
                      base_W=s["base_W"], base_t=s["base_t"], fy=fy, gamma_M0=s["gamma_M0"],
                      alternative=alternative, least_count=s["least_count"], e_alt2=e_alt2,
                      half_length=column, K_eff=K, I_user=I_user, A_user=A_user)


def test_catalog(client, auth):
    c = client.get("/catalog", headers=auth).json()
    assert len(c["uprights"]) == 2 and len(c["beams"]) == 2 and len(c["connectors"]) == 3
    assert len(c["grades"]) == 9 and c["grades"][0]["grade"] == "E 250"
    assert [k["K"] for k in c["k_factors"]] == [2.0, 2.0, 1.0, 1.2, 0.8, 0.65]
    assert c["k_factors"][5]["label"] == k_factor.label(5) and len(c["k_factors"][5]["png"]) > 1000
    assert len(c["tolerance_stiffened"]) == 3 and len(c["tolerance_unstiffened"]) == 3


def test_beam_calc_matches_engine(client, auth):
    r = client.post("/calc/beam", json={"inputs": BEAM_IN}, headers=auth)
    assert r.status_code == 200, r.text
    ref = cbfem_run(CBFEMInputs(**BEAM), 0.1)
    s = r.json()["summary"]
    assert s["S_j_ini_kNm_rad"] == round(ref["S_j_ini"] / 1e6, 6)
    assert s["P_stop_kN"] == round(ref["P_stop"] / 1000, 6)
    tabs = {t["id"]: t for t in r.json()["view"]["tabs"]}
    assert set(tabs) == {"summary", "graphs", "steps", "data"}
    text = str(tabs["summary"]["blocks"])
    assert f"{ref['S_j_ini'] / 1e6:,.3f} kN·m/rad" in text
    assert sum(b["t"] == "figure" for b in tabs["graphs"]["blocks"]) == 3
    assert len(r.json()["view"]["downloads"]) == 2


def test_missing_inputs(client, auth):
    r = client.post("/calc/beam", json={"inputs": {**BEAM_IN, "I_b": None, "L_l": 0}}, headers=auth)
    assert r.status_code == 422
    missing = r.json()["detail"]["missing"]
    assert "I_b — moment of inertia of beam, x-axis (mm⁴)" in missing
    assert "L_l — effective lip length (mm)" in missing and len(missing) == 2
    bad = client.post("/calc/beam", json={"inputs": {**BEAM_IN, "H_t": 100}}, headers=auth)
    assert bad.status_code == 422 and "H_b" in bad.json()["detail"]["message"]
    assert client.post("/calc/nope", json={"inputs": {}}, headers=auth).status_code == 404


@pytest.mark.parametrize("alt", [1, 2])
def test_stub_calc_matches_engine(client, auth, alt):
    body = {**STUB_IN, "alternative": alt, "e_alt2": 2.0 if alt == 2 else None}
    r = client.post("/calc/stub", json={"inputs": body}, headers=auth)
    assert r.status_code == 200, r.text
    ref = stub_run(make_stub(alternative=alt, e_alt2=2.0 if alt == 2 else None), 0.5)
    assert r.json()["summary"]["N_b_Rd_kN"] == round(ref["N_b_Rd"] / 1000, 6)
    assert f"{ref['N_b_Rd'] / 1000:.2f} kN" in str(r.json()["view"]["tabs"][0])


def test_stub_grade_gives_fy(client, auth):
    r = client.post("/calc/stub", json={"inputs": {**STUB_IN, "grade": "E 250", "fy": None}},
                    headers=auth)
    assert r.status_code == 200 and r.json()["summary"]["fy"] == 250


def test_column_calc_matches_engine(client, auth):
    body = {**STUB_IN, "k_index": 2, "ecc": 5.0, "ia_mode": "calc"}
    r = client.post("/calc/column", json={"inputs": body}, headers=auth)
    assert r.status_code == 200, r.text
    inp = make_stub(column=True, K=1.0)
    ref = stub_run(inp, 0.5)
    ecc = eccentric_test(inp, ref, 5.0, 0.5, K=1.0)
    s = r.json()["summary"]
    assert s["N_b_Rd_kN"] == round(ref["N_b_Rd"] / 1000, 6)
    assert s["N_ue_kN"] == round(ecc["N_ue"] / 1000, 6)
    # custom K and user I, A
    body2 = {**body, "k_index": -1, "K_custom": 0.7, "ia_mode": "user", "I_user": 2.0e5,
             "A_user": 500.0}
    r2 = client.post("/calc/column", json={"inputs": body2}, headers=auth)
    inp2 = make_stub(column=True, K=0.7, I_user=2.0e5, A_user=500.0)
    ref2 = stub_run(inp2, 0.5)
    assert r2.json()["summary"]["N_b_Rd_kN"] == round(ref2["N_b_Rd"] / 1000, 6)
    miss = client.post("/calc/column", json={"inputs": {**body2, "K_custom": None}}, headers=auth)
    assert miss.status_code == 422


def test_clients_tests_runs_reports(client, auth):
    c = client.post("/clients", json={"name": "  Acme   Racks  "}, headers=auth)
    assert c.status_code == 200 and c.json()["name"] == "Acme Racks"
    assert client.post("/clients", json={"name": "acme racks"}, headers=auth).status_code == 409
    cid = c.json()["id"]
    t1 = client.post("/tests", json={"client_id": cid, "test_type": "column"}, headers=auth).json()
    t2 = client.post("/tests", json={"client_id": cid, "test_type": "beam"}, headers=auth).json()
    assert re.fullmatch(r"P-\d{4}-0001", t1["project_no"])
    assert t2["project_no"].endswith("-0002")
    lst = client.get("/clients", params={"test_type": "column"}, headers=auth).json()
    assert [x for x in lst if x["id"] == cid][0]["tests"] == 1
    tests = client.get(f"/clients/{cid}/tests", params={"test_type": "column"}, headers=auth).json()
    assert [t["project_no"] for t in tests["tests"]] == [t1["project_no"]]

    body = {**STUB_IN, "k_index": 5, "ecc": 0.0, "ia_mode": "calc"}
    s1 = client.post(f"/tests/{t1['id']}/runs", json={"inputs": body}, headers=auth).json()
    assert s1["created"] and s1["run"]["revision"] == 1
    assert s1["run"]["software_version"] == config.APP_VERSION
    s1b = client.post(f"/tests/{t1['id']}/runs", json={"inputs": body}, headers=auth).json()
    assert not s1b["created"] and s1b["run"]["id"] == s1["run"]["id"]
    s2 = client.post(f"/tests/{t1['id']}/runs", json={"inputs": {**body, "ecc": 3.0}},
                     headers=auth).json()
    assert s2["created"] and s2["run"]["revision"] == 2

    run = client.get(f"/runs/{s1['run']['id']}", headers=auth).json()
    assert run["inputs"]["client"] == "Acme Racks" and run["inputs"]["k_index"] == 5

    rep = client.post(f"/runs/{s1['run']['id']}/reports", json={"with_graph": True}, headers=auth)
    assert rep.status_code == 200, rep.text
    rj = rep.json()
    assert re.fullmatch(r"R-\d{4}", rj["report_no"])
    assert re.fullmatch(rf"Report {rj['report_no']} · Project {t1['project_no']} · Software "
                        rf"v{re.escape(config.APP_VERSION)} · Generated \d\d-\d\d-\d{{4}} \d\d:\d\d "
                        r"by A\. Sharma", rj["footer"])
    pdf = client.get(f"/reports/{rj['id']}/pdf", headers=auth)
    assert pdf.content[:4] == b"%PDF" and pdf.headers["x-report-sha256"] == rj["sha256"]
    text = PdfReader(io.BytesIO(pdf.content)).pages[0].extract_text()
    assert rj["report_no"] in text and t1["project_no"] in text and "A. Sharma" in text

    # the stored result is reproduced exactly from the stored inputs
    again = client.post(f"/tests/{t1['id']}/runs", json={"inputs": run["inputs"]}, headers=auth)
    assert again.json()["run"]["summary"] == s1["run"]["summary"]

    # beam report
    sb = client.post(f"/tests/{t2['id']}/runs", json={"inputs": BEAM_IN}, headers=auth).json()
    rb = client.post(f"/runs/{sb['run']['id']}/reports", json={"with_graph": False},
                     headers=auth).json()
    assert int(rb["report_no"][2:]) == int(rj["report_no"][2:]) + 1
    pb = client.get(f"/reports/{rb['id']}/pdf", headers=auth).content
    tb = PdfReader(io.BytesIO(pb)).pages[0].extract_text()
    assert "Beam Stiffness Test Report" in tb and rb["report_no"] in tb

    detail = client.get(f"/tests/{t1['id']}", headers=auth).json()
    assert detail["revisions"] == 3 and len(detail["runs"][0]["reports"]) == 1


def test_old_version_run_is_not_reissued(client, auth, monkeypatch):
    c = client.post("/clients", json={"name": "Old Version Co"}, headers=auth).json()
    t = client.post("/tests", json={"client_id": c["id"], "test_type": "stub"}, headers=auth).json()
    s = client.post(f"/tests/{t['id']}/runs", json={"inputs": STUB_IN}, headers=auth).json()
    monkeypatch.setattr(config, "APP_VERSION", "9.9.9")
    r = client.post(f"/runs/{s['run']['id']}/reports", json={"with_graph": True}, headers=auth)
    assert r.status_code == 409 and "v9.9.9" in r.json()["detail"]
    assert client.get(f"/runs/{s['run']['id']}", headers=auth).json()["same_version"] is False
