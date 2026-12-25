"""
Create the tables and load the catalogue.

    python -m vmtm.seed                      create tables, load seed_data.json when it is newer
    python -m vmtm.seed --file my.json       add / update entries from your own file

The file uses the same keys as seed_data.json:
    UPRIGHT_DATA   [{label, type, D, W, b, t, code}]
    BEAM_DATA      [{label, type, H, W, t, code}]
    CONNECTOR_DATA [{label, type, lips, H, D, W, t, code}]
    MECH_DATA      [{grade, code (IS | EN, default IS), tensile, yLt20, y20_40, yGt40, elongation, bendLe25, bendGt25, qualities}]
    CHEM_DATA      [{grade, rows: [{q, C, Mn, S, P, Si, CE, deox}]}]
Sections are matched by label, or else by identical dimensions and code; grades by grade name.
Existing entries are updated, new ones added. Nothing is deleted.

seed_data.json carries CATALOG_VERSION. When it is higher than the version recorded in the
database (counter "catalog_seed"), the file is loaded again at start-up, so a new release can
add sections to an existing database. Sections added in the app are kept.
"""
import argparse
import json
from pathlib import Path

from sqlalchemy import inspect, select, text
from sqlalchemy.orm import Session

from .db import Base, SessionLocal, engine
from .models import Beam, Connector, Counter, SteelGrade, Upright

SEED_FILE = Path(__file__).with_name("seed_data.json")

# kind -> (model, dimension fields, all stored fields)
SECTIONS = {
    "uprights": (Upright, ["D", "W", "b", "t"], ["type", "D", "W", "b", "t", "code"]),
    "beams": (Beam, ["H", "W", "t"], ["type", "H", "W", "t", "code"]),
    "connectors": (Connector, ["lips", "H", "D", "W", "t"], ["type", "lips", "H", "D", "W", "t", "code"]),
}


def _same_dims(obj, row: dict, dims: list) -> bool:
    try:
        return all(abs(float(getattr(obj, f)) - float(row[f])) < 1e-9 for f in dims)
    except (TypeError, ValueError, KeyError):
        return False


def find_same(db: Session, kind: str, row: dict, with_code: bool = True):
    """An existing section with the same dimensions (and the same code, when with_code)."""
    model, dims, _ = SECTIONS[kind]
    for obj in db.scalars(select(model)).all():
        if _same_dims(obj, row, dims) and (not with_code or (obj.code or "") == (row.get("code") or "")):
            return obj
    return None


def _upsert_section(db: Session, kind: str, row: dict):
    model, _, fields = SECTIONS[kind]
    obj = db.scalar(select(model).where(model.label == row["label"])) or find_same(db, kind, row)
    if obj is None:
        obj = model(label=row["label"])
        db.add(obj)
    obj.label = row["label"]
    for f in fields:
        if f in row:
            setattr(obj, f, row[f])
    db.flush()
    return obj


def _upsert_grade(db: Session, name: str):
    obj = db.scalar(select(SteelGrade).where(SteelGrade.grade == name))
    if obj is None:
        obj = SteelGrade(grade=name)
        db.add(obj)
    return obj


def load(db: Session, data: dict) -> dict:
    for key, kind in (("UPRIGHT_DATA", "uprights"), ("BEAM_DATA", "beams"),
                      ("CONNECTOR_DATA", "connectors")):
        for row in data.get(key, []):
            _upsert_section(db, kind, row)
    chem = {c["grade"]: c["rows"] for c in data.get("CHEM_DATA", [])}
    for i, m in enumerate(data.get("MECH_DATA", [])):
        g = _upsert_grade(db, m["grade"])
        g.tensile, g.y_lt20, g.y_20_40, g.y_gt40 = m["tensile"], m["yLt20"], m["y20_40"], m["yGt40"]
        g.elongation, g.bend_le25, g.bend_gt25 = m["elongation"], m["bendLe25"], m["bendGt25"]
        g.qualities = m.get("qualities", [])
        g.chemical = chem.get(m["grade"], g.chemical or [])
        g.code = m.get("code", "IS")
        g.sort = i
    db.commit()
    counts = {}
    for name, model in (("uprights", Upright), ("beams", Beam), ("connectors", Connector),
                        ("grades", SteelGrade)):
        counts[name] = len(db.scalars(select(model)).all())
    return counts


def _migrate():
    """Add columns introduced after the first release (create_all does not alter tables)."""
    insp = inspect(engine)
    if "reports" in insp.get_table_names():
        cols = {c["name"] for c in insp.get_columns("reports")}
        if "kind" not in cols:
            with engine.begin() as conn:
                conn.execute(text("ALTER TABLE reports ADD COLUMN kind VARCHAR(20) DEFAULT 'internal'"))
    if "steel_grades" in insp.get_table_names():
        cols = {c["name"] for c in insp.get_columns("steel_grades")}
        if "code" not in cols:
            with engine.begin() as conn:
                conn.execute(text("ALTER TABLE steel_grades ADD COLUMN code VARCHAR(10) DEFAULT 'IS'"))
    if "users" in insp.get_table_names():
        cols = {c["name"] for c in insp.get_columns("users")}
        ts = "TIMESTAMP WITH TIME ZONE" if engine.dialect.name == "postgresql" else "TIMESTAMP"
        add = [("is_admin", "BOOLEAN DEFAULT FALSE"), ("failed_logins", "INTEGER DEFAULT 0"),
               ("locked_until", f"{ts} NULL")]
        new = [(n, t) for n, t in add if n not in cols]
        if new:
            with engine.begin() as conn:
                for n, t in new:
                    conn.execute(text(f"ALTER TABLE users ADD COLUMN {n} {t}"))
                if "is_admin" in dict(new):
                    # staff-only accounts: the first account of an existing database becomes the
                    # administrator, who then adds and disables the other staff
                    conn.execute(text("UPDATE users SET is_admin = TRUE WHERE id = "
                                      "(SELECT MIN(id) FROM users)"))


def init_db(seed_if_empty: bool = True):
    Base.metadata.create_all(engine)
    _migrate()
    if seed_if_empty:
        data = json.loads(SEED_FILE.read_text(encoding="utf-8"))
        version = int(data.get("CATALOG_VERSION", 1))
        with SessionLocal() as db:
            c = db.get(Counter, "catalog_seed")
            if c is None or c.value < version:
                load(db, data)
                c = db.get(Counter, "catalog_seed") or Counter(name="catalog_seed", value=0)
                c.value = version
                db.add(c)
                db.commit()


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
