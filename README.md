# Virtual SPM — Component-Method Beam Stiffness Tester

A software-only tool for the beam-end hook-connector joint used in steel storage
racking: **upright + beam + hook connector**. It follows the COP-style component
analysis. Each component's stiffness is calculated from its own formula, and the
components are then assembled into the joint stiffness.

The app is the **CBFEM Virtual Test**. It calculates the max deflection δ_max
from the max load P, then raises the load in steps until it reaches the max load P,
where the test stops. It calculates K4 = F / (θ_available × H_b), the **initial stiffness S_j,ini**
and the **secant stiffness S_j**, and generates the curves and CSV. It works for any
hook connector (3, 4 or 5 lips). The sections, component properties and max load are
all entered by the user.

## VMTM web app (NAS + Synology VPN)
The three tests are also available as the **VMTM web app**. It runs on the office Synology NAS, and staff
open it in a browser on Windows PCs, iPads and Android tablets, in the office or outside it, over the
NAS's own free VPN (Synology VPN Server with OpenVPN). It has:
- staff-only accounts managed by an administrator
- password set-up and reset by 6-digit code
- clients and saved test revisions in PostgreSQL
- Internal and External PDF reports that record the project, report number, software version, time and
  author

| Folder | Purpose |
|---|---|
| `desktop/` | The screens (React): material set-up, test selection, client (new / existing), inputs and results, Staff page. Built into the server image; can also be packaged as a Windows app (Electron) |
| `server/` | Server (FastAPI): serves the screens, runs the engines in this folder, stores staff, clients, tests, revisions and reports (PostgreSQL) |
| `deploy/` | Docker Compose project for the NAS, settings template and nightly backup script |
| `beam_report.py` | PDF report of the Beam Stiffness (CBFEM) test |
| `VERSION` | Software version printed on every report |

Step-by-step installation on the NAS, VPN, first administrator, staff, security and backups:
**[docs/NAS_SETUP_GUIDE.md](docs/NAS_SETUP_GUIDE.md)** (click by click, for first-timers) and
**[docs/DEPLOYMENT.md](docs/DEPLOYMENT.md)** (technical reference).

### Quick start on one Windows PC
Install Python and Node.js (LTS) once, then double-click **`start_vmtm.bat`** in this folder.
The first run creates `.venv`, installs the packages and builds the screens (a few minutes);
later runs take a few seconds. VMTM opens in the web browser at http://localhost:8000 — keep
the black window open while you use it and close it to stop. The data is kept in `vmtm_dev.db`
in this folder: copy that file when you move to a newer download to keep logins and tests.

## Install / Run
Requires Python 3.10 or newer.
```bash
python -m pip install -r requirements.txt
python -m streamlit run app.py      # opens http://localhost:8501
```
Optional checks: `python -m pip install pytest`, then `python -m pytest -q tests`.

## Files
| File | Purpose |
|---|---|
| `app.py` | Entry point (two pages: CBFEM Virtual Test, Stub Column Test) |
| `stub_page.py` | Stub Column Test page (inputs, results, graphs, CSV) |
| `stub_ui.py` | Shared page body for the Stub Column Test and the Column Buckling Test |
| `column_page.py` | Column Buckling Test page |
| `stub_report.py` | Section diagram, axial graph and the PDF report (with / without graph) |
| `stub.py` | Stub column engine: section properties, effective widths, buckling, virtual test |
| `fsm.py` | Finite strip method (CUFSM formulation) for local / distortional buckling (Alternative 3) |
| `stiffness_page.py` | CBFEM Virtual Test page (inputs, results, curves, CSV) |
| `cbfem.py` | Formulae and the virtual test engine |
| `catalog.py` | "Select from list" sections and the IS 2062 : 2011 tables (add entries here) |
| `assets/` | Section drawings shown on the upright, beam and connector cards |
| `tests/` | Checks against hand calculations and textbook formulas |

## CBFEM Virtual Test
Fixed values: E = 210000 N/mm², G = 80769 N/mm², ν = 0.3. Rig: a = 400 mm (load point / D1 piston), l = 500 mm (beam length), D2 = 40 mm, D3 = 140 mm.

**Inputs (from the user):**
* Client name
* Sections, picked with **Select from list** or entered with **Customize**:
  * Upright: D, W, B, T
  * Beam: H, W, T, type
  * Hook connector: no. of lips, H, D, W, T
* Material: IS 2062 : 2011 grade and quality, with the mechanical and chemical tables shown
* Geometry for CBFEM, all entered by the user: H (= h), t_p, beam depth and H_t
* Component properties: I_b, L_b, I_h, L_h, A_h, I_u, L_u, b_l, t_l, L_l
* **P, the max load (kN)**. The test stops at this load; also used for δ_max.
* **C4:** F (kN) and θ_available (rad) for K4 = F / (θ_available × H_b)
* Load increment per step (kN), entered by the user

**Calculated by the virtual machine:** δ_max, D1 at the max load, the moment M = P × a, K4, S_j,ini and S_j.

**1 – Test stop at the max load, and max deflection**
```
δ_max = [P·a²·(3l − a)] / (6·E·I)      P = max load, a = 400 mm, l = 500 mm, I = I_b
```
The load rises from 0 kN in steps and the test **stops at the max load P**. δ_max is the beam deflection at the max load.

**2 – Component stiffness (all in N/mm)**
| | Component | Formula |
|---|---|---|
| C1 | Beam local deformation | `K1 = 3·E·I_b / L_b³` |
| C2 | Hook bending | `K2 = 3·E·I_h / L_h³` |
| C3 | Hook shear | `K3 = G·A_h / L_h` |
| C4 | Hook–upright bearing | `K4 = F / (θ_available × H_b)` in **N/mm**. F (kN) and θ_available (rad) are entered by the user; the bearing deflection is δ = θ_available × H_b (mm). |
| C5 | Upright local deformation | `K5 = 3·E·I_u / L_u³` |
| C6 | Upright lip deformation | `K6 = E·b_l·t_l³ / (4·L_l³)` |

Here `H_b = H − (H_t + beam depth)`.

**3 – Joint stiffness (as in the CBFEM formula sheet)**
```
S_j,ini = E·h² / (1/K1 + 1/K2 + 1/K3 + 1/K4 + 1/K5 + 1/K6)      h = total hook-connector height
S_j     = S_j,ini / 2
Check:    S_j,ini > 0.5·E·I_b / L_b
```

**4 – Virtual test and curves**
* M = P·a at each step.
* M–θ: the slope is S_j,ini up to ⅔·M_max (EN 1993-1-8). The curve then runs straight to the stop point, so the secant there is S_j.
* Sensors: D(x) = P·x²·(3a − x)/(6·E·I_b) + x·tan θ at D1 = 400 mm, D2 = 40 mm and D3 = 140 mm.
* The test stops when the load reaches the max load P.

**Outputs:**
* δ_max, D1 at the max load, moment M = P × a, K4, S_j,ini, S_j and the check, each with its formula and the numbers used
* Graphs: Load vs Displacement, Moment vs Rotation, Load vs Step
* Step-by-step working
* Sensor CSV (Load, Moment, D1, D2, D3) and a results CSV

## Stub Column Test (EN 15512 Annex A.2.1)
A virtual compression test of a short perforated upright (lipped channel; lip = 0 for a plain
channel). Method: **Effective Width Method** (EN 1993-1-3 / EN 1993-1-5 §4.4) for local
buckling and perforations, with EN 1993-1-1 §6.3.1 / EN 1993-1-3 §6.2.3 for buckling of the stub.

**Inputs (all from the user):**
* Specimen: W, D, t, lip length, length c
* Centre of Gravity: calculated with the standard formula y_CG = b_f(b_f + 2b_l)/(b_w + 2b_f + 2b_l), or a user value
* Grade designation (IS 2062 E 250 … E 650, f_y filled automatically from the thickness band) or Customize (f_y typed)
* Optional eccentricity e (mm from the CG) for the eccentric load curve
* Perforations: pitch, and the number and width of holes across the web and across each flange
* Cap plate (a) and base plate (b): width and thickness. Cap Depth = Base Depth = W + 2 × base thickness (calculated)
* f_y and γ_M0
* Test arrangement (Alternative 1 or 2), dial least count (mm/div), load increment (kN)

**Steps:**
1. Specimen checks: c ≥ 3 × greatest flat width, ≥ 5 pitches, pitch 50–70 mm, cap and base plates project ≥ 10 mm per side along the web ((plate length − W)/2), cap plate ≥ 30 mm.
2. Section properties: A_g, A_net, centroids, I, J, I_w and the shear centre (centreline model).
3. Effective widths: λ_p = (b/t)/(28.4·ε·√k_σ), with ρ = (λ_p − 0.22)/λ_p² for internal plates and (λ_p − 0.188)/λ_p² for outstands. Holes are removed where they overlap the effective strips.
4. Buckling: the lengths depend on the arrangement.
   * Alternative 1: L_F = b = c + 2(cap t + base t) and L_T = c/2.
   * Alternative 2: L_F = L_T = c (full cold-formed length).
   * Then λ̄ = √(A_eff·f_y/N_cr) and χ from curve b.
5. Failure load:
   * Alternative 1: N_u = 1/(1/(χ·A_eff·f_y) + |e|/(W_eff·f_y)). The load position is swept between the gross and net centroids for the maximum.
   * Alternative 2: eccentricity e is entered by the user (default 0 = concentric);
     N_u = 1 / (1/(χ·A_eff·f_y) + |e| / (W_eff·f_y)). The CG only sets the reported load line.
   * Alternative 3 (CUFSM + DSM): the finite strip signature curve gives σ_crl (first minimum) and σ_crd (next minimum). The Direct Strength Method (AISI S100, members with holes) then gives P_ne (global, L = c), P_nl (local) and optionally P_nd (distortional), all capped at A_net·f_y. N_u = P_nl, or min(P_nl, P_nd) if distortional is ticked.
6. Load–dial curve: σ = N/A_eff(σ), δ = N·c/(E·A_eff(σ)), and dial = δ / least count. The proof load is the load at the first local buckling.
7. Results: R_k, A_eff = R_k/f_y (adjusted if λ̄ > 0.2), N_b,Rd = R_k/γ_M0 (highlighted), Q = A_eff/A_g, a readings table and CSV.
9. PDF report: heading, client, profile diagram, input table and result table (R_k, N_b,Rd), with or without the axial load–displacement graph.
8. Graphs: Axial Load vs Axial Displacement (δ) beside the section diagram with the y–z axes and CG; Eccentric Load vs Displacement, where mid-height w = e·[sec(π/2·√(N/N_cr)) − 1] and failure is at N/N_c + N·e·sec(…)/(W_eff·f_y) = 1.

## Column Buckling Test
Same page, engine and report as the Stub Column Test (`column_page.py` → `stub_ui.render("column")`), with two differences:
* Length input **L1** (upright between the plates); **L = L1 + 2·a + 2·b** (a = cap plate thickness, b = base plate thickness) is calculated and shown.
* Buckling lengths: Alternatives 2 and 3 flexural = torsional = **L/2**; Alternative 1 flexural = L, torsional = L/2.
* Eccentric load (Column Buckling Test): Euler equation σ_cr = P_cr/A = π²E/(K·L/r)², r = √(I/A), with the effective length factor K (input, 0.5 = L/2); P_cr limits and amplifies the eccentric load.
* Both test pages start with eccentricity e = 0 (the eccentric curve then equals the concentric case).
