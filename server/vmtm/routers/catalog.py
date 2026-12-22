"""Catalogue: sections, steel grades, effective length factors.

Sections can be added from the beam test's Customize mode (when its run is saved) and
removed from the list; saved runs keep their own copy of the dimensions, so removing a
section never changes an old result."""
import base64
import io
import json
from pathlib import Path

import matplotlib.pyplot as plt
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import func, select
from sqlalchemy.orm import Session

import k_factor
from .. import config
from ..engine import PLOT_LOCK
from ..db import get_db
from ..models import Beam, Connector, SteelGrade, Upright
from ..seed import SECTIONS, find_same
from ..security import current_user

router = APIRouter(prefix="/catalog", tags=["catalog"], dependencies=[Depends(current_user)])


def _rows(db, model, fields):
    return [{f: getattr(o, f) for f in ["id", *fields]}
            for o in db.scalars(select(model).order_by(model.id)).all()]


def grade_dict(g: SteelGrade) -> dict:
    return {"grade": g.grade, "code": g.code or "IS", "tensile": g.tensile, "yLt20": g.y_lt20, "y20_40": g.y_20_40,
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


# ------------------------------------------------------------------ add / remove sections

def _pos(v):
    try:
        x = float(v)
    except (TypeError, ValueError):
        return None
    return x if x > 0 else None


def _unique_label(db, model, label: str, extra: str) -> str:
    taken = lambda lb: db.scalar(select(model).where(model.label == lb)) is not None  # noqa: E731
    if not taken(label):
        return label
    if extra and not taken(f"{label} {extra}"):
        return f"{label} {extra}"
    n = 2
    while taken(f"{label} {extra} #{n}".replace("  ", " ")):
        n += 1
    return f"{label} {extra} #{n}".replace("  ", " ")


def section_rows(cfg: dict) -> dict:
    """Catalogue rows from a Customize configuration; parts with missing values are left out."""
    out = {}
    u, b, c = cfg.get("upright") or {}, cfg.get("beam") or {}, cfg.get("connector") or {}
    ud = {k: _pos(u.get(k)) for k in ("D", "W", "b", "t")}
    ucode = str(u.get("code") or "").strip()
    if all(ud.values()) and ucode:
        typ = f"{ud['W']:g} x {ud['t']:g}"
        out["uprights"] = {"type": typ, **ud, "code": ucode, "label": f"Upright {typ}mm ({ucode})",
                           "extra": f"[D {ud['D']:g}, b {ud['b']:g}]"}
    bd = {k: _pos(b.get(k)) for k in ("H", "W", "t")}
    btype, bcode = str(b.get("type") or "").strip(), str(b.get("code") or "").strip()
    if all(bd.values()) and btype and bcode:
        out["beams"] = {"type": btype, **bd, "code": bcode, "label": f"{btype} - {bd['t']:g}mm",
                        "extra": f"({bcode}, W {bd['W']:g})"}
    cd = {k: _pos(c.get(k)) for k in ("H", "D", "W", "t")}
    lips = _pos(c.get("lips"))
    if all(cd.values()) and lips and float(lips).is_integer():
        n = int(lips)
        out["connectors"] = {"type": f"{n} lip Connectors", "lips": n, **cd, "code": f"{n}L",
                             "label": f"{n} Lip Connector",
                             "extra": f"({cd['H']:g}×{cd['D']:g}×{cd['W']:g}×{cd['t']:g})"}
    return out


def add_sections(db: Session, cfg: dict) -> list:
    """Add the customised sections to the catalogue unless the same section is already there.
    Returns the labels that were added. The caller commits."""
    added = []
    for kind, row in section_rows(cfg).items():
        model, _, fields = SECTIONS[kind]
        if find_same(db, kind, row) is not None:
            continue
        obj = model(label=_unique_label(db, model, row["label"], row["extra"]),
                    **{f: row[f] for f in fields})
        db.add(obj)
        db.flush()
        added.append(obj.label)
    return added


_KINDS = {"uprights": Upright, "beams": Beam, "connectors": Connector}


@router.delete("/{kind}/{item_id}")
def remove_section(kind: str, item_id: int, db: Session = Depends(get_db)):
    model = _KINDS.get(kind)
    if model is None:
        raise HTTPException(404, "Unknown catalogue list.")
    obj = db.get(model, item_id)
    if obj is None:
        raise HTTPException(404, "This item is no longer in the catalogue.")
    if db.scalar(select(func.count()).select_from(model)) <= 1:
        raise HTTPException(409, "This is the last item in the list and cannot be removed.")
    label = obj.label
    db.delete(obj)
    db.commit()
    return {"removed": label}
