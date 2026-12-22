/* Assembly dimensions: upright * beam * hook connector (mm), as shown on the configuration
   page, at the top of the CBFEM page and in the beam reports. */
const n = (v) => {
  const x = Number(v);
  return v === "" || v === null || v === undefined || !Number.isFinite(x) ? "?" : String(x);
};

export const UPRIGHT_DIMS = "W×D×b×t";
export const BEAM_DIMS = "H×W×t";
export const CONNECTOR_DIMS = "H×D×W×t";

export function assemblyParts(cfg) {
  const u = cfg?.upright || {}, b = cfg?.beam || {}, c = cfg?.connector || {};
  return {
    upright: `${n(u.W)}×${n(u.D)}×${n(u.b)}×${n(u.t)}`,
    beam: `${n(b.H)}×${n(b.W)}×${n(b.t)}`,
    connector: `${n(c.H)}×${n(c.D)}×${n(c.W)}×${n(c.t)}`,
  };
}

export function assemblyLine(cfg) {
  const p = assemblyParts(cfg);
  return `${p.upright} * ${p.beam} * ${p.connector}`;
}

export const ASSEMBLY_LEGEND =
  `Upright ${UPRIGHT_DIMS} * Beam ${BEAM_DIMS} * Hook connector ${CONNECTOR_DIMS} (mm)`;
