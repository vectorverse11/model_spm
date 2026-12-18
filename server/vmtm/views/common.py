"""Building blocks of a result view (rendered by the desktop app).

A view is {"tabs": [{"id", "title", "blocks": [...]}], "downloads": [...]}.
Block types:
    success / info / warning / caption / md   {"t", "text"}      text is Markdown
    h                                         {"t": "h", "text"}
    metrics   {"t": "metrics", "items": [{"label", "value", "help", "highlight"}]}
    figure    {"t": "figure", "png": base64, "caption"}
    table     {"t": "table", "columns": [...], "rows": [[...]]}
    details   {"t": "details", "title", "blocks": [...]}
"""
import base64
import io
import math
import textwrap

import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt  # noqa: E402


def md(text: str) -> dict:
    return {"t": "md", "text": textwrap.dedent(text).strip("\n")}


def note(kind: str, text: str) -> dict:
    return {"t": kind, "text": textwrap.dedent(text).strip("\n")}


def h(text: str) -> dict:
    return {"t": "h", "text": text}


def metric(label, value, help_md="", highlight=False) -> dict:
    return {"label": label, "value": value, "help": help_md, "highlight": highlight}


def metrics(*items) -> dict:
    return {"t": "metrics", "items": list(items)}


def figure(fig, caption: str = "", dpi: int = 130) -> dict:
    buf = io.BytesIO()
    fig.savefig(buf, format="png", dpi=dpi, bbox_inches="tight", facecolor="white")
    plt.close(fig)
    return {"t": "figure", "png": base64.b64encode(buf.getvalue()).decode(), "caption": caption}


def _cell(v):
    if isinstance(v, float) and (math.isnan(v) or math.isinf(v)):
        return None
    return v


def table(columns, rows) -> dict:
    return {"t": "table", "columns": list(columns),
            "rows": [[_cell(v) for v in r] for r in rows]}


def details(title, blocks) -> dict:
    return {"t": "details", "title": title, "blocks": blocks}


def csv_text(columns, rows) -> str:
    import csv
    out = io.StringIO()
    w = csv.writer(out, lineterminator="\n")
    w.writerow(columns)
    for r in rows:
        w.writerow(["" if v is None else v for v in r])
    return out.getvalue()


def download(label, filename, columns, rows) -> dict:
    return {"label": label, "filename": filename, "mime": "text/csv",
            "text": csv_text(columns, rows)}


class InputError(ValueError):
    """Missing or invalid inputs; .missing lists the labels."""

    def __init__(self, message, missing=None):
        super().__init__(message)
        self.missing = missing or []


def need(inputs: dict, fields, allow_zero=()):
    """Values of the required fields; raise InputError listing the missing ones."""
    vals, missing = {}, []
    for key, label in fields:
        v = inputs.get(key)
        try:
            v = None if v is None or v == "" else float(v)
        except (TypeError, ValueError):
            v = None
        if v is None or not math.isfinite(v) or v < 0 or (v == 0 and key not in allow_zero):
            missing.append(label)
        else:
            vals[key] = v
    if missing:
        raise InputError("Enter all inputs first:\n\n" + "\n".join(f"- {m}" for m in missing),
                         missing)
    return vals
