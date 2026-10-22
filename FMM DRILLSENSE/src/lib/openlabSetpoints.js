// Converts the values typed into the control panel (field units) into the SI setpoints OpenLab expects.
// Only fields that are present are converted, so changing one value never resets the others.

export const LIFT_PUMP_MODES = ["Bypass", "Flow rate", "Lift delta pressure", "Lift pressure", "Bottom hole pressure", "PWD pressure", "Bottom hole ECD", "PWD ECD"];
export const CHOKE_MODES = ["Manual", "Choke delta pressure", "Stand pipe pressure", "PWD pressure", "PWD ECD"];

const present = (v) => v !== "" && v != null;

// field key -> [label, minimum, maximum]
const LIMITS = {
  MainPumpFlowRate: ["Main pump rate", 0, 20000],
  SurfaceRPM: ["Surface RPM", 0, 400],
  TopOfStringVelocity: ["Top of string speed", -10, 10],
  ROPSetpoint: ["ROP setpoint", 0, 500],
  WOBSetpoint: ["WOB setpoint", 0, 2000],
  LiftPumpFlowRate: ["Lift pump rate", 0, 20000],
  ChokeOpening: ["Choke opening", 0, 100],
  LowerTripHeight: ["Lower trip height", 0, 100],
  UpperTripHeight: ["Upper trip height", 0, 100],
};

export function buildOpenLabSetpoints(data = {}) {
  const si = {};
  const errors = [];

  const number = (key) => {
    if (!present(data[key])) return null;
    const [label, min, max] = LIMITS[key];
    const value = Number(data[key]);
    if (!Number.isFinite(value)) { errors.push(`${label} must be a number.`); return null; }
    if (value < min || value > max) { errors.push(`${label} must be between ${min} and ${max}.`); return null; }
    return value;
  };

  const pump = number("MainPumpFlowRate"); if (pump != null) si.FlowRateIn = pump / 60000; // L/min -> m3/s
  const rpm = number("SurfaceRPM"); if (rpm != null) si.SurfaceRPM = rpm / 60; // rpm -> rev/s
  const tos = number("TopOfStringVelocity"); if (tos != null) si.TopOfStringVelocity = tos; // m/s
  if (data.AutoDrillerMode) si.WOBAutoDriller = data.AutoDrillerMode === "WOB";
  const rop = number("ROPSetpoint"); if (rop != null) si.DesiredROP = rop / 3600; // m/h -> m/s
  const wob = number("WOBSetpoint"); if (wob != null) si.DesiredWOB = wob * 1000; // kN -> N
  if (data.BOPMode) si.BopChokeOpening = data.BOPMode === "Open" ? 1 : 0;
  if (data.LiftPumpControlMode) {
    const index = LIFT_PUMP_MODES.indexOf(data.LiftPumpControlMode);
    if (index < 0) errors.push("Unknown lift pump mode."); else si.LiftPumpControlMode = index;
  }
  const lift = number("LiftPumpFlowRate"); if (lift != null) si.LiftPumpFlowRate = lift / 60000;
  if (data.ChokeControlMode) {
    const index = CHOKE_MODES.indexOf(data.ChokeControlMode);
    if (index < 0) errors.push("Unknown choke control mode."); else si.MPDControlMode = index;
  }
  // The panel shows the choke in percent, so 1 means 1% (not fully open).
  const choke = number("ChokeOpening");
  if (choke != null) { si.RigChokeOpening = choke / 100; si.ChokeOpening = choke / 100; }
  if (data.ActivePit) { si.MainPitMainPump = data.ActivePit === "Main"; si.MainPitReturn = data.ActivePit === "Return pit"; }
  if (typeof data.ControlMainPit === "boolean") si.ControlMainPit = data.ControlMainPit;
  if (typeof data.ContinuousCirculation === "boolean") si.UseContinuousCirculationSystem = data.ContinuousCirculation;
  if (typeof data.UseAutoConnection === "boolean") si.UseAutoConnection = data.UseAutoConnection;
  const lower = number("LowerTripHeight"); if (lower != null) si.LowerTripHeight = lower;
  const upper = number("UpperTripHeight"); if (upper != null) si.UpperTripHeight = upper;

  return { payload: si, errors };
}
