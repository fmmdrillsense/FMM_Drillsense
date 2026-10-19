/**
 * Measurement mapping and data-quality validation for live drilling channels.
 *
 * Rules (applied to every channel before it reaches the UI, detectors or models):
 *  - A missing source value (null, undefined, empty string) stays `null` with quality "missing".
 *  - A value that cannot be parsed as a finite number is rejected (`null`, quality "malformed").
 *  - A genuine zero is preserved. Unit conversion is only applied to a validated finite number.
 *  - A converted value outside its plausibility range is rejected (`null`, quality "out_of_range").
 *
 * Plausibility ranges are data-quality sanity bounds (physically implausible readings),
 * NOT operating limits, alarm thresholds or well-control limits.
 */

export const QUALITY = Object.freeze({
  OK: "ok",
  MISSING: "missing",
  MALFORMED: "malformed",
  OUT_OF_RANGE: "out_of_range",
});

/** Parse a raw source value without ever turning "missing" into a number. */
export function parseFiniteNumber(raw, { allowBoolean = false } = {}) {
  if (raw === null || raw === undefined) return { ok: false, quality: QUALITY.MISSING };
  if (typeof raw === "boolean") {
    return allowBoolean ? { ok: true, value: raw ? 1 : 0 } : { ok: false, quality: QUALITY.MALFORMED };
  }
  if (typeof raw === "number") {
    return Number.isFinite(raw) ? { ok: true, value: raw } : { ok: false, quality: QUALITY.MALFORMED };
  }
  if (typeof raw === "string") {
    const text = raw.trim();
    if (text === "") return { ok: false, quality: QUALITY.MISSING };
    if (!/^[-+]?(\d+\.?\d*|\.\d+)([eE][-+]?\d+)?$/.test(text)) return { ok: false, quality: QUALITY.MALFORMED };
    const value = Number(text);
    return Number.isFinite(value) ? { ok: true, value } : { ok: false, quality: QUALITY.MALFORMED };
  }
  return { ok: false, quality: QUALITY.MALFORMED };
}

/**
 * Convert one raw value with a channel spec: value = raw * scale + offset.
 * Returns { value, quality, reason }. `value` is null unless quality is "ok".
 */
export function convertMeasurement(raw, spec = {}) {
  const { scale = 1, offset = 0, min = -Infinity, max = Infinity, kind = "number" } = spec;
  const parsed = parseFiniteNumber(raw, { allowBoolean: kind === "bool" });
  if (!parsed.ok) {
    return { value: null, quality: parsed.quality, reason: parsed.quality === QUALITY.MISSING ? "Channel not reported" : "Value is not a finite number" };
  }
  const value = parsed.value * scale + offset;
  if (!Number.isFinite(value)) return { value: null, quality: QUALITY.MALFORMED, reason: "Conversion produced a non-finite value" };
  if (value < min || value > max) {
    return { value: null, quality: QUALITY.OUT_OF_RANGE, reason: `Converted value ${value} outside plausibility range [${min}, ${max}]` };
  }
  return { value, quality: QUALITY.OK, reason: null };
}

const K_TO_C = -273.15;

/**
 * OpenLab channel map. OpenLab returns SI base units (Pa, m, m³, m³/s, m/s, kg/m³, N, N·m, K, rev/s, fraction).
 * Output units are the DrillSense display units used across the UI.
 */
export const OPENLAB_CHANNELS = {
  flowIn: { tags: ["FlowRateIn"], scale: 60000, unit: "L/min", min: -100, max: 20000 },
  flowOut: { tags: ["FlowRateOut"], scale: 60000, unit: "L/min", min: -100, max: 20000 },
  gas: { tags: ["GasFlowRateOut"], scale: 60000, unit: "L/min", min: 0, max: 100000 },
  reservoirInflow: { tags: ["ReservoirInflowRate"], scale: 60000, unit: "L/min", min: -100000, max: 100000 },
  spp: { tags: ["SPP"], scale: 1e-5, unit: "bar", min: -1.1, max: 2000 },
  downholePressure: { tags: ["DownholePressure"], scale: 1e-5, unit: "bar", min: -1.1, max: 3000 },
  chokePressure: { tags: ["ChokePressure"], scale: 1e-5, unit: "bar", min: -1.1, max: 2000 },
  bopPressure: { tags: ["BOPPressure"], scale: 1e-5, unit: "bar", min: -1.1, max: 3000 },
  pwdPressure: { tags: ["PWDPressure", "PWDAnnulusPressure"], scale: 1e-5, unit: "bar", min: -1.1, max: 3000 },
  mudReturnPressure: { tags: ["MudReturnPressure"], scale: 1e-5, unit: "bar", min: -1.1, max: 2000 },
  mudReturnDeltaP: { tags: ["MudReturnPressureDelta"], scale: 1e-5, unit: "bar", min: -500, max: 500 },
  ecd: { tags: ["DownholeECD", "AnnulusECD"], scale: 1e-3, unit: "SG", min: 0.5, max: 3.0 },
  pwdEcd: { tags: ["PWDECD"], scale: 1e-3, unit: "SG", min: 0.5, max: 3.0 },
  mudDensityIn: { tags: ["MudDensityIn"], scale: 1e-3, unit: "SG", min: 0.5, max: 3.0 },
  mudDensityOut: { tags: ["MudDensityOut"], scale: 1e-3, unit: "SG", min: 0.5, max: 3.0 },
  pitDensity: { tags: ["ActivePitDensity"], scale: 1e-3, unit: "SG", min: 0.5, max: 3.0 },
  pitVol: { tags: ["ActivePitVolume"], unit: "m³", min: 0, max: 5000 },
  liquidLevel: { tags: ["LiquidLevel"], unit: "m", min: -100, max: 15000 },
  influxMass: { tags: ["TotalInfluxMass"], unit: "kg", min: -1e6, max: 1e8 },
  rop: { tags: ["InstantaneousROP"], scale: 3600, unit: "m/h", min: -5, max: 500 },
  rpm: { tags: ["SurfaceRPM"], scale: 60, unit: "rpm", min: -50, max: 400 },
  torque: { tags: ["SurfaceTorque"], scale: 1e-3, unit: "kN·m", min: -20, max: 200 },
  wob: { tags: ["WOB"], scale: 1e-3, unit: "kN", min: -500, max: 2000 },
  hookLoad: { tags: ["HookLoad"], scale: 1e-3, unit: "kN", min: -100, max: 15000 },
  bitDepth: { tags: ["BitDepth"], unit: "m", min: 0, max: 15000 },
  holeDepth: { tags: ["TD"], unit: "m", min: 0, max: 15000 },
  topOfStringPosition: { tags: ["TopOfStringPosition", "BlockPosition"], unit: "m", min: -100, max: 200 },
  topOfStringVelocity: { tags: ["TopOfStringVelocity", "BlockVelocity"], unit: "m/s", min: -10, max: 10 },
  mudTempIn: { tags: ["FluidTemperatureIn"], offset: K_TO_C, unit: "°C", min: -60, max: 300 },
  mudTempOut: { tags: ["FluidTemperatureOut"], offset: K_TO_C, unit: "°C", min: -60, max: 300 },
  pitTemp: { tags: ["MudPitTemperature"], offset: K_TO_C, unit: "°C", min: -60, max: 300 },
  chokeOpening: { tags: ["ChokeOpening"], unit: "fraction", min: 0, max: 1.0001 },
  inSlips: { tags: ["StringInSlips"], unit: "bool", kind: "bool", min: 0, max: 1 },
};

/**
 * Normalised channel set accepted from generic connectors. The deployed connector does not
 * declare units (some aliases are field units, e.g. spp_psi, ecd_ppg), so only finiteness is
 * validated here; metric plausibility ranges would wrongly reject valid field-unit readings.
 */
export const CONNECTOR_CHANNELS = Object.fromEntries(
  Object.entries(OPENLAB_CHANNELS).map(([key, spec]) => [
    key,
    { tags: [key], kind: spec.kind, unit: "as reported", ...(spec.kind === "bool" ? { min: 0, max: 1 } : {}) },
  ])
);

function channelLookup(raw) {
  const channels = Array.isArray(raw) ? raw : raw?.channels || raw?.tags || raw?.data || raw?.values || [];
  const byName = new Map();
  for (const channel of channels) {
    if (!channel || typeof channel !== "object") continue;
    const name = (channel.name ?? channel.tag ?? channel.mnemonic ?? channel.id ?? "").toString();
    if (!name) continue;
    const value = channel.value !== undefined ? channel.value : channel.actualValue !== undefined ? channel.actualValue : channel.current !== undefined ? channel.current : channel.v;
    byName.set(name, value);
  }
  return byName;
}

/**
 * Apply a channel map to a lookup. Aliased tags are tried in order; the first tag that is
 * present (not missing) decides the quality, so a malformed primary tag is reported, not hidden.
 */
export function mapChannels(lookup, channelMap) {
  const values = {};
  const quality = {};
  const rejected = [];
  for (const [key, spec] of Object.entries(channelMap)) {
    let result = { value: null, quality: QUALITY.MISSING, reason: "Channel not reported" };
    let usedTag = null;
    let rawValue;
    for (const tag of spec.tags) {
      const raw = lookup.get(tag);
      const converted = convertMeasurement(raw, spec);
      if (converted.quality === QUALITY.MISSING) continue;
      result = converted;
      usedTag = tag;
      rawValue = raw;
      break;
    }
    values[key] = result.value;
    quality[key] = result.quality;
    if (result.quality === QUALITY.MALFORMED || result.quality === QUALITY.OUT_OF_RANGE) {
      rejected.push({ key, tag: usedTag, raw: rawValue, quality: result.quality, reason: result.reason });
    }
  }
  return { values, quality, rejected };
}

function summarise({ values, quality, rejected }) {
  const okCount = Object.values(quality).filter((q) => q === QUALITY.OK).length;
  if (okCount === 0) return null;
  const flowDelta = values.flowIn != null && values.flowOut != null ? values.flowOut - values.flowIn : null;
  return {
    ...values,
    flowDelta,
    _quality: { ...quality, flowDelta: flowDelta == null ? (quality.flowIn !== QUALITY.OK ? quality.flowIn : quality.flowOut) : QUALITY.OK },
    _rejected: rejected,
    qualityFlags: rejected.map((r) => `${r.key}:${r.quality}`),
    quality: rejected.length ? "degraded" : "live",
  };
}

/** Map an OpenLab snapshot (array of { name, value }) into a validated DrillSense sample, or null. */
export function mapOpenLabSnapshot(raw) {
  const sample = summarise(mapChannels(channelLookup(raw), OPENLAB_CHANNELS));
  return sample ? { ...sample, source: "openlab_api" } : null;
}

/** Validate an already-normalised connector sample ({ flowIn: 512, spp: 210, ... }). */
export function validateConnectorSample(data, sourceId = "connector") {
  if (!data || typeof data !== "object") return null;
  const lookup = new Map(Object.entries(data));
  const sample = summarise(mapChannels(lookup, CONNECTOR_CHANNELS));
  return sample ? { ...sample, source: sourceId } : null;
}

/** True when the channel on this sample carries a validated measurement. */
export const isGood = (sample, key) => sample?._quality?.[key] === QUALITY.OK && Number.isFinite(sample?.[key]);
