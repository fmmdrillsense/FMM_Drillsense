import { convertMeasurement, QUALITY_STATUS } from "@/lib/measurementQuality";

const PA_TO_BAR = (v) => v / 1e5;
const KGM3_TO_SG = (v) => v / 1000;
const M3S_TO_LPM = (v) => v * 60000;
const K_TO_C = (v) => v - 273.15;
const SAME = (v) => v;

// [field, OpenLab channel names, conversion, plausible min, plausible max]
export const SCALAR_CHANNELS = [
  ["flowIn", ["FlowRateIn"], M3S_TO_LPM, 0, 100000],
  ["flowOut", ["FlowRateOut"], M3S_TO_LPM, 0, 100000],
  ["gas", ["GasFlowRateOut"], M3S_TO_LPM, 0, 1e7],
  ["reservoirInflow", ["ReservoirInflowRate"], M3S_TO_LPM, -1e6, 1e6],
  ["spp", ["SPP"], PA_TO_BAR, 0, 3000],
  ["downholePressure", ["DownholePressure"], PA_TO_BAR, 0, 5000],
  ["chokePressure", ["ChokePressure"], PA_TO_BAR, 0, 5000],
  ["bopPressure", ["BOPPressure"], PA_TO_BAR, 0, 5000],
  ["pwdPressure", ["PWDPressure", "PWDAnnulusPressure"], PA_TO_BAR, 0, 5000],
  ["mudReturnPressure", ["MudReturnPressure"], PA_TO_BAR, 0, 5000],
  ["mudReturnDeltaP", ["MudReturnPressureDelta"], PA_TO_BAR, -5000, 5000],
  ["ecd", ["DownholeECD", "AnnulusECD"], KGM3_TO_SG, 0, 3.5],
  ["pwdEcd", ["PWDECD"], KGM3_TO_SG, 0, 3.5],
  ["mudDensityIn", ["MudDensityIn"], KGM3_TO_SG, 0, 3.5],
  ["mudDensityOut", ["MudDensityOut"], KGM3_TO_SG, 0, 3.5],
  ["pitDensity", ["ActivePitDensity"], KGM3_TO_SG, 0, 3.5],
  ["pitVol", ["ActivePitVolume"], SAME, 0, 100000],
  ["liquidLevel", ["LiquidLevel"], SAME, -100000, 100000],
  ["influxMass", ["TotalInfluxMass"], SAME, -1e9, 1e9],
  ["rop", ["InstantaneousROP"], (v) => v * 3600, -1000, 1000],
  ["rpm", ["SurfaceRPM"], (v) => v * 60, -1000, 1000],
  ["torque", ["SurfaceTorque"], (v) => v / 1000, -1000, 1000],
  ["wob", ["WOB"], (v) => v / 1000, -10000, 100000],
  ["hookLoad", ["HookLoad"], (v) => v / 1000, -10000, 100000],
  ["bitDepth", ["BitDepth"], SAME, 0, 20000],
  ["holeDepth", ["TD"], SAME, 0, 20000],
  ["topOfStringPosition", ["TopOfStringPosition", "BlockPosition"], SAME, -1000, 20000],
  ["topOfStringVelocity", ["TopOfStringVelocity", "BlockVelocity"], SAME, -100, 100],
  ["mudTempIn", ["FluidTemperatureIn"], K_TO_C, -100, 300],
  ["mudTempOut", ["FluidTemperatureOut"], K_TO_C, -100, 300],
  ["pitTemp", ["MudPitTemperature", "ActivePitTemperature"], K_TO_C, -100, 300],
  ["chokeOpening", ["ChokeOpening"], SAME, 0, 100],
  ["inSlips", ["StringInSlips"], SAME, 0, 1],
];

// Depth-profile channels (arrays along the wellbore).
export const PROFILE_CHANNELS = {
  cuttingsConcentration: { keys: ["CuttingsMassFractionTransient", "CuttingsMassFraction"], convert: SAME, unit: "fraction" },
  cuttingsBedHeight: { keys: ["CuttingsBedHeight"], convert: SAME, unit: "m" },
  annulusDensity: { keys: ["AnnulusDensity"], convert: KGM3_TO_SG, unit: "SG" },
  drillstringDensity: { keys: ["DrillstringDensity"], convert: KGM3_TO_SG, unit: "SG" },
  gasVolumeFraction: { keys: ["GasVolumeFraction"], convert: SAME, unit: "fraction" },
  annulusEcd: { keys: ["AnnulusECD"], convert: KGM3_TO_SG, unit: "SG" },
  annulusMassRate: { keys: ["AnnulusMassRate", "AnnulusMassFlowRate"], convert: SAME, unit: "kg/s" },
  drillstringMassRate: { keys: ["DrillstringMassRate", "DrillstringMassFlowRate"], convert: SAME, unit: "kg/s" },
  annulusVelocity: { keys: ["AnnulusFluidVelocity"], convert: SAME, unit: "m/s" },
  drillstringVelocity: { keys: ["DrillstringFluidVelocity"], convert: SAME, unit: "m/s" },
  annulusPressure: { keys: ["AnnulusPressure"], convert: PA_TO_BAR, unit: "bar" },
  drillstringPressure: { keys: ["DrillstringPressure"], convert: PA_TO_BAR, unit: "bar" },
  annulusTemperature: { keys: ["AnnulusTemperature"], convert: K_TO_C, unit: "°C" },
  drillstringTemperature: { keys: ["DrillstringTemperature"], convert: K_TO_C, unit: "°C" },
  drillstringTension: { keys: ["DrillstringTension"], convert: (v) => v / 1000, unit: "kN" },
  drillstringTorque: { keys: ["DrillstringTorque"], convert: (v) => v / 1000, unit: "kNm" },
};

const DEPTH_AXIS_KEYS = ["ProfileDepth", "Depths", "MeasuredDepth", "DepthProfile", "Depth"];

const toNumberArray = (value) => {
  const arr = Array.isArray(value) ? value : Array.isArray(value?.values) ? value.values : null;
  if (!arr) return null;
  return arr.map((x) => (x === null || x === undefined || x === "" || !Number.isFinite(Number(x)) ? null : Number(x)));
};

function readChannels(raw) {
  const list = Array.isArray(raw) ? raw : raw?.channels || raw?.tags || raw?.data || raw?.values || [];
  const values = new Map();
  const meta = new Map();
  if (Array.isArray(list)) {
    for (const c of list) {
      const name = (c?.name ?? c?.tag ?? c?.mnemonic ?? c?.id ?? "").toString();
      if (!name) continue;
      values.set(name, c.value ?? c.actualValue ?? c.current ?? c.v ?? c.values ?? null);
      meta.set(name, c);
    }
  } else if (list && typeof list === "object") {
    for (const [name, value] of Object.entries(list)) values.set(name, value);
  }
  return { values, meta };
}

function extractProfiles(values, meta, bitDepth) {
  let depthAxis = null;
  for (const key of DEPTH_AXIS_KEYS) {
    const d = toNumberArray(values.get(key));
    if (d?.length) { depthAxis = d; break; }
  }
  const profiles = {};
  for (const [field, def] of Object.entries(PROFILE_CHANNELS)) {
    for (const key of def.keys) {
      const rawValue = values.get(key);
      const series = toNumberArray(rawValue);
      if (!series?.length) continue;
      const own = toNumberArray(meta.get(key)?.depths) || toNumberArray(rawValue?.depths);
      let depths = own?.length === series.length ? own : depthAxis?.length === series.length ? depthAxis : null;
      let depthEstimated = false;
      if (!depths && Number.isFinite(bitDepth) && bitDepth > 0 && series.length > 1) {
        depths = series.map((_, i) => (bitDepth * i) / (series.length - 1));
        depthEstimated = true;
      }
      if (!depths) break;
      profiles[field] = {
        unit: def.unit,
        depthEstimated,
        points: series
          .map((v, i) => ({ depth: depths[i], value: v == null ? null : def.convert(v) }))
          .filter((p) => Number.isFinite(p.depth) && Number.isFinite(p.value)),
      };
      break;
    }
  }
  return profiles;
}

export function mapOpenLabData(raw, receivedAt = new Date().toISOString()) {
  const { values, meta } = readChannels(raw);
  const getScalar = (keys) => {
    for (const key of keys) {
      const v = values.get(key);
      if (v === null || v === undefined || v === "" || typeof v === "object") continue;
      if (Number.isFinite(Number(v))) return Number(v);
    }
    return null;
  };
  const mapped = {
    time: receivedAt,
    observedAt: raw?.observed_at || raw?.observedAt || raw?.timestamp || null,
    receivedAt,
    sequenceId: raw?.sequence_id ?? raw?.sequenceId ?? raw?.timestep ?? raw?.timeStep ?? null,
    flowDelta: null,
    source: "openlab_api",
    quality: QUALITY_STATUS.VALID,
    channelQuality: {},
  };
  for (const [field, keys, convert, min, max] of SCALAR_CHANNELS) {
    const result = convertMeasurement(getScalar(keys), convert, { min, max });
    mapped[field] = result.value;
    if (result.quality === QUALITY_STATUS.SUSPECT || result.quality === QUALITY_STATUS.INVALID) mapped.channelQuality[field] = result.qualityFlag;
  }
  if (mapped.flowIn != null && mapped.flowOut != null) mapped.flowDelta = mapped.flowOut - mapped.flowIn;
  mapped.profiles = extractProfiles(values, meta, mapped.bitDepth);
  const hasData = SCALAR_CHANNELS.some(([field]) => typeof mapped[field] === "number") || Object.keys(mapped.profiles).length > 0;
  return hasData ? mapped : null;
}
