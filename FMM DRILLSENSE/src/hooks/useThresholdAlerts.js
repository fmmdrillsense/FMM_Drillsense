const db = globalThis.__B44_DB__ || { auth:{ isAuthenticated: async()=>false, me: async()=>null }, entities:new Proxy({}, { get:()=>({ filter:async()=>[], get:async()=>null, create:async()=>({}), update:async()=>({}), delete:async()=>({}) }) }), integrations:{ Core:{ UploadFile:async()=>({ file_url:'' }) } } };

import { useEffect, useRef, useCallback } from "react";

/**
 * Default thresholds — overridden by values persisted in PlatformConfig.
 */
const DEFAULT_THRESHOLDS = {
  pit_volume: 5,      // bbl gain
  flow_rate: 20,      // GPM delta
  spp_drop: 200,      // PSI drop
  gas_alarm: 100,     // gas units
  torque_spike: 15,   // kft-lb
  ecd_deviation: 0.5, // ppg
};

/**
 * How long (ms) to suppress repeat alerts for the same parameter.
 */
const COOLDOWN_MS = 5 * 60 * 1000; // 5 minutes

/**
 * Evaluate live data against thresholds and return any breaches.
 */
function detectBreaches(liveData, baselineData, thresholds) {
  const breaches = [];
  if (!liveData) return breaches;

  const t = { ...DEFAULT_THRESHOLDS, ...thresholds };

  // Flow delta (kick indicator)
  if (liveData.flowDelta != null && liveData.flowDelta > t.flow_rate) {
    breaches.push({
      param: "flow_delta",
      title: "Flow Imbalance Detected",
      description: `Flow delta is ${liveData.flowDelta.toFixed(1)} GPM — threshold is ${t.flow_rate} GPM. Possible wellbore influx.`,
      severity: liveData.flowDelta > t.flow_rate * 2 ? "critical" : "warning",
      type: "kick_detection",
      actual: liveData.flowDelta,
      threshold: t.flow_rate,
      recommended_action: "Perform a flow check. Prepare to shut-in the well if flow continues after pumps are stopped.",
    });
  }

  // Pit volume gain (use baseline from first reading)
  if (baselineData?.pitVol != null && liveData.pitVol != null) {
    const gain = liveData.pitVol - baselineData.pitVol;
    if (gain > t.pit_volume) {
      breaches.push({
        param: "pit_volume",
        title: "Pit Volume Gain",
        description: `Pit volume gained ${gain.toFixed(1)} bbl — threshold is ${t.pit_volume} bbl. Possible kick influx.`,
        severity: gain > t.pit_volume * 3 ? "critical" : "warning",
        type: "kick_detection",
        actual: gain,
        threshold: t.pit_volume,
        recommended_action: "Stop drilling, check for flow. Investigate potential kick.",
      });
    }
  }

  // Total gas
  if (liveData.gas != null && liveData.gas > t.gas_alarm) {
    breaches.push({
      param: "gas",
      title: "High Gas Reading",
      description: `Total gas is ${liveData.gas.toFixed(0)} units — threshold is ${t.gas_alarm}. Possible gas influx.`,
      severity: liveData.gas > t.gas_alarm * 3 ? "critical" : "warning",
      type: "gas_influx",
      actual: liveData.gas,
      threshold: t.gas_alarm,
      recommended_action: "Monitor gas trend. Reduce ROP and check flow balance.",
    });
  }

  // Torque spike
  if (liveData.torque != null && liveData.torque > t.torque_spike) {
    breaches.push({
      param: "torque",
      title: "High Torque Detected",
      description: `Torque is ${liveData.torque.toFixed(1)} kft-lb — threshold is ${t.torque_spike} kft-lb. Risk of drill string failure.`,
      severity: liveData.torque > t.torque_spike * 1.5 ? "critical" : "warning",
      type: "stuck_pipe",
      actual: liveData.torque,
      threshold: t.torque_spike,
      recommended_action: "Reduce WOB and RPM. Work the string gently. Monitor for stuck pipe.",
    });
  }

  return breaches;
}

/**
 * Hook: attach to the live data stream and fire alerts when thresholds are breached.
 * @param {object|null} liveData   — from useLiveData()
 * @param {string|null} wellName   — active well name for alert records
 * @param {string|null} wellId     — active well id
 * @param {string|null} userEmail  — current user email for notifications
 */
export function useThresholdAlerts({ liveData, wellName, wellId, userEmail }) {
  const cooldownRef = useRef({}); // { param: lastFiredTimestamp }
  const baselineRef = useRef(null); // first data snapshot for pit volume baseline
  const thresholdsRef = useRef(DEFAULT_THRESHOLDS);

  // Load persisted thresholds from PlatformConfig on mount
  useEffect(() => {
    db.entities.PlatformConfig.list().then(configs => {
      if (configs.length > 0 && configs[0].thresholds) {
        try {
          thresholdsRef.current = { ...DEFAULT_THRESHOLDS, ...JSON.parse(configs[0].thresholds) };
        } catch {
          // keep defaults
        }
      }
    });
  }, []);

  const fireAlert = useCallback(async (breach, well) => {
    const now = Date.now();
    const lastFired = cooldownRef.current[breach.param] || 0;
    if (now - lastFired < COOLDOWN_MS) return; // still in cooldown
    cooldownRef.current[breach.param] = now;

    // 1. Create alert entity record
    await db.entities.Alert.create({
      well_id: well?.id || "unknown",
      well_name: well?.name || wellName || "Unknown Well",
      type: breach.type,
      severity: breach.severity,
      status: "active",
      title: breach.title,
      description: breach.description,
      parameter: breach.param,
      threshold_value: breach.threshold,
      actual_value: breach.actual,
      recommended_action: breach.recommended_action,
      ai_confidence: 85,
    });

    // 2. Send email notification if we have a user email
    if (userEmail) {
      const severityLabel = breach.severity === "critical" ? "🔴 CRITICAL" : "🟡 WARNING";
      await db.integrations.Core.SendEmail({
        to: userEmail,
        from_name: "DrillSense Monitoring",
        subject: `${severityLabel} Alert: ${breach.title}`,
        body: `
DrillSense has detected a threshold breach on ${well?.name || wellName || "your well"}.

Alert: ${breach.title}
Severity: ${breach.severity.toUpperCase()}
Details: ${breach.description}

Recommended Action:
${breach.recommended_action}

Threshold: ${breach.threshold} | Actual: ${breach.actual?.toFixed ? breach.actual.toFixed(2) : breach.actual}
Time: ${new Date().toLocaleString()}

Please log in to DrillSense to investigate and acknowledge this alert.
        `.trim(),
      });
    }
  }, [wellName, userEmail]);

  useEffect(() => {
    if (!liveData) return;

    // Set baseline on first reading (for pit volume delta)
    if (!baselineRef.current) {
      baselineRef.current = liveData;
    }

    const breaches = detectBreaches(liveData, baselineRef.current, thresholdsRef.current);

    const well = wellId ? { id: wellId, name: wellName } : null;
    breaches.forEach(breach => fireAlert(breach, well));
  }, [liveData, wellId, wellName, fireAlert]);
}