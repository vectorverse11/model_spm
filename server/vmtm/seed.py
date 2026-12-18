"""
Create the tables and load the catalogue.

    python -m vmtm.seed                      create tables, load seed_data.json if empty
    python -m vmtm.seed --file my.json       add / update entries from your own file

The file uses the same keys as seed_data.json:
    UPRIGHT_DATA   [{label, type, D, W, b, t, code}]
    BEAM_DATA      [{label, type, H, W, t, code}]
    CONNECTOR_DATA [{label, type, lips, H, D, W, t, code}]
    MECH_DATA      [{grade, tensile, yLt20, y20_40, yGt40, elongation, bendLe25, bendGt25, qualities}]
    CHEM_DATA      [{grade, rows: [{q, C, Mn, S, P, Si, CE, deox}]}]
Entries are matched by label (sections) or grade; existing ones are updated.
"""
import argparse
import json
from pathlib import Path

from sqlalchemy import select
from sqlalchemy.orm import Session

from .db import Base, SessionLocal, engine
from .models import Beam, Connector, SteelGrade, Upright

SEED_FILE = Path(__file__).with_name("seed_data.json")


def _upsert(db: Session, model, key: str, row: dict, fields: list):
    obj = db.scalar(select(model).where(getattr(model, key) == row[key]))
    if obj is None:
        obj = model(**{key: row[key]})
        db.add(obj)
    for f in fields:
        if f in row:
            setattr(obj, f, row[f])
    return obj


def load(db: Session, data: dict) -> dict:
    counts = {}
    for row in data.get("UPRIGHT_DATA", []):
        _upsert(db, Upright, "label", row, ["type", "D", "W", "b", "t", "code"])
    for row in data.get("BEAM_DATA", []):
        _upsert(db, Beam, "label", row, ["type", "H", "W", "t", "code"])
    for row in data.get("CONNECTOR_DATA", []):
        _upsert(db, Connector, "label", row, ["type", "lips", "H", "D", "W", "t", "code"])
    chem = {c["grade"]: c["rows"] for c in data.get("CHEM_DATA", [])}
    for i, m in enumerate(data.get("MECH_DATA", [])):
        g = _upsert(db, SteelGrade, "grade", {"grade": m["grade"]}, [])
        g.tensile, g.y_lt20, g.y_20_40, g.y_gt40 = m["tensile"], m["yLt20"], m["y20_40"], m["yGt40"]
        g.elongation, g.bend_le25, g.bend_gt25 = m["elongation"], m["bendLe25"], m["bendGt25"]
        g.qualities = m.get("qualities", [])
        g.chemical = chem.get(m["grade"], g.chemical or [])
        g.sort = i
    db.commit()
    for name, model in (("uprights", Upright), ("beams", Beam), ("connectors", Connector),
                        ("grades", SteelGrade)):
        counts[name] = len(db.scalars(select(model)).all())
    return counts


def init_db(seed_if_empty: bool = True):
    Base.metadata.create_all(engine)
    if seed_if_empty:
        with SessionLocal() as db:
            if db.scalar(select(SteelGrade).limit(1)) is None:
                load(db, json.loads(SEED_FILE.read_text(encoding="utf-8")))


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawTextHelpFormatter)
    ap.add_argument("--file", help="JSON file with catalogue entries to add or update")
    args = ap.parse_args()
    init_db()
    if args.file:
        with SessionLocal() as db:
            print(load(db, json.loads(Path(args.file).read_text(encoding="utf-8"))))
    else:
        print("Tables ready.")


if __name__ == "__main__":
    main()
