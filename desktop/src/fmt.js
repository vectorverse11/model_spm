/* Number formatting matching the Python page (":g", ",.2f"). */
export function g(v) {
  if (v === null || v === undefined || !isFinite(v)) return "—";
  const a = Math.abs(v);
  if (a !== 0 && (a < 1e-4 || a >= 1e6)) {
    const [m, e] = Number(v).toExponential(5).split("e");
    return `${parseFloat(m)}e${e[0] === "-" ? "-" : "+"}${e.replace(/^[+-]/, "").padStart(2, "0")}`;
  }
  return String(parseFloat(Number(v).toPrecision(6)));
}

export function f(v, n = 2, comma = true) {
  if (v === null || v === undefined || !isFinite(v)) return "—";
  return Number(v).toLocaleString("en-US", { minimumFractionDigits: n, maximumFractionDigits: n, useGrouping: comma });
}

/* "12.5" -> 12.5, "" -> null */
export function num(s) {
  if (s === null || s === undefined) return null;
  if (typeof s === "number") return isFinite(s) ? s : null;
  const t = String(s).trim();
  if (t === "") return null;
  const v = Number(t);
  return isFinite(v) ? v : null;
}

export const pos = (s) => { const v = num(s); return v !== null && v > 0 ? v : null; };
