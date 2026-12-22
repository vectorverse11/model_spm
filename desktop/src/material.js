/* Material Setup state helpers: material type, design code, grade and the fixed properties.
   E and ν (and G = E / [2(1 + ν)]) are used by all three tests' calculations. */

export const STD = { E: "210000", nu: "0.3", alpha: "12", rho: "7850" };   // steel
export const CUSTOM_TYPE = "__custom__";

export const CODES = [
  { id: "IS", label: "IS code — IS 2062 : 2011", short: "IS 2062 : 2011" },
  { id: "EN", label: "Euro code — EN 10025", short: "EN 10025" },
  { id: "custom", label: "Customize", short: "Custom" },
];

export const codeShort = (id) => CODES.find((c) => c.id === id)?.short || "";

export const initialMaterial = () => ({
  typeSel: "Steel", typeCustom: "", code: "IS", grade: "", custom: null,
  props: { mode: "standard", ...STD },
});

export const materialName = (m) => (m.typeSel === CUSTOM_TYPE ? (m.typeCustom || "").trim() : m.typeSel);

/* grades offered for the selected code (Euro code grades are added to the database later) */
export function gradesFor(catalog, code) {
  if (code === "IS") return catalog.grades.filter((g) => (g.code || "IS") === "IS");
  if (code === "EN") return catalog.grades.filter((g) => g.code === "EN");
  return [];
}

/* {E, nu, G, alpha, rho, ok, problem} as numbers */
export function matConstants(m) {
  const p = m.props.mode === "custom" ? m.props : { ...m.props, ...STD };
  const E = Number(p.E), nu = Number(p.nu);
  let problem = "";
  if (!(p.E !== "" && E > 0)) problem = "Enter the modulus of elasticity E (greater than 0).";
  else if (!(p.nu !== "" && nu >= 0 && nu < 0.5)) problem = "Enter Poisson's ratio ν (0 ≤ ν < 0.5).";
  return { E, nu, G: E / (2 * (1 + nu)), alpha: p.alpha, rho: p.rho, ok: !problem, problem };
}

/* what is saved with every run and used by the server's calculation */
export function materialForInputs(m) {
  const c = matConstants(m);
  return { type: materialName(m) || "Steel", E: c.E, nu: c.nu };
}
