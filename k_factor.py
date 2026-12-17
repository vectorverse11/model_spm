"""
Effective length factor K from the end conditions of a compression member
(IS 800 : 2007, Table 11). Each row: translation and rotation at one end and
at the other end, the recommended effective length factor K, and a schematic.
"""
import numpy as np
import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt
from matplotlib.patches import Circle, Polygon, Rectangle

R, F = "Restrained", "Free"

# (translation 1, rotation 1, translation 2, rotation 2, K, bottom support, top support, shape)
END_CONDITIONS = [
    (R, R, F, F, 2.0, "fixed", "free", "cantilever"),
    (F, R, F, R, 2.0, "guided", "guided", "sway"),
    (R, F, R, F, 1.0, "pin", "pin", "pinned"),
    (R, R, F, R, 1.2, "fixed", "guided", "sway"),
    (R, R, R, F, 0.8, "fixed", "pin", "fixed_pinned"),
    (R, R, R, R, 0.65, "fixed", "fixed", "fixed_fixed"),
]


def label(i: int) -> str:
    """Dropdown text: one end (translation, rotation) — other end (translation, rotation)."""
    t1, r1, t2, r2 = END_CONDITIONS[i][:4]
    return f"{t1}, {r1}   —   {t2}, {r2}"


def k_value(i: int) -> float:
    return END_CONDITIONS[i][4]


def _shape(kind: str, s: np.ndarray) -> np.ndarray:
    """Lateral buckled shape along the height s = 0 (bottom) ... 1 (top), max ~1."""
    if kind == "cantilever":
        return 1 - np.cos(np.pi * s / 2)
    if kind == "sway":
        return (1 - np.cos(np.pi * s)) / 2
    if kind == "pinned":
        return np.sin(np.pi * s)
    if kind == "fixed_pinned":
        y = s * np.sin(np.pi * s)
        return y / y.max()
    return (1 - np.cos(2 * np.pi * s)) / 2               # fixed_fixed


def _support(ax, kind: str, y: float, top: bool):
    d = 1 if top else -1                                 # direction away from the column
    if kind == "fixed":
        ax.plot([-0.45, 0.45], [y, y], color="#333", lw=2)
        for x in np.linspace(-0.42, 0.36, 8):
            ax.plot([x, x + 0.08], [y + d * 0.02, y + d * 0.1], color="#333", lw=0.9)
    elif kind == "pin":
        ax.add_patch(Circle((0, y), 0.035, fc="white", ec="#333", lw=1.4, zorder=3))
        base = y + d * 0.14
        ax.add_patch(Polygon([(0, y + d * 0.035), (-0.12, base), (0.12, base)],
                             closed=True, fc="white", ec="#333", lw=1.2))
        ax.plot([-0.22, 0.22], [base, base], color="#333", lw=2)
        for x in np.linspace(-0.2, 0.14, 5):
            ax.plot([x, x + 0.06], [base + d * 0.01, base + d * 0.07], color="#333", lw=0.9)
    elif kind == "guided":                               # rotation restrained, sliding sideways
        ax.add_patch(Rectangle((-0.3, y if top else y - 0.07), 0.6, 0.07,
                               fc="#e9edf2", ec="#333", lw=1.2))
        for x in np.linspace(-0.22, 0.22, 4):
            ax.add_patch(Circle((x, y + d * 0.11), 0.035, fc="white", ec="#333", lw=1))
        ax.plot([-0.4, 0.4], [y + d * 0.15, y + d * 0.15], color="#333", lw=2)


def schematic(i: int):
    """Small figure: straight column (grey), buckled shape (dashed) and the end supports."""
    *_, K, bottom, top, kind = END_CONDITIONS[i]
    s = np.linspace(0, 1, 120)
    w = _shape(kind, s)
    fig, ax = plt.subplots(figsize=(1.7, 2.6))
    ax.plot([0, 0], [0, 1], color="#b8c2cc", lw=3, solid_capstyle="butt")
    shift = 0.28
    if kind == "sway" and bottom == "guided":            # both ends sway: draw about the centre
        w = w - 0.5
    ax.plot(shift * w, s, ls="--", color="#1f4e79", lw=1.8)
    _support(ax, bottom, 0.0, top=False)
    _support(ax, top, 1.0, top=True)
    ax.set_xlim(-0.6, 0.6)
    ax.set_ylim(-0.3, 1.3)
    ax.set_aspect("equal")
    ax.axis("off")
    fig.tight_layout(pad=0.1)
    return fig
