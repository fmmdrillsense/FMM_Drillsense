import { useEffect, useRef, useCallback } from "react";
import db from "@/lib/db";
import { engineeringUnits as F } from "@/utils/engineeringUnits";

export const DEFAULT_THRESHOLDS = Object.freeze({ pit_volume: 5, flow_rate: 20, spp_drop: 200, gas_alarm: 100, torque_spike: 15, ecd_deviation: 0.5 });
const COOLDOWN_MS = 5 * 60 * 1000;
const finite = (v) => (v == null || !Number.isFinite(Number(v)) ? null : Number(v));

export function detectBreaches(live, baseline, thresholds = DEFAULT_THRESHOLDS, previous = null) {
  const breaches = [];
  if (!live) return breaches;
  const flowDelta = finite(live.flowDelta);
  const flow = flowDelta == null ? null : F.lpmToGpm(flowDelta);
  if (flow != null && Math.abs(flow) > thresholds.flow_rate) breaches.push({ param: "flow_delta", title: "Flow Imbalance Detected", description: `Flow delta is ${flow.toFixed(1)} GPM; threshold is ${thresholds.flow_rate} GPM.`, severity: Math.abs(flow) > thresholds.flow_rate * 2 ? "critical" : "warning", type: "flow_imbalance", actual: flow, threshold: thresholds.flow_rate, recommended_action: "Verify sensors and perform a flow check before taking action." });
  const pitDelta = baseline?.pitVol != null && live.pitVol != null ? F.m3ToBbl(Number(live.pitVol) - Number(baseline.pitVol)) : null;
  if (pitDelta != null && Math.abs(pitDelta) > thresholds.pit_volume) breaches.push({ param: "pit_volume", title: pitDelta > 0 ? "Pit Volume Gain" : "Pit Volume Loss", description: `Pit volume changed ${pitDelta.toFixed(1)} bbl; threshold is ${thresholds.pit_volume} bbl.`, severity: Math.abs(pitDelta) > thresholds.pit_volume * 3 ? "critical" : "warning", type: pitDelta > 0 ? "pit_gain" : "pit_loss", actual: pitDelta, threshold: thresholds.pit_volume, recommended_action: "Investigate pumps, surface transfers, and sensor quality; perform a flow check." });
  const gas = finite(live.gas);
  if (gas != null && gas > thresholds.gas_alarm) breaches.push({ param: "gas", title: "High Gas Reading", description: `Gas is ${gas.toFixed(0)} configured units; threshold is ${thresholds.gas_alarm}.`, severity: gas > thresholds.gas_alarm * 3 ? "critical" : "warning", type: "gas_reading", actual: gas, threshold: thresholds.gas_alarm, recommended_action: "Verify the gas channel and operating state; notify the drilling supervisor." });
  const torque = finite(live.torque) == null ? null : F.kNmToKftLb(live.torque);
  if (torque != null && torque > thresholds.torque_spike) breaches.push({ param: "torque", title: "High Torque Detected", description: `Torque is ${torque.toFixed(1)} kft-lb; threshold is ${thresholds.torque_spike} kft-lb.`, severity: "warning", type: "stuck_pipe", actual: torque, threshold: thresholds.torque_spike, recommended_action: "Review torque/drag trend and operating state with the drilling engineer." });
  const expectedEcd = finite(live.expectedEcd);
  const ecd = finite(live.ecd);
  if (expectedEcd != null && ecd != null && Math.abs(ecd - expectedEcd) > thresholds.ecd_deviation) breaches.push({ param: "ecd_deviation", title: "ECD Deviation", description: `ECD differs from expected by ${Math.abs(ecd - expectedEcd).toFixed(2)} SG; threshold is ${thresholds.ecd_deviation} SG.`, severity: Math.abs(ecd - expectedEcd) > thresholds.ecd_deviation * 2 ? "critical" : "warning", type: "ecd_deviation", actual: ecd - expectedEcd, threshold: thresholds.ecd_deviation, recommended_action: "Validate inputs, operating state and the engineering model before acting." });
  if (previous?.sourceStatus === "repeated" || previous?.sourceStatus === "stale" || previous?.sourceStatus === "clock_problem") breaches.push({ param: "data_quality", title: "Live Data Quality Issue", description: `Source data status is ${previous.sourceStatus}.`, severity: "warning", type: "data_quality", actual: null, threshold: null, recommended_action: "Check the rig source and do not treat stale or repeated samples as fresh evidence." });
  return breaches;
}

export function useThresholdAlerts({ liveData, wellName, wellId }) {
  const cooldown = useRef({});
  const baseline = useRef(null);
  const thresholds = useRef(DEFAULT_THRESHOLDS);
  useEffect(() => { db.entities.PlatformConfig.list().then((config) => { if (config[0]?.thresholds) try { thresholds.current = { ...DEFAULT_THRESHOLDS, ...JSON.parse(config[0].thresholds) }; } catch { /* keep defaults */ } }).catch(() => {}); }, []);
  const fire = useCallback(async (breach) => { if (Date.now() - (cooldown.current[breach.param] || 0) < COOLDOWN_MS) return; cooldown.current[breach.param] = Date.now(); try { await db.entities.Alert.create({ well_id: wellId || null, well_name: wellName || "Unknown Well", type: breach.type, severity: breach.severity, status: "active", title: breach.title, description: breach.description, parameter: breach.param, threshold_value: breach.threshold, actual_value: breach.actual, recommended_action: breach.recommended_action, ai_confidence: null }); } catch (error) { console.error("Could not persist threshold alert", error); } }, [wellId, wellName]);
  useEffect(() => { if (!liveData) return; if (!baseline.current) baseline.current = liveData; detectBreaches(liveData, baseline.current, thresholds.current, liveData.sourceQuality).forEach(fire); }, [liveData, fire]);
}
