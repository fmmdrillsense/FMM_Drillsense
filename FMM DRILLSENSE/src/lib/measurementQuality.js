export const QUALITY_STATUS = Object.freeze({ VALID: "valid", MISSING: "missing", STALE: "stale", SUSPECT: "suspect", ESTIMATED: "estimated", INVALID: "invalid" });

export function finiteSourceValue(value) {
  if (value === null || value === undefined || value === "") return null;
  const number = Number(value);
  return Number.isFinite(number) ? number : null;
}

export function convertMeasurement(value, convert, { min = -Infinity, max = Infinity } = {}) {
  const source = finiteSourceValue(value);
  if (source === null) return { value: null, quality: QUALITY_STATUS.MISSING, qualityFlag: "missing_source_value" };
  const normalized = convert(source);
  if (!Number.isFinite(normalized)) return { value: null, quality: QUALITY_STATUS.INVALID, qualityFlag: "non_finite_conversion" };
  if (normalized < min || normalized > max) return { value: null, quality: QUALITY_STATUS.SUSPECT, qualityFlag: "out_of_range" };
  return { value: normalized, quality: QUALITY_STATUS.VALID, qualityFlag: null };
}

export function sourceFreshness({ observedAt, receivedAt = Date.now(), sequenceId, previousSequenceId, maxAgeMs = 15000 } = {}) {
  const observed = observedAt == null ? null : Date.parse(observedAt);
  const received = typeof receivedAt === "number" ? receivedAt : Date.parse(receivedAt);
  const ageMs = Number.isFinite(observed) && Number.isFinite(received) ? Math.max(0, received - observed) : null;
  const repeated = sequenceId != null && previousSequenceId != null && String(sequenceId) === String(previousSequenceId);
  const clockProblem = ageMs != null && ageMs < -5000;
  const stale = ageMs != null && ageMs > maxAgeMs;
  return { ageMs, repeated, clockProblem, stale, connectionStatus: "connected", sourceStatus: clockProblem ? "clock_problem" : repeated ? "repeated" : stale ? "stale" : "fresh" };
}

export function buildMeasurement({ organizationId, wellId, sourceId, sourceChannel, observedAt, receivedAt = new Date().toISOString(), sequenceId, valueRaw, unitRaw, valueNormalized, unitNormalized, qualityStatus = QUALITY_STATUS.VALID, qualityFlag = null, mappingVersion = "1" }) {
  return { organization_id: organizationId ?? null, well_id: wellId ?? null, source_id: sourceId ?? null, source_channel: sourceChannel ?? null, observed_at: observedAt ?? null, received_at: receivedAt, sequence_id: sequenceId ?? null, value_raw: valueRaw ?? null, unit_raw: unitRaw ?? null, value_normalized: valueNormalized ?? null, unit_normalized: unitNormalized ?? null, quality_status: qualityStatus, quality_flag: qualityFlag, mapping_version: mappingVersion };
}
