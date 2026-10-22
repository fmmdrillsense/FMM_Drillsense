// Standard oilfield drilling-engineering relations (API field units). Pure functions: no data is invented here.
// Capacity constant: bbl/ft = D(in)^2 / 1029.4.
const K = 1029.4;
const rad = (d) => (d * Math.PI) / 180;
const deg = (r) => (r * 180) / Math.PI;

export const pipeCapacityBblFt = (idIn) => (idIn * idIn) / K;
export const annularCapacityBblFt = (holeIn, pipeOdIn) => (holeIn * holeIn - pipeOdIn * pipeOdIn) / K;
export const pipeDisplacementBblFt = (odIn, idIn) => (odIn * odIn - idIn * idIn) / K;

/** Triplex pump: output per stroke (bbl) = 0.000243 * D^2 * L * efficiency. D = liner ID (in), L = stroke (in). */
export function triplexPump({ linerIn, strokeIn, spm, eff }) {
  const bblPerStroke = 0.000243 * linerIn * linerIn * strokeIn * (eff / 100);
  return { bblPerStroke, bblPerMin: bblPerStroke * spm, gpm: bblPerStroke * spm * 42 };
}

/** Bottoms-up and string volumes. Lengths in ft, diameters in in, pump rate in bbl/min. */
export function volumes({ holeIn, pipeOdIn, pipeIdIn, lengthFt, bblPerMin }) {
  const annularBbl = annularCapacityBblFt(holeIn, pipeOdIn) * lengthFt;
  const stringBbl = pipeCapacityBblFt(pipeIdIn) * lengthFt;
  return { annularBbl, stringBbl, bottomsUpMin: annularBbl / bblPerMin, surfaceToBitMin: stringBbl / bblPerMin, fullCycleMin: (annularBbl + stringBbl) / bblPerMin };
}

/** Buoyancy factor for steel in mud (steel density 65.4 ppg). */
export const buoyancyFactor = (mwPpg) => 1 - mwPpg / 65.4;

/** Mud weight needed to balance a formation pressure, and overbalance of the current mud. */
export function balance({ poreFluidPsi, tvdFt, mwPpg, tripMarginPpg = 0 }) {
  const equivMw = poreFluidPsi / (0.052 * tvdFt);
  const hydro = 0.052 * mwPpg * tvdFt;
  return { equivMwPpg: equivMw, requiredMwPpg: equivMw + tripMarginPpg, hydrostaticPsi: hydro, overbalancePsi: hydro - poreFluidPsi };
}

/** Dogleg severity between two survey stations, deg/100 ft. Angles in degrees, course length in ft. */
export function doglegSeverity(i1, a1, i2, a2, courseFt) {
  const c = Math.cos(rad(i1)) * Math.cos(rad(i2)) + Math.sin(rad(i1)) * Math.sin(rad(i2)) * Math.cos(rad(a2 - a1));
  const dl = Math.acos(Math.min(1, Math.max(-1, c)));
  return { dlRad: dl, dls: courseFt > 0 ? (deg(dl) * 100) / courseFt : 0 };
}

/** Minimum-curvature survey. rows: [{md, inc, azi}] in ft/deg, sorted by md. Returns stations with tvd, north, east, dls, vs. */
export function minimumCurvature(rows) {
  const out = [];
  let tvd = 0, n = 0, e = 0;
  rows.forEach((r, idx) => {
    if (idx === 0) { tvd = 0; out.push({ ...r, tvd: r.md ? r.md * Math.cos(rad(r.inc)) : 0, north: 0, east: 0, dls: 0 }); tvd = out[0].tvd; return; }
    const p = rows[idx - 1];
    const dMd = r.md - p.md;
    const { dlRad, dls } = doglegSeverity(p.inc, p.azi, r.inc, r.azi, dMd);
    const rf = dlRad < 1e-9 ? 1 : (2 / dlRad) * Math.tan(dlRad / 2);
    const h = (dMd / 2) * rf;
    n += h * (Math.sin(rad(p.inc)) * Math.cos(rad(p.azi)) + Math.sin(rad(r.inc)) * Math.cos(rad(r.azi)));
    e += h * (Math.sin(rad(p.inc)) * Math.sin(rad(p.azi)) + Math.sin(rad(r.inc)) * Math.sin(rad(r.azi)));
    tvd += h * (Math.cos(rad(p.inc)) + Math.cos(rad(r.inc)));
    out.push({ ...r, tvd, north: n, east: e, dls });
  });
  return out;
}

/** Parse "MD, inc, azi" lines (comma, tab or space separated). Returns rows and a list of line errors. */
export function parseSurvey(text) {
  const rows = [], errors = [];
  text.split(/\r?\n/).map((l) => l.trim()).filter(Boolean).forEach((line, i) => {
    if (/^[a-z]/i.test(line)) return; // header
    const p = line.split(/[\s,;\t]+/).map(Number);
    if (p.length < 3 || p.slice(0, 3).some((v) => !Number.isFinite(v))) { errors.push(`Line ${i + 1}: expected MD, inclination, azimuth`); return; }
    rows.push({ md: p[0], inc: p[1], azi: p[2] });
  });
  rows.sort((a, b) => a.md - b.md);
  return { rows, errors };
}

/** Hookload: buoyed string weight (klbs) from air weight (lb/ft), length (ft) and mud weight. */
export const buoyedWeightKlbs = (airLbFt, lengthFt, mwPpg) => (airLbFt * lengthFt * buoyancyFactor(mwPpg)) / 1000;

/** Surge/swab-safe trip margin check: pressure change (psi) -> equivalent mud weight change (ppg). */
export const psiToPpg = (psi, tvdFt) => psi / (0.052 * tvdFt);
