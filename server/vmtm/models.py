"""
Database tables.

    users, password_resets          accounts (company e-mail only) and OTP codes
    uprights, beams, connectors     section catalogue ("Select from list")
    steel_grades                    IS 2062 : 2011 mechanical + chemical properties
    clients                         client names
    tests                           one test (project) of a client: type + project number
    test_runs                       saved revisions: inputs, key results, software version
    reports                         issued PDF reports (stored in the database)
    counters                        running numbers for project and report IDs
"""
from datetime import datetime, timezone
from typing import Optional

from sqlalchemy import (JSON, Boolean, DateTime, Float, ForeignKey, Integer, LargeBinary,
                        String, Text, UniqueConstraint)
from sqlalchemy.orm import Mapped, mapped_column, relationship

from .db import Base


def utcnow():
    return datetime.now(timezone.utc)


class User(Base):
    __tablename__ = "users"
    id: Mapped[int] = mapped_column(primary_key=True)
    email: Mapped[str] = mapped_column(String(254), unique=True, index=True)
    full_name: Mapped[str] = mapped_column(String(120))
    password_hash: Mapped[str] = mapped_column(String(100))
    is_active: Mapped[bool] = mapped_column(Boolean, default=True)
    is_admin: Mapped[bool] = mapped_column(Boolean, default=False)       # may add / disable staff
    failed_logins: Mapped[int] = mapped_column(Integer, default=0)       # wrong passwords in a row
    locked_until: Mapped[Optional[datetime]] = mapped_column(DateTime(timezone=True), nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)


class PasswordReset(Base):
    __tablename__ = "password_resets"
    id: Mapped[int] = mapped_column(primary_key=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), index=True)
    code_hash: Mapped[str] = mapped_column(String(64))
    expires_at: Mapped[datetime] = mapped_column(DateTime(timezone=True))
    attempts: Mapped[int] = mapped_column(Integer, default=0)
    used: Mapped[bool] = mapped_column(Boolean, default=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)


class Upright(Base):
    __tablename__ = "uprights"
    id: Mapped[int] = mapped_column(primary_key=True)
    label: Mapped[str] = mapped_column(String(120), unique=True)
    type: Mapped[str] = mapped_column(String(60), default="")
    D: Mapped[float] = mapped_column(Float)
    W: Mapped[float] = mapped_column(Float)
    b: Mapped[float] = mapped_column(Float)
    t: Mapped[float] = mapped_column(Float)
    code: Mapped[str] = mapped_column(String(20), default="")


class Beam(Base):
    __tablename__ = "beams"
    id: Mapped[int] = mapped_column(primary_key=True)
    label: Mapped[str] = mapped_column(String(120), unique=True)
    type: Mapped[str] = mapped_column(String(60), default="")
    H: Mapped[float] = mapped_column(Float)
    W: Mapped[float] = mapped_column(Float)
    t: Mapped[float] = mapped_column(Float)
    code: Mapped[str] = mapped_column(String(20), default="")


class Connector(Base):
    __tablename__ = "connectors"
    id: Mapped[int] = mapped_column(primary_key=True)
    label: Mapped[str] = mapped_column(String(120), unique=True)
    type: Mapped[str] = mapped_column(String(60), default="")
    lips: Mapped[int] = mapped_column(Integer)
    H: Mapped[float] = mapped_column(Float)
    D: Mapped[float] = mapped_column(Float)
    W: Mapped[float] = mapped_column(Float)
    t: Mapped[float] = mapped_column(Float)
    code: Mapped[str] = mapped_column(String(20), default="")


class SteelGrade(Base):
    __tablename__ = "steel_grades"
    id: Mapped[int] = mapped_column(primary_key=True)
    grade: Mapped[str] = mapped_column(String(30), unique=True)
    code: Mapped[str] = mapped_column(String(10), default="IS")      # IS | EN (design code)
    tensile: Mapped[float] = mapped_column(Float)              # Rm, MPa
    y_lt20: Mapped[float] = mapped_column(Float)               # ReH, t < 20 mm
    y_20_40: Mapped[float] = mapped_column(Float)              # ReH, 20 <= t <= 40 mm
    y_gt40: Mapped[float] = mapped_column(Float)               # ReH, t > 40 mm
    elongation: Mapped[float] = mapped_column(Float)
    bend_le25: Mapped[str] = mapped_column(String(10), default="")
    bend_gt25: Mapped[str] = mapped_column(String(10), default="")
    qualities: Mapped[list] = mapped_column(JSON, default=list)   # [{q, temp, min}]
    chemical: Mapped[list] = mapped_column(JSON, default=list)    # [{q, C, Mn, S, P, Si, CE, deox}]
    sort: Mapped[int] = mapped_column(Integer, default=0)


class Client(Base):
    __tablename__ = "clients"
    id: Mapped[int] = mapped_column(primary_key=True)
    name: Mapped[str] = mapped_column(String(200))
    name_key: Mapped[str] = mapped_column(String(200), unique=True)   # lower-case, for duplicates
    created_by_id: Mapped[int] = mapped_column(ForeignKey("users.id"))
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)
    tests: Mapped[list["Test"]] = relationship(back_populates="client")


class Test(Base):
    __tablename__ = "tests"
    id: Mapped[int] = mapped_column(primary_key=True)
    project_no: Mapped[str] = mapped_column(String(20), unique=True)    # P-2026-0142
    client_id: Mapped[int] = mapped_column(ForeignKey("clients.id"), index=True)
    test_type: Mapped[str] = mapped_column(String(20))                  # beam | stub | column
    title: Mapped[str] = mapped_column(String(200), default="")
    created_by_id: Mapped[int] = mapped_column(ForeignKey("users.id"))
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)
    client: Mapped[Client] = relationship(back_populates="tests")
    runs: Mapped[list["TestRun"]] = relationship(back_populates="test", order_by="TestRun.revision")


class TestRun(Base):
    __tablename__ = "test_runs"
    __table_args__ = (UniqueConstraint("test_id", "revision"),)
    id: Mapped[int] = mapped_column(primary_key=True)
    test_id: Mapped[int] = mapped_column(ForeignKey("tests.id", ondelete="CASCADE"), index=True)
    revision: Mapped[int] = mapped_column(Integer)
    inputs: Mapped[dict] = mapped_column(JSON)
    summary: Mapped[dict] = mapped_column(JSON)            # key results, as calculated then
    software_version: Mapped[str] = mapped_column(String(20))
    created_by_id: Mapped[int] = mapped_column(ForeignKey("users.id"))
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)
    test: Mapped[Test] = relationship(back_populates="runs")
    reports: Mapped[list["Report"]] = relationship(back_populates="run")


class Report(Base):
    __tablename__ = "reports"
    id: Mapped[int] = mapped_column(primary_key=True)
    report_no: Mapped[str] = mapped_column(String(20), unique=True)     # R-0007
    run_id: Mapped[int] = mapped_column(ForeignKey("test_runs.id", ondelete="CASCADE"), index=True)
    with_graph: Mapped[bool] = mapped_column(Boolean, default=True)
    kind: Mapped[str] = mapped_column(String(20), default="internal")   # internal | external
    filename: Mapped[str] = mapped_column(String(200))
    footer: Mapped[str] = mapped_column(Text)
    pdf: Mapped[bytes] = mapped_column(LargeBinary)
    sha256: Mapped[str] = mapped_column(String(64))
    created_by_id: Mapped[int] = mapped_column(ForeignKey("users.id"))
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)
    run: Mapped[TestRun] = relationship(back_populates="reports")


class Counter(Base):
    __tablename__ = "counters"
    name: Mapped[str] = mapped_column(String(40), primary_key=True)
    value: Mapped[int] = mapped_column(Integer, default=0)
