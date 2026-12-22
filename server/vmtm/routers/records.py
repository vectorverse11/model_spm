"""Clients, tests (projects), saved runs (revisions), PDF reports and calculation."""
import hashlib
import json
import re
from datetime import datetime, timezone
from zoneinfo import ZoneInfo

from fastapi import APIRouter, Depends, HTTPException, Response
from pydantic import BaseModel
from sqlalchemy import func, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from .. import config, engine
from ..db import get_db
from ..models import Client, Counter, Report, Test, TestRun, User
from ..security import current_user
from ..views.common import InputError
from .catalog import add_sections

router = APIRouter(tags=["records"], dependencies=[Depends(current_user)])


# ------------------------------------------------------------------ helpers

def local_now() -> datetime:
    return datetime.now(ZoneInfo(config.TIMEZONE))


def fmt_time(dt: datetime) -> str:
    if dt.tzinfo is None:
        dt = dt.replace(tzinfo=timezone.utc)
    return dt.astimezone(ZoneInfo(config.TIMEZONE)).strftime("%d-%m-%Y %H:%M")


def next_number(db: Session, name: str) -> int:
    c = db.get(Counter, name, with_for_update=True)
    if c is None:
        try:
            with db.begin_nested():
                db.add(Counter(name=name, value=0))
        except IntegrityError:
            pass
        c = db.get(Counter, name, with_for_update=True, populate_existing=True)
    c.value += 1
    db.flush()
    return c.value


def _check_type(test_type: str):
    if test_type not in engine.TEST_TYPES:
        raise HTTPException(404, f"Unknown test type '{test_type}'.")


def _compute(db, test_type, inputs):
    try:
        return engine.compute(db, test_type, inputs)
    except InputError as exc:
        raise HTTPException(422, {"message": str(exc), "missing": exc.missing})


def _canon(inputs: dict) -> str:
    return json.dumps(inputs, sort_keys=True, separators=(",", ":"), default=str)


def _name_of(db, user_id):
    u = db.get(User, user_id)
    return u.full_name if u else "—"


def client_out(c: Client, n_tests: int = None) -> dict:
    d = {"id": c.id, "name": c.name, "created_at": fmt_time(c.created_at)}
    if n_tests is not None:
        d["tests"] = n_tests
    return d


def report_out(db, rep: Report) -> dict:
    return {"id": rep.id, "report_no": rep.report_no, "run_id": rep.run_id,
            "with_graph": rep.with_graph, "kind": rep.kind or "internal", "filename": rep.filename, "footer": rep.footer,
            "sha256": rep.sha256, "created_at": fmt_time(rep.created_at),
            "created_by": _name_of(db, rep.created_by_id)}


def run_out(db, run: TestRun, with_inputs=False) -> dict:
    d = {"id": run.id, "test_id": run.test_id, "revision": run.revision,
         "summary": run.summary, "software_version": run.software_version,
         "same_version": run.software_version == config.APP_VERSION,
         "created_at": fmt_time(run.created_at), "created_by": _name_of(db, run.created_by_id),
         "reports": [report_out(db, r) for r in run.reports]}
    if with_inputs:
        d["inputs"] = run.inputs
    return d


def test_out(db, t: Test, detail=False) -> dict:
    latest = t.runs[-1] if t.runs else None
    d = {"id": t.id, "project_no": t.project_no, "test_type": t.test_type,
         "test_name": engine.TEST_TYPES[t.test_type], "title": t.title,
         "client": client_out(t.client), "created_at": fmt_time(t.created_at),
         "updated_at": fmt_time(t.updated_at), "created_by": _name_of(db, t.created_by_id),
         "revisions": len(t.runs),
         "latest": None if latest is None else {"revision": latest.revision,
                                                "summary": latest.summary,
                                                "software_version": latest.software_version}}
    if detail:
        d["runs"] = [run_out(db, r) for r in t.runs]
    return d


# ------------------------------------------------------------------ clients

class ClientIn(BaseModel):
    name: str


@router.get("/clients")
def list_clients(q: str = "", test_type: str = "", db: Session = Depends(get_db)):
    on = Test.client_id == Client.id
    if test_type:
        on = on & (Test.test_type == test_type)
    stmt = select(Client, func.count(Test.id)).outerjoin(Test, on).group_by(Client.id) \
        .order_by(Client.name)
    if q.strip():
        stmt = stmt.where(Client.name_key.contains(q.strip().lower()))
    return [client_out(c, n) for c, n in db.execute(stmt).all()]


@router.post("/clients")
def create_client(body: ClientIn, db: Session = Depends(get_db),
                  user: User = Depends(current_user)):
    name = re.sub(r"\s+", " ", body.name).strip()
    if not name:
        raise HTTPException(422, "Enter the client name.")
    if len(name) > 200:
        raise HTTPException(422, "Client name is too long (max 200 characters).")
    key = name.lower()
    if db.scalar(select(Client).where(Client.name_key == key)):
        raise HTTPException(409, f"Client '{name}' already exists — choose Existing client.")
    c = Client(name=name, name_key=key, created_by_id=user.id)
    db.add(c)
    try:
        db.commit()
    except IntegrityError:                                # same client added at the same moment
        db.rollback()
        raise HTTPException(409, f"Client '{name}' already exists — choose Existing client.")
    return client_out(c, 0)


@router.get("/clients/{client_id}/tests")
def client_tests(client_id: int, test_type: str = "", db: Session = Depends(get_db)):
    c = db.get(Client, client_id)
    if c is None:
        raise HTTPException(404, "Client not found.")
    stmt = select(Test).where(Test.client_id == client_id).order_by(Test.updated_at.desc())
    if test_type:
        stmt = stmt.where(Test.test_type == test_type)
    return {"client": client_out(c), "tests": [test_out(db, t) for t in db.scalars(stmt).all()]}


# ------------------------------------------------------------------ tests

class TestIn(BaseModel):
    client_id: int
    test_type: str
    title: str = ""


@router.post("/tests")
def create_test(body: TestIn, db: Session = Depends(get_db), user: User = Depends(current_user)):
    _check_type(body.test_type)
    c = db.get(Client, body.client_id)
    if c is None:
        raise HTTPException(404, "Client not found.")
    year = local_now().year
    n = next_number(db, f"project-{year}")
    t = Test(project_no=f"P-{year}-{n:04d}", client_id=c.id, test_type=body.test_type,
             title=body.title.strip()[:200], created_by_id=user.id)
    db.add(t)
    db.commit()
    return test_out(db, t, detail=True)


def _get_test(db, test_id) -> Test:
    t = db.get(Test, test_id)
    if t is None:
        raise HTTPException(404, "Test not found.")
    return t


@router.get("/tests/{test_id}")
def get_test(test_id: int, db: Session = Depends(get_db)):
    return test_out(db, _get_test(db, test_id), detail=True)


class InputsIn(BaseModel):
    inputs: dict


@router.post("/tests/{test_id}/runs")
def save_run(test_id: int, body: InputsIn, db: Session = Depends(get_db),
             user: User = Depends(current_user)):
    """Save the inputs as a new revision (or return the latest one if nothing changed)."""
    t = _get_test(db, test_id)
    inputs = {**body.inputs, "client": t.client.name}
    ctx, summary = _compute(db, t.test_type, inputs)
    added = []
    cfg = inputs.get("config") or {}
    if t.test_type == "beam" and cfg.get("mode") == "customize" and cfg.get("add_to_catalog"):
        added = add_sections(db, cfg)
        if added:
            db.commit()
    latest = t.runs[-1] if t.runs else None
    if latest and latest.software_version == config.APP_VERSION \
            and _canon(latest.inputs) == _canon(inputs):
        run, created = latest, False
    else:
        run = TestRun(test_id=t.id, revision=(latest.revision + 1) if latest else 1,
                      inputs=inputs, summary=summary, software_version=config.APP_VERSION,
                      created_by_id=user.id)
        db.add(run)
        t.updated_at = datetime.now(timezone.utc)
        db.commit()
        created = True
    return {"run": run_out(db, run), "created": created, "project_no": t.project_no,
            "catalog_added": added,
            "view": engine.view(t.test_type, inputs, ctx)}


@router.get("/runs/{run_id}")
def get_run(run_id: int, db: Session = Depends(get_db)):
    run = db.get(TestRun, run_id)
    if run is None:
        raise HTTPException(404, "Saved run not found.")
    return {**run_out(db, run, with_inputs=True), "test": test_out(db, run.test)}


REPORT_KINDS = {"internal": "Internal", "external": "External"}


class ReportIn(BaseModel):
    kind: str = "internal"            # internal | external (for the client); both with graphs


@router.post("/runs/{run_id}/reports")
def create_report(run_id: int, body: ReportIn, db: Session = Depends(get_db),
                  user: User = Depends(current_user)):
    run = db.get(TestRun, run_id)
    if run is None:
        raise HTTPException(404, "Saved run not found.")
    if run.software_version != config.APP_VERSION:
        raise HTTPException(409, f"This revision was calculated with software v{run.software_version}"
                                 f" and this server runs v{config.APP_VERSION}. To reproduce it "
                                 f"exactly, open it on the v{run.software_version} server; or save "
                                 "it again here to create a new revision with the current version.")
    if body.kind not in REPORT_KINDS:
        raise HTTPException(422, "Choose the Internal Report or the External Report (for Client).")
    t = run.test
    ctx, _ = _compute(db, t.test_type, run.inputs)
    now = local_now()
    rno = f"R-{next_number(db, 'report'):04d}"
    if body.kind == "internal":
        footer = (f"Report {rno} · Project {t.project_no} · Software v{run.software_version} · "
                  f"Generated {now.strftime('%d-%m-%Y %H:%M')} by {user.full_name}")
    else:
        footer = f"7 FRAMES Structural Consultants · Report {rno} · {now.strftime('%d-%m-%Y')}"
    data = engine.pdf(t.test_type, run.inputs, ctx, body.kind, footer,
                      now.strftime("%d %b %Y"), t.project_no)
    fname = (f"{rno}_{t.project_no}_{t.test_type}_rev{run.revision}_"
             f"{REPORT_KINDS[body.kind]}.pdf")
    rep = Report(report_no=rno, run_id=run.id, with_graph=True, kind=body.kind, filename=fname,
                 footer=footer, pdf=data, sha256=hashlib.sha256(data).hexdigest(),
                 created_by_id=user.id)
    db.add(rep)
    db.commit()
    return {**report_out(db, rep), "project_no": t.project_no,
            "software_version": run.software_version, "revision": run.revision}


@router.get("/reports/{report_id}/pdf")
def report_pdf(report_id: int, db: Session = Depends(get_db)):
    rep = db.get(Report, report_id)
    if rep is None:
        raise HTTPException(404, "Report not found.")
    return Response(rep.pdf, media_type="application/pdf",
                    headers={"Content-Disposition": f'attachment; filename="{rep.filename}"',
                             "X-Report-SHA256": rep.sha256})


# ------------------------------------------------------------------ calculation

@router.post("/calc/{test_type}")
def calculate(test_type: str, body: InputsIn, db: Session = Depends(get_db)):
    """Run the virtual test without saving."""
    _check_type(test_type)
    ctx, summary = _compute(db, test_type, body.inputs)
    return {"summary": summary, "view": engine.view(test_type, body.inputs, ctx),
            "software_version": config.APP_VERSION}
