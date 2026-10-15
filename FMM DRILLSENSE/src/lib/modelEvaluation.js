export function splitByGroup(rows, groupKey = "well_id") {
  const groups = new Map();
  for (const row of rows || []) { const key = row[groupKey] ?? "unknown"; if (!groups.has(key)) groups.set(key, []); groups.get(key).push(row); }
  return [...groups.entries()].map(([group, values]) => ({ group, values }));
}

export function classificationMetrics(rows, { actual = "actual", predicted = "predicted", positive = true } = {}) {
  let tp = 0, fp = 0, fn = 0, tn = 0;
  for (const row of rows || []) { const a = row[actual] === positive, p = row[predicted] === positive; if (a && p) tp++; else if (!a && p) fp++; else if (a && !p) fn++; else tn++; }
  const precision = tp + fp ? tp / (tp + fp) : null;
  const recall = tp + fn ? tp / (tp + fn) : null;
  return { tp, fp, fn, tn, precision, recall, false_alarm_rate: fp + tn ? fp / (fp + tn) : null, missed_event_rate: fn + tp ? fn / (fn + tp) : null };
}

export function warningLeadTime(rows, { warningAt = "warning_at", eventAt = "event_at" } = {}) {
  const values = (rows || []).map((row) => (new Date(row[eventAt]) - new Date(row[warningAt])) / 60000).filter(Number.isFinite);
  return { count: values.length, mean_minutes: values.length ? values.reduce((a, b) => a + b, 0) / values.length : null, values };
}
