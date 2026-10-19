/**
 * Physics-based expected-value model for a well profile (steady circulation).
 * These are simplified estimates, not certified well-control limits.
 */
export const DEFAULT_PROFILE = { formation: { name: "Sandstone / shale sequence", pore_sg: 1.10, frac_sg: 1.65, surface_temp_c: 15, geothermal_c_per_100m: 3.0 }, mud: { type: "WBM", density_sg: 1.25, pv_cp: 20, yp_pa: 7 }, bha: { bit_size_in: 8.5, tfa_in2: 0.6, dp_od_in: 5.0, dp_id_in: 4.276, collar_od_in: 6.5, collar_id_in: 2.8125, bha_length_m: 150 }, geometry: { casing_shoe_md_m: 1500, casing_id_in: 8.835, tvd_md_ratio: 1.0, surface_loss_bar: 3 } };
const BAR_PER_SG_M = 0.0980665;
const PSI_TO_BAR = 0.0689476;
const M_TO_FT = 3.28084;
const LPM_TO_GPM = 0.264172;
const IN_TO_M = 0.0254;
const finite = (value) => value != null && Number.isFinite(Number(value)) ? Number(value) : null;
export function mergeProfile(profile) { const out = {}; for (const key of Object.keys(DEFAULT_PROFILE)) out[key] = { ...DEFAULT_PROFILE[key], ...(profile?.[key] || {}) }; return out; }
function pipeLossPsi(mwPpg, gpm, pvCp, lengthFt, idIn) { if (!(gpm > 0) || !(idIn > 0) || !(lengthFt > 0)) return 0; return (7.7e-5 * mwPpg ** 0.8 * gpm ** 1.8 * pvCp ** 0.2 * lengthFt) / idIn ** 4.8; }
function annLossPsi(pvCp, ypLbf100, vFtMin, lengthFt, holeIn, pipeIn) { const gap = holeIn - pipeIn; if (!(gap > 0) || !(lengthFt > 0)) return 0; return ((pvCp * vFtMin) / (60000 * gap ** 2) + ypLbf100 / (200 * gap)) * lengthFt; }
export function computeExpected(profileIn, { bitDepth, flowIn } = {}) {
  const p = mergeProfile(profileIn);
  const md = finite(bitDepth);
  const q = finite(flowIn);
  const required = [md, q, finite(p.mud.density_sg), finite(p.mud.pv_cp), finite(p.mud.yp_pa), finite(p.geometry.tvd_md_ratio)];
  if (required.some((value) => value === null) || md < 0 || q < 0) return { valid: false, quality: "invalid", reason: "Missing or invalid depth, flow, or mud inputs" };
  const tvd = md * p.geometry.tvd_md_ratio;
  const mwSg = p.mud.density_sg;
  const mwPpg = mwSg * 8.33;
  const gpm = q * LPM_TO_GPM;
  const ypLbf = p.mud.yp_pa * 2.0885;
  const bhaLen = Math.min(md, Math.max(0, Number(p.bha.bha_length_m)));
  const dpLen = Math.max(0, md - bhaLen);
  const cased = Math.min(md, Number(p.geometry.casing_shoe_md_m));
  const holeId = (depthTop) => depthTop < p.geometry.casing_shoe_md_m ? p.geometry.casing_id_in : p.bha.bit_size_in;
  const sections = [{ len: Math.min(dpLen, cased), hole: p.geometry.casing_id_in, od: p.bha.dp_od_in }, { len: Math.max(0, dpLen - cased), hole: p.bha.bit_size_in, od: p.bha.dp_od_in }, { len: bhaLen, hole: holeId(dpLen), od: p.bha.collar_od_in }];
  let annPsi = 0; let minVel = Infinity;
  for (const section of sections) { if (section.len <= 0) continue; const areaM2 = (Math.PI / 4) * ((section.hole * IN_TO_M) ** 2 - (section.od * IN_TO_M) ** 2); const velocity = areaM2 > 0 ? q / 60000 / areaM2 : 0; minVel = Math.min(minVel, velocity); annPsi += annLossPsi(p.mud.pv_cp, ypLbf, velocity * M_TO_FT * 60, section.len * M_TO_FT, section.hole, section.od); }
  const annularLoss = annPsi * PSI_TO_BAR;
  const pipeLoss = (pipeLossPsi(mwPpg, gpm, p.mud.pv_cp, dpLen * M_TO_FT, p.bha.dp_id_in) + pipeLossPsi(mwPpg, gpm, p.mud.pv_cp, bhaLen * M_TO_FT, p.bha.collar_id_in)) * PSI_TO_BAR;
  const bitLoss = p.bha.tfa_in2 > 0 ? ((mwPpg * gpm ** 2) / (12032 * p.bha.tfa_in2 ** 2)) * PSI_TO_BAR : 0;
  const spp = q > 0 ? pipeLoss + bitLoss + annularLoss + Number(p.geometry.surface_loss_bar || 0) : 0;
  const hydrostatic = BAR_PER_SG_M * mwSg * tvd;
  const porePressure = BAR_PER_SG_M * p.formation.pore_sg * tvd;
  const fracPressure = BAR_PER_SG_M * p.formation.frac_sg * tvd;
  const bhp = hydrostatic + (q > 0 ? annularLoss : 0);
  const ecd = tvd > 0 ? bhp / (BAR_PER_SG_M * tvd) : mwSg;
  const annVel = Number.isFinite(minVel) ? minVel : 0;
  const transportRatio = annVel > 0 ? Math.max(0, 1 - 0.25 / annVel) : 0;
  return { valid: true, quality: "simplified_estimate", tvd, hydrostatic, porePressure, fracPressure, annularLoss, pipeLoss, bitLoss, spp, bhp, ecd, bottomTemp: p.formation.surface_temp_c + (p.formation.geothermal_c_per_100m * tvd) / 100, annVel, transportRatio, flowOut: q, margins: { kickMarginSg: mwSg - p.formation.pore_sg, fracMarginSg: p.formation.frac_sg - ecd } };
}
export function compareLive(expected, live) {
  const out = [];
  if (!expected?.valid || !live) return out;
  const check = (key, label, actual, exp, unit) => { const a = finite(actual); const e = finite(exp); if (a === null || e === null || e === 0) return; const pct = ((a - e) / Math.abs(e)) * 100; const abs = Math.abs(pct); if (abs < 10) return; out.push({ key, label, actual: a, expected: e, unit, pct, severity: abs >= 20 ? "critical" : "warning" }); };
  check("spp", "Standpipe pressure", live.spp, expected.spp, "bar"); check("ecd", "ECD", live.ecd, expected.ecd, "SG"); check("bhp", "Downhole pressure", live.downholePressure, expected.bhp, "bar");
  if (finite(live.flowIn) != null && finite(live.flowOut) != null) check("flowOut", "Flow out", live.flowOut, expected.flowOut, "L/min");
  if (expected.tvd > 0) { if (expected.margins.kickMarginSg < 0) out.push({ key: "underbalance", label: "Mud weight below pore pressure", severity: "critical" }); if (expected.margins.fracMarginSg < 0.03) out.push({ key: "frac", label: "ECD within 0.03 SG of fracture gradient", severity: "critical" }); if (expected.annVel > 0 && expected.transportRatio < 0.5) out.push({ key: "cuttings", label: "Low annular velocity, poor hole cleaning", severity: "warning" }); }
  return out;
}
