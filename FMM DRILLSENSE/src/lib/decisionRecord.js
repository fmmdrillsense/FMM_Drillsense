export const RECORD_KINDS = Object.freeze({ measurement: "measurement", interpretation: "interpretation", prediction: "prediction", confirmed_event: "confirmed_event" });

export function dataQuality({ source, observedAt, receivedAt, units, missing = [], sensorStatus = "unknown" } = {}) {
  const observed = observedAt ? new Date(observedAt) : null;
  const received = receivedAt ? new Date(receivedAt) : null;
  return { source: source || "unknown", observed_at: observed?.toISOString() || null, received_at: received?.toISOString() || null, units: units || {}, missing_values: missing, sensor_status: sensorStatus, freshness_seconds: observed && received ? Math.max(0, (received - observed) / 1000) : null };
}

export function shouldAbstain({ requiredInputs = [], values = {}, staleAfterSeconds, freshnessSeconds, hardConstraintViolation = false, conflictingMeasurements = false, validatedRange = true } = {}) {
  const missing = requiredInputs.filter((key) => values[key] == null || values[key] === "");
  const stale = staleAfterSeconds != null && freshnessSeconds != null && freshnessSeconds > staleAfterSeconds;
  const reasons = [];
  if (missing.length) reasons.push(`missing_inputs:${missing.join(",")}`);
  if (stale) reasons.push("stale_data");
  if (hardConstraintViolation) reasons.push("hard_constraint_violation");
  if (conflictingMeasurements) reasons.push("conflicting_measurements");
  if (!validatedRange) reasons.push("outside_validated_range");
  return { abstain: reasons.length > 0, reasons };
}

export function createDecisionRecord({ episodeId, organizationId, recommendation, evidence = [], options = [], constraints = [], modelVersion = null, uncertainty = {}, abstention = null } = {}) {
  const abstained = Boolean(abstention?.abstain);
  return { organization_id: organizationId, episode_id: episodeId, recommendation: abstained ? "No recommendation: insufficient validated evidence" : recommendation, evidence, options, constraints, model_version: modelVersion, uncertainty, abstained, abstention_reason: abstention?.reasons?.join(";") || null, status: abstained ? "abstained" : "proposed" };
}
