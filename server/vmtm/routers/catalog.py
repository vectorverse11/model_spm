"""Read-only catalogue: sections, steel grades, effective length factors."""
import base64
import io
import json
from pathlib import Path

import matplotlib.pyplot as plt
from fastapi import APIRouter, Depends
from sqlalchemy import select
from sqlalchemy.orm import Session

import k_factor
from .. import config
from ..engine import PLOT_LOCK
from ..db import get_db
from ..models import Beam, Connector, SteelGrade, Upright
from ..security import current_user

router = APIRouter(prefix="/catalog", tags=["catalog"], dependencies=[Depends(current_user)])


def _rows(db, model, fields):
    return [{f: getattr(o, f) for f in ["id", *fields]}
            for o in db.scalars(select(model).order_by(model.id)).all()]


def grade_dict(g: SteelGrade) -> dict:
    return {"grade": g.grade, "tensile": g.tensile, "yLt20": g.y_lt20, "y20_40": g.y_20_40,
            "yGt40": g.y_gt40, "elongation": g.elongation, "bendLe25": g.bend_le25,
            "bendGt25": g.bend_gt25, "qualities": g.qualities, "chemical": g.chemical}


_K_PNG = None
_TOL = json.loads(Path(__file__).resolve().parents[1].joinpath("seed_data.json")
                  .read_text(encoding="utf-8"))


def _k_schematics():
    global _K_PNG
    with PLOT_LOCK:
        return _k_schematics_locked()


def _k_schematics_locked():
    global _K_PNG
    if _K_PNG is None:
        out = []
        for i in range(len(k_factor.END_CONDITIONS)):
            fig = k_factor.schematic(i)
            buf = io.BytesIO()
            fig.savefig(buf, format="png", dpi=110, transparent=True)
            plt.close(fig)
            out.append(base64.b64encode(buf.getvalue()).decode())
        _K_PNG = out
    return _K_PNG


@router.get("")
def catalog(db: Session = Depends(get_db)):
    pngs = _k_schematics()
    return {
        "version": config.APP_VERSION,
        "uprights": _rows(db, Upright, ["label", "type", "D", "W", "b", "t", "code"]),
        "beams": _rows(db, Beam, ["label", "type", "H", "W", "t", "code"]),
        "connectors": _rows(db, Connector, ["label", "type", "lips", "H", "D", "W", "t", "code"]),
        "grades": [grade_dict(g) for g in
                   db.scalars(select(SteelGrade).order_by(SteelGrade.sort)).all()],
        "tolerance_stiffened": _TOL["TOLERANCE_STIFFENED"],
        "tolerance_unstiffened": _TOL["TOLERANCE_UNSTIFFENED"],
        "k_factors": [{"index": i, "t1": c[0], "r1": c[1], "t2": c[2], "r2": c[3], "K": c[4],
                       "label": k_factor.label(i), "png": pngs[i]}
                      for i, c in enumerate(k_factor.END_CONDITIONS)],
    }
