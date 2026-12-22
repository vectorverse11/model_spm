"""One entry point per test type: compute -> (view, summary) and PDF report.

matplotlib's pyplot is not thread-safe and the server answers requests in parallel
threads, so everything that draws figures runs under PLOT_LOCK.

Material constants: the engines read E, ν and G = E / [2(1 + ν)] from module constants.
inputs["material"] = {"E": ..., "nu": ...} (from Material Setup, saved with every run)
replaces them for the duration of one calculation, view or report; this also runs under
PLOT_LOCK, so two requests never see each other's values.
"""
import contextlib
import threading

from sqlalchemy import select
from sqlalchemy.orm import Session

import beam_report
import cbfem
import stub
import stub_report
from .models import SteelGrade
from .views import beam as beam_view
from .views import stub as stub_view
from .views.common import InputError

PLOT_LOCK = threading.RLock()

E_DEFAULT, NU_DEFAULT = 210000.0, 0.3

# modules holding their own reference to E / NU / G
_E_HOLDERS = [cbfem, stub, beam_report, stub_report, beam_view, stub_view]


def material_constants(inputs: dict):
    """(E, ν, G) for these inputs; the standard steel values when none were saved."""
    m = inputs.get("material") or {}
    E, nu = m.get("E", E_DEFAULT), m.get("nu", NU_DEFAULT)
    try:
        E, nu = float(E), float(nu)
    except (TypeError, ValueError):
        raise InputError("Enter a number for the modulus of elasticity E and Poisson's ratio ν "
                         "(Material Setup).", ["Modulus of elasticity E", "Poisson's ratio ν"])
    if not (E > 0):
        raise InputError("The modulus of elasticity E must be greater than 0 (Material Setup).",
                         ["Modulus of elasticity E"])
    if not (0 <= nu < 0.5):
        raise InputError("Poisson's ratio ν must be at least 0 and less than 0.5 (Material Setup).",
                         ["Poisson's ratio ν"])
    return E, nu, E / (2.0 * (1.0 + nu))


@contextlib.contextmanager
def material(inputs: dict):
    E, nu, G = material_constants(inputs)
    with PLOT_LOCK:
        saved = [(mod, {k: getattr(mod, k) for k in ("E", "NU", "G") if hasattr(mod, k)})
                 for mod in _E_HOLDERS]
        try:
            for mod, old in saved:
                for k in old:
                    setattr(mod, k, {"E": E, "NU": nu, "G": G}[k])
            yield E, nu, G
        finally:
            for mod, old in saved:
                for k, v in old.items():
                    setattr(mod, k, v)


TEST_TYPES = {"beam": "Beam Stiffness Test", "stub": "Stub Column Test",
              "column": "Column Buckling Test"}


def _grade_lookup(db: Session):
    def look(name):
        g = db.scalar(select(SteelGrade).where(SteelGrade.grade == name))
        return None if g is None else {"y_lt20": g.y_lt20, "y_20_40": g.y_20_40,
                                       "y_gt40": g.y_gt40}
    return look


def compute(db: Session, test_type: str, inputs: dict):
    """Returns (ctx, summary). Raises views.common.InputError on bad inputs."""
    with material(inputs):
        return _compute(db, test_type, inputs)


def _compute(db: Session, test_type: str, inputs: dict):
    if test_type == "beam":
        inp, res, inc = beam_view.compute(inputs)
        return {"inp": inp, "res": res, "inc": inc}, beam_view.summary(inp, res)
    inp, res, ecc, meta = stub_view.compute(inputs, test_type, _grade_lookup(db))
    return {"inp": inp, "res": res, "ecc": ecc, "meta": meta}, stub_view.summary(inp, res, ecc)


def view(test_type: str, inputs: dict, ctx) -> dict:
    with material(inputs):
        return _view(test_type, inputs, ctx)


def _view(test_type: str, inputs: dict, ctx) -> dict:
    if test_type == "beam":
        return beam_view.view(inputs, ctx["inp"], ctx["res"], ctx["inc"])
    return stub_view.view(inputs, ctx["inp"], ctx["res"], ctx["ecc"], ctx["meta"])


def pdf(test_type: str, inputs: dict, ctx, kind: str, footer_line: str, date_text: str,
        project_no: str = "") -> bytes:
    """kind: internal | external. Both reports carry the graphs."""
    with material(inputs):
        return _pdf(test_type, inputs, ctx, kind, footer_line, date_text, project_no)


def _n(v) -> str:
    try:
        x = float(v)
    except (TypeError, ValueError):
        return "?"
    return f"{x:g}"


def assembly_line(cfg: dict) -> str:
    """Upright W×D×b×t * Beam H×W×t * Hook connector H×D×W×t (as on the configuration page)."""
    u, b, c = cfg.get("upright") or {}, cfg.get("beam") or {}, cfg.get("connector") or {}
    return (f"{_n(u.get('W'))}×{_n(u.get('D'))}×{_n(u.get('b'))}×{_n(u.get('t'))} * "
            f"{_n(b.get('H'))}×{_n(b.get('W'))}×{_n(b.get('t'))} * "
            f"{_n(c.get('H'))}×{_n(c.get('D'))}×{_n(c.get('W'))}×{_n(c.get('t'))}")


ASSEMBLY_LEGEND = "Upright W×D×b×t * Beam H×W×t * Hook connector H×D×W×t (mm)"


def _pdf(test_type: str, inputs: dict, ctx, kind: str, footer_line: str, date_text: str,
         project_no: str) -> bytes:
    if test_type == "beam":
        cfg = inputs.get("config") or {}
        up, bm, con = beam_view.names(inputs)
        info = {"client": inputs.get("client") or "", "upright": up, "beam": bm, "connector": con,
                "steel": beam_view.steel(inputs), "code": cfg.get("code") or "",
                "tests": cfg.get("tests")}
        if cfg.get("upright") and cfg.get("beam") and cfg.get("connector"):
            info["dims"], info["dims_legend"] = assembly_line(cfg), ASSEMBLY_LEGEND
        return beam_report.build_report(ctx["inp"], ctx["res"], ctx["inc"], info,
                                        with_graph=True, footer_line=footer_line,
                                        date_text=date_text, kind=kind, project_no=project_no)
    m = ctx["meta"]
    return stub_report.build_report(ctx["inp"], ctx["res"], inputs.get("client") or "",
                                    m["grade"], m["cg_mode"], m["inc"], ctx["ecc"],
                                    with_graph=True, column=m["column"],
                                    footer_line=footer_line, date_text=date_text, kind=kind,
                                    project_no=project_no)
