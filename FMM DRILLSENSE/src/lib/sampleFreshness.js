/**
 * Live-data freshness.
 *
 * Every sample carries two clocks:
 *  - observed_at:     when the SOURCE says the measurement was taken (null if the source gives no timestamp)
 *  - received_at:     when DrillSense received it
 * plus source_sequence (e.g. OpenLab time step) when the source provides one.
 *
 * A poll that returns the same sequence / the same observed_at as the previous accepted sample
 * proves the connection is up but NOT that the rig measurement is new. Such responses are
 * classified as repeats and are not appended to history or fed to detectors.
 */

export const FRESHNESS_DEFAULTS = Object.freeze({
  staleAfterMs: 15000,
  maxDelayMs: 10000,
  futureToleranceMs: 5000,
  channelLossAfterMs: 15000,
});

export const FRESHNESS_STATUS = Object.freeze({
  NO_DATA: "no_data",
  FRESH: "fresh",
  STALE: "stale",
  REPEATING: "repeating",
  DELAYED: "delayed",
  CLOCK_ERROR: "clock_error",
});

/** Parse a source timestamp (ISO string, Date, epoch ms or epoch s) to epoch ms, or null. */
export function parseSourceTimestamp(value) {
  if (value === null || value === undefined || value === "") return null;
  if (value instanceof Date) return Number.isFinite(value.getTime()) ? value.getTime() : null;
  if (typeof value === "number") {
    if (!Number.isFinite(value) || value <= 0) return null;
    return value < 1e11 ? Math.round(value * 1000) : Math.round(value);
  }
  if (typeof value === "string") {
    const trimmed = value.trim();
    if (/^\d+(\.\d+)?$/.test(trimmed)) return parseSourceTimestamp(Number(trimmed));
    const ms = Date.parse(trimmed);
    return Number.isFinite(ms) ? ms : null;
  }
  return null;
}

const finiteOrNull = (value) => (value === null || value === undefined || value === "" ? null : Number.isFinite(Number(value)) ? Number(value) : null);

/** Attach observed/received clocks and sequence to a mapped sample. */
export function stampSample(mapped, { receivedAt = Date.now(), observedAt = null, sequence = null, sourceClock = null } = {}) {
  const observedMs = parseSourceTimestamp(observedAt);
  const seq = finiteOrNull(sequence);
  const iso = (ms) => (ms == null ? null : new Date(ms).toISOString());
  return {
    ...mapped,
    observed_at: iso(observedMs),
    received_at: iso(receivedAt),
    source_sequence: seq,
    source_clock: sourceClock || (observedMs != null ? "source_timestamp" : seq != null ? "sequence_only" : "none"),
    time: iso(observedMs ?? receivedAt),
    _observedMs: observedMs,
    _receivedMs: receivedAt,
    _t: receivedAt,
  };
}

/** Compare a newly received sample with the last ACCEPTED sample. */
export function classifySample(sample, previous, options = {}) {
  const opts = { ...FRESHNESS_DEFAULTS, ...options };
  const issues = [];
  const observed = sample?._observedMs ?? null;
  const received = sample?._receivedMs ?? null;
  let isNew = true;
  if (observed == null) issues.push("no_source_timestamp");
  if (observed != null && received != null) {
    if (observed - received > opts.futureToleranceMs) issues.push("clock_ahead");
    else if (received - observed > opts.maxDelayMs) issues.push("delayed");
  }
  if (previous) {
    const seq = sample?.source_sequence;
    const prevSeq = previous.source_sequence;
    if (seq != null && prevSeq != null) {
      if (seq === prevSeq) { issues.push("repeated_sequence"); isNew = false; }
      else if (seq < prevSeq) { issues.push("sequence_regressed"); isNew = false; }
    }
    const prevObserved = previous._observedMs ?? null;
    if (isNew && observed != null && prevObserved != null) {
      if (observed === prevObserved) { issues.push("repeated_timestamp"); isNew = false; }
      else if (observed < prevObserved) { issues.push("out_of_order"); isNew = false; }
    }
  }
  return { isNew, issues };
}

export function updateChannelPresence(presence, sample, receivedAt) {
  const next = { ...(presence || {}) };
  for (const [key, quality] of Object.entries(sample?._quality || {})) {
    if (quality === "ok") next[key] = receivedAt;
    else if (!(key in next)) next[key] = null;
  }
  return next;
}

export function disconnectedChannels(presence, now, lossAfterMs = FRESHNESS_DEFAULTS.channelLossAfterMs) {
  return Object.entries(presence || {}).filter(([, lastOk]) => lastOk != null && now - lastOk > lossAfterMs).map(([key]) => key);
}

/** Overall stream health, independent of connection status. */
export function assessFreshness({ latest, lastResponseAt = null, lastIssues = [], repeatCount = 0, presence = {}, now = Date.now(), options = {} } = {}) {
  const opts = { ...FRESHNESS_DEFAULTS, ...options };
  if (!latest) {
    return { status: FRESHNESS_STATUS.NO_DATA, sourceAgeMs: null, newSampleAgeMs: null, responseAgeMs: lastResponseAt ? now - lastResponseAt : null, clock: null, issues: lastIssues, repeatCount, disconnected: [] };
  }
  const observed = latest._observedMs ?? null;
  const sourceAgeMs = observed != null ? now - observed : null;
  const newSampleAgeMs = latest._receivedMs != null ? now - latest._receivedMs : null;
  const responseAgeMs = lastResponseAt ? now - lastResponseAt : null;
  const disconnected = disconnectedChannels(presence, now, opts.channelLossAfterMs);
  const issues = [...new Set([...(lastIssues || []), ...(disconnected.length ? ["sensor_disconnected"] : [])])];
  const effectiveAge = sourceAgeMs ?? newSampleAgeMs;
  let status = FRESHNESS_STATUS.FRESH;
  if (issues.includes("clock_ahead")) status = FRESHNESS_STATUS.CLOCK_ERROR;
  else if (effectiveAge != null && effectiveAge > opts.staleAfterMs) status = repeatCount > 0 ? FRESHNESS_STATUS.REPEATING : FRESHNESS_STATUS.STALE;
  else if (issues.includes("delayed")) status = FRESHNESS_STATUS.DELAYED;
  return { status, sourceAgeMs, newSampleAgeMs, responseAgeMs, clock: latest.source_clock || null, issues, repeatCount, disconnected };
}

export const isUsableForDetection = (freshness) => freshness?.status === FRESHNESS_STATUS.FRESH;

export const FRESHNESS_COPY = {
  no_data: { label: "No source data yet", tone: "neutral" },
  fresh: { label: "Source data current", tone: "ok" },
  stale: { label: "Source data stale", tone: "warning" },
  repeating: { label: "Source repeating old sample", tone: "warning" },
  delayed: { label: "Source data delayed", tone: "warning" },
  clock_error: { label: "Source clock error", tone: "critical" },
};
