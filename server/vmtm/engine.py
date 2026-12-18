"""One entry point per test type: compute -> (view, summary) and PDF report.

matplotlib's pyplot is not thread-safe and the server answers requests in parallel
threads, so everything that draws figures runs under PLOT_LOCK.
"""
import threading

from sqlalchemy import select
from sqlalchemy.orm import Session

import beam_report
import stub_report
from .models import SteelGrade
from .views import beam as beam_view
from .views import stub as stub_view

PLOT_LOCK = threading.RLock()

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
    if test_type == "beam":
        inp, res, inc = beam_view.compute(inputs)
        return {"inp": inp, "res": res, "inc": inc}, beam_view.summary(inp, res)
    inp, res, ecc, meta = stub_view.compute(inputs, test_type, _grade_lookup(db))
    return {"inp": inp, "res": res, "ecc": ecc, "meta": meta}, stub_view.summary(inp, res, ecc)


def view(test_type: str, inputs: dict, ctx) -> dict:
    with PLOT_LOCK:
        return _view(test_type, inputs, ctx)


def _view(test_type: str, inputs: dict, ctx) -> dict:
    if test_type == "beam":
        return beam_view.view(inputs, ctx["inp"], ctx["res"], ctx["inc"])
    return stub_view.view(inputs, ctx["inp"], ctx["res"], ctx["ecc"], ctx["meta"])


def pdf(test_type: str, inputs: dict, ctx, with_graph: bool, footer_line: str,
        date_text: str) -> bytes:
    with PLOT_LOCK:
        return _pdf(test_type, inputs, ctx, with_graph, footer_line, date_text)


def _pdf(test_type: str, inputs: dict, ctx, with_graph: bool, footer_line: str,
         date_text: str) -> bytes:
    if test_type == "beam":
        cfg = inputs.get("config") or {}
        up, bm, con = beam_view.names(inputs)
        info = {"client": inputs.get("client") or "", "upright": up, "beam": bm, "connector": con,
                "steel": beam_view.steel(inputs), "code": cfg.get("code") or "",
                "tests": cfg.get("tests")}
        return beam_report.build_report(ctx["inp"], ctx["res"], ctx["inc"], info,
                                        with_graph=with_graph, footer_line=footer_line,
                                        date_text=date_text)
    m = ctx["meta"]
    return stub_report.build_report(ctx["inp"], ctx["res"], inputs.get("client") or "",
                                    m["grade"], m["cg_mode"], m["inc"], ctx["ecc"],
                                    with_graph=with_graph, column=m["column"],
                                    footer_line=footer_line, date_text=date_text)
