import { useEffect, useRef, useCallback } from "react";
import db from "@/lib/db";
import { engineeringUnits as F } from "@/utils/engineeringUnits";

export const DEFAULT_THRESHOLDS = Object.freeze({ pit_volume: 5, flow_rate: 20, spp_drop: 200, gas_alarm: 100, torque_spike: 15, ecd_deviation: 0.5 });
const COOLDOWN_MS = 5 * 60 * 1000;
const PIT_BASELINE_MS = 30 * 1000;
const finite = (v) => (v == null || !Number.isFinite(Number(v)) ? null : Number(v));

export function detectBreaches(live, baseline, thresholds = DEFAULT_THRESHOLDS, quality = null) {
  const breaches = [];
  if (!live) return breaches;
  const flowDelta = finite(live.flowDelta);
  const flow = flowDelta == null ? null : F.lpmToGpm(flowDelta);
  // Positive flow delta can indicate influx; negative flow delta can indicate losses.
  // Both are investigation prompts and must be checked against pump state and rig operations.
  if (flow != null && flow > thresholds.flow_rate) breaches.push({ param: "flow_delta", title: "Flow Imbalance Detected", description: `Flow out exceeds flow in by ${flow.toFixed(1)} GPM; review the trend and verify with a flow check.`, severity: flow > thresholds.flow_rate * 2 ? "critical" : "warning", type: "flow_imbalance", actual: flow, threshold: thresholds.flow_rate, recommended_action: "Verify sensors, pump state, and perform a flow check under the approved rig procedure." });
  else if (flow != null && flow < -thresholds.flow_rate) breaches.push({ param: "flow_delta", title: "Flow Deficit Detected", description: `Flow in exceeds flow out by ${Math.abs(flow).toFixed(1)} GPM; investigate possible losses and verify the operating state.`, severity: Math.abs(flow) > thresholds.flow_rate * 2 ? "critical" : "warning", type: "flow_deficit", actual: flow, threshold: -thresholds.flow_rate, recommended_action: "Check active pits, surface transfers, pump state and sensor validity; follow the approved loss-response procedure." });

  const priorPit = finite(baseline?.pitVol);
  const currentPit = finite(live.pitVol);
  const pitDelta = priorPit != null && currentPit != null ? F.m3ToBbl(currentPit - priorPit) : null;
  if (pitDelta != null && Math.abs(pitDelta) > thresholds.pit_volume) breaches.push({ param: "pit_volume", title: pitDelta > 0 ? "Pit Volume Gain" : "Pit Volume Loss", description: `Pit volume changed ${pitDelta.toFixed(1)} bbl within the comparison window; threshold is ${thresholds.pit_volume} bbl.`, severity: Math.abs(pitDelta) > thresholds.pit_volume * 3 ? "critical" : "warning", type: pitDelta > 0 ? "pit_gain" : "pit_loss", actual: pitDelta, threshold: thresholds.pit_volume, recommended_action: "Check pumps, surface transfers, and sensor quality; verify using the approved flow-check procedure." });

  const previousSpp = finite(baseline?.spp);
  const currentSpp = finite(live.spp);
  const sppDropPsi = previousSpp != null && currentSpp != null ? F.barToPsi(previousSpp - currentSpp) : null;
  if (sppDropPsi != null && sppDropPsi > thresholds.spp_drop) breaches.push({ param: "spp_drop", title: "Standpipe Pressure Drop", description: `SPP dropped ${sppDropPsi.toFixed(0)} psi since the previous sample; threshold is ${thresholds.spp_drop} psi.`, severity: sppDropPsi > thresholds.spp_drop * 2 ? "critical" : "warning", type: "spp_drop", actual: sppDropPsi, threshold: thresholds.spp_drop, recommended_action: "Check pump state and sensor validity; investigate using the approved operating procedure." });

  const gas = finite(live.gas);
  if (gas != null && gas > thresholds.gas_alarm) breaches.push({ param: "gas", title: "High Gas Flow Reading", description: `Gas flow is ${gas.toFixed(0)} L/min; threshold is ${thresholds.gas_alarm} L/min. This is a single-channel flag, not a kick diagnosis.`, severity: gas > thresholds.gas_alarm * 3 ? "critical" : "warning", type: "gas_reading", actual: gas, threshold: thresholds.gas_alarm, recommended_action: "Verify the gas channel and rig state, then review alongside independent indicators with the drilling supervisor." });

  const torque = finite(live.torque) == null ? null : F.kNmToKftLb(live.torque);
  if (torque != null && torque > thresholds.torque_spike) breaches.push({ param: "torque", title: "High Torque Reading", description: `Torque is ${torque.toFixed(1)} kft-lb; threshold is ${thresholds.torque_spike} kft-lb.`, severity: "warning", type: "stuck_pipe", actual: torque, threshold: thresholds.torque_spike, recommended_action: "Review torque/drag trends and operating state with the drilling engineer." });

  const expectedEcd = finite(live.expectedEcd);
  const ecd = finite(live.ecd);
  if (expectedEcd != null && ecd != null && Math.abs(ecd - expectedEcd) > thresholds.ecd_deviation) breaches.push({ param: "ecd_deviation", title: "ECD Deviation", description: `ECD differs from expected by ${Math.abs(ecd - expectedEcd).toFixed(2)} SG; threshold is ${thresholds.ecd_deviation} SG.`, severity: Math.abs(ecd - expectedEcd) > thresholds.ecd_deviation * 2 ? "critical" : "warning", type: "ecd_deviation", actual: ecd - expectedEcd, threshold: thresholds.ecd_deviation, recommended_action: "Validate inputs, operating state, and the engineering model before acting." });

  const qualityFlags = [];
  if (quality?.stale || quality?.sourceStatus === "stale") qualityFlags.push("stale");
  if (quality?.repeated || quality?.sourceStatus === "repeated") qualityFlags.push("repeated");
  if (quality?.clockProblem || quality?.clock_problem || quality?.sourceStatus === "clock_problem") qualityFlags.push("clock problem");
  if (qualityFlags.length) breaches.push({ param: "data_quality", title: "Live Data Quality Issue", description: `Source data is ${qualityFlags.join(", ")}. Do not treat this sample as fresh evidence.`, severity: "warning", type: "data_quality", actual: null, threshold: null, recommended_action: "Check the rig source, timestamp, and sensor status before interpreting this reading." });
  return breaches;
}

export function useThresholdAlerts({ liveData, wellName, wellId }) {
  const cooldown = useRef({});
  const previousSample = useRef(null);
  const pitWindow = useRef(null);
  const thresholds = useRef(DEFAULT_THRESHOLDS);
  useEffect(() => { db.entities.PlatformConfig.list().then((config) => { if (config[0]?.thresholds) try { thresholds.current = { ...DEFAULT_THRESHOLDS, ...JSON.parse(config[0].thresholds) }; } catch { /* keep defaults */ } }).catch(() => {}); }, []);
  const fire = useCallback(async (breach) => { if (Date.now() - (cooldown.current[breach.param] || 0) < COOLDOWN_MS) return; cooldown.current[breach.param] = Date.now(); try { await db.entities.Alert.create({ well_id: wellId || null, well_name: wellName || "Unknown Well", type: breach.type, severity: breach.severity, status: "active", title: breach.title, description: breach.description, parameter: breach.param, threshold_value: breach.threshold, actual_value: breach.actual, recommended_action: breach.recommended_action, ai_confidence: null }); } catch (error) { console.error("Could not persist threshold alert", error); } }, [wellId, wellName]);
  useEffect(() => {
    if (!liveData) return;
    const now = Date.now();
    if (!previousSample.current) {
      previousSample.current = liveData;
      pitWindow.current = { sample: liveData, startedAt: now };
      return;
    }
    if (!pitWindow.current) pitWindow.current = { sample: previousSample.current, startedAt: now };
    const baseline = { ...previousSample.current, pitVol: pitWindow.current.sample?.pitVol };
    detectBreaches(liveData, baseline, thresholds.current, liveData.sourceQuality).forEach(fire);
    previousSample.current = liveData;
    if (now - pitWindow.current.startedAt >= PIT_BASELINE_MS) pitWindow.current = { sample: liveData, startedAt: now };
  }, [liveData, fire]);
}
