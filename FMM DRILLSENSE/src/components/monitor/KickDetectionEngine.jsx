const db = globalThis.__B44_DB__ || { auth:{ isAuthenticated: async()=>false, me: async()=>null }, entities:new Proxy({}, { get:()=>({ filter:async()=>[], get:async()=>null, create:async()=>({}), update:async()=>({}), delete:async()=>({}) }) }), integrations:{ Core:{ UploadFile:async()=>({ file_url:'' }) } } };

import { useEffect, useRef, useCallback } from "react";

// Sub-second kick detection thresholds
const THRESHOLDS = {
  flowDelta_warning: 8,       // GPM
  flowDelta_critical: 15,     // GPM
  pitGain_warning: 3,         // bbl
  pitGain_critical: 6,        // bbl
  gasSurge_warning: 150,      // units
  gasSurge_critical: 300,     // units
  sppDrop_warning: 150,       // PSI sudden drop
  sppDrop_critical: 300,      // PSI sudden drop
  ecdSpike: 0.5,              // ppg sudden rise
};

// Compute Z-score anomaly (statistical detection L2)
function zScore(value, history) {
  if (history.length < 10) return 0;
  const mean = history.reduce((a, b) => a + b, 0) / history.length;
  const std = Math.sqrt(history.reduce((a, b) => a + (b - mean) ** 2, 0) / history.length);
  return std === 0 ? 0 : Math.abs((value - mean) / std);
}

// Level 1: Rule-based instant detection
function ruleBasedDetect(latest, prev) {
  const alerts = [];

  if (!latest || !prev) return alerts;

  const flowDelta = (latest.flowOut || 0) - (latest.flowIn || 0);
  const pitGain = (latest.pitVol || 0) - (prev.pitVol || 0);
  const sppDrop = (prev.spp || 0) - (latest.spp || 0);

  if (flowDelta >= THRESHOLDS.flowDelta_critical) {
    alerts.push({
      type: "kick_detection",
      severity: "critical",
      title: "KICK DETECTED — Critical Flow Imbalance",
      description: `Flow Out exceeds Flow In by ${flowDelta.toFixed(1)} GPM. Immediate well control action required.`,
      parameter: "Flow Delta",
      actual_value: flowDelta,
      threshold_value: THRESHOLDS.flowDelta_critical,
      recommended_action: "STOP DRILLING. Close BOP. Perform flow check. Initiate well control procedure.",
      ai_confidence: 98,
      detection_level: "L1-Rule",
    });
  } else if (flowDelta >= THRESHOLDS.flowDelta_warning) {
    alerts.push({
      type: "gas_influx",
      severity: "warning",
      title: "Flow Imbalance Detected",
      description: `Flow Out exceeds Flow In by ${flowDelta.toFixed(1)} GPM. Monitor closely.`,
      parameter: "Flow Delta",
      actual_value: flowDelta,
      threshold_value: THRESHOLDS.flowDelta_warning,
      recommended_action: "Reduce pump rate. Perform flow check. Increase monitoring frequency.",
      ai_confidence: 85,
      detection_level: "L1-Rule",
    });
  }

  if (pitGain >= THRESHOLDS.pitGain_critical) {
    alerts.push({
      type: "kick_detection",
      severity: "emergency",
      title: "EMERGENCY — Rapid Pit Gain",
      description: `Pit volume gained ${pitGain.toFixed(1)} bbl in last interval. Confirmed kick indicator.`,
      parameter: "Pit Volume Gain",
      actual_value: pitGain,
      threshold_value: THRESHOLDS.pitGain_critical,
      recommended_action: "SHUT IN WELL IMMEDIATELY. Close BOP. Record SIDPP/SICP.",
      ai_confidence: 99,
      detection_level: "L1-Rule",
    });
  } else if (pitGain >= THRESHOLDS.pitGain_warning) {
    alerts.push({
      type: "pressure_anomaly",
      severity: "warning",
      title: "Pit Volume Gain Detected",
      description: `Pit volume increased ${pitGain.toFixed(1)} bbl. Possible influx developing.`,
      parameter: "Pit Gain",
      actual_value: pitGain,
      threshold_value: THRESHOLDS.pitGain_warning,
      recommended_action: "Perform flow check. Monitor pit volume trend closely.",
      ai_confidence: 82,
      detection_level: "L1-Rule",
    });
  }

  if (sppDrop >= THRESHOLDS.sppDrop_critical) {
    alerts.push({
      type: "pressure_anomaly",
      severity: "critical",
      title: "Critical SPP Drop Detected",
      description: `Standpipe pressure dropped ${sppDrop.toFixed(0)} PSI suddenly. Possible washout or string parting.`,
      parameter: "Standpipe Pressure",
      actual_value: latest.spp,
      threshold_value: prev.spp - THRESHOLDS.sppDrop_critical,
      recommended_action: "Check for bit washout. Perform pump test. Inspect string integrity.",
      ai_confidence: 90,
      detection_level: "L1-Rule",
    });
  }

  if ((latest.gas || 0) >= THRESHOLDS.gasSurge_critical) {
    alerts.push({
      type: "gas_influx",
      severity: "critical",
      title: "Critical Gas Surge",
      description: `Gas reading ${(latest.gas || 0).toFixed(0)} units — far above safe background levels.`,
      parameter: "Gas Units",
      actual_value: latest.gas,
      threshold_value: THRESHOLDS.gasSurge_critical,
      recommended_action: "Increase mud weight. Monitor gas trend. Prepare for possible well control event.",
      ai_confidence: 92,
      detection_level: "L1-Rule",
    });
  }

  return alerts;
}

// Level 2: Statistical anomaly (moving average Z-score)
function statisticalDetect(latest, flowHistory, sppHistory) {
  const alerts = [];

  const flowZ = zScore(latest.flowDelta || 0, flowHistory);
  const sppZ = zScore(latest.spp || 0, sppHistory);

  if (flowZ > 3.5) {
    alerts.push({
      type: "pressure_anomaly",
      severity: "warning",
      title: "Statistical Flow Anomaly (Z-Score Alert)",
      description: `Flow delta Z-score of ${flowZ.toFixed(2)} detected — ${flowZ.toFixed(1)}σ from historical mean.`,
      parameter: "Flow Delta (Statistical)",
      actual_value: latest.flowDelta,
      recommended_action: "Statistical anomaly detected. Verify all flow sensors. Monitor trend.",
      ai_confidence: Math.min(95, Math.round(flowZ * 20)),
      detection_level: "L2-Statistical",
    });
  }

  if (sppZ > 3) {
    alerts.push({
      type: "pressure_anomaly",
      severity: "warning",
      title: "Statistical Pressure Anomaly",
      description: `SPP Z-score ${sppZ.toFixed(2)} — statistically abnormal pressure reading detected.`,
      parameter: "SPP (Statistical)",
      actual_value: latest.spp,
      recommended_action: "Abnormal pressure detected statistically. Cross-check with physical gauges.",
      ai_confidence: Math.min(90, Math.round(sppZ * 18)),
      detection_level: "L2-Statistical",
    });
  }

  return alerts;
}

export default function KickDetectionEngine({ data, hiRateTick, enabled, wellId, wellName, onAlert }) {
  const prevDataRef = useRef(null);
  const alertCooldownRef = useRef({});
  const flowHistoryRef = useRef([]);
  const sppHistoryRef = useRef([]);
  const tickPrevRef = useRef(null);

  const shouldFireAlert = useCallback((key) => {
    const now = Date.now();
    const last = alertCooldownRef.current[key] || 0;
    if (now - last < 60000) return false;
    alertCooldownRef.current[key] = now;
    return true;
  }, []);

  const fireAlert = useCallback(async (alert) => {
    const key = `${alert.type}-${alert.detection_level}`;
    if (!shouldFireAlert(key)) return;
    onAlert?.(alert);
    await db.entities.Alert.create({
      well_id: wellId || "unknown",
      well_name: wellName || "Live Monitor",
      type: alert.type,
      severity: alert.severity,
      status: "active",
      title: alert.title,
      description: alert.description,
      parameter: alert.parameter,
      actual_value: alert.actual_value,
      threshold_value: alert.threshold_value,
      recommended_action: alert.recommended_action,
      ai_confidence: alert.ai_confidence,
    });
  }, [wellId, wellName, onAlert, shouldFireAlert]);

  // Sub-second rule-based detection (0.2s cadence) on interpolated tick
  useEffect(() => {
    if (!enabled || !hiRateTick) return;
    const prev = tickPrevRef.current;
    if (prev) {
      const fast = ruleBasedDetect(hiRateTick, prev).map(a => ({ ...a, detection_level: "L1-SubSec" }));
      fast.forEach(a => fireAlert(a));
    }
    tickPrevRef.current = hiRateTick;
  }, [hiRateTick, enabled, fireAlert]);

  // L1 + L2 on real polled history
  useEffect(() => {
    if (!enabled || data.length < 2) return;
    const latest = data[data.length - 1];
    const prev = data[data.length - 2];
    flowHistoryRef.current = data.slice(-60).map(d => d.flowDelta || 0);
    sppHistoryRef.current = data.slice(-60).map(d => d.spp || 0);
    const l1Alerts = ruleBasedDetect(latest, prevDataRef.current || prev);
    l1Alerts.forEach(a => fireAlert(a));
    if (data.length % 5 === 0) {
      const l2Alerts = statisticalDetect(latest, flowHistoryRef.current, sppHistoryRef.current);
      l2Alerts.forEach(a => fireAlert(a));
    }
    prevDataRef.current = latest;
  }, [data, enabled, fireAlert]);

  return null;
}
