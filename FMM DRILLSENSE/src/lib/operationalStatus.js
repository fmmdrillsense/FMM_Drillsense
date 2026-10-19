// Presentation helpers for operational status. They never change thresholds or detections.
export const WELL_STATUS = {
  drilling: { label: "Drilling", dot: "bg-success" },
  tripping: { label: "Tripping", dot: "bg-primary" },
  casing: { label: "Casing", dot: "bg-gray-500" },
  cementing: { label: "Cementing", dot: "bg-gray-500" },
  completed: { label: "Completed", dot: "bg-gray-400" },
  suspended: { label: "Suspended", dot: "bg-warning" },
  abandoned: { label: "Abandoned", dot: "bg-critical" },
};

export const RISK_STYLE = {
  low: "border-success/30 bg-success/5 text-success",
  moderate: "border-warning/30 bg-warning/5 text-warning",
  high: "border-critical/30 bg-critical/5 text-critical",
  critical: "border-critical bg-critical text-white",
};

export const SEVERITY_RANK = { emergency: 0, critical: 1, warning: 2, info: 3 };

const alertTime = (alert) => {
  const value = alert?.created_date || alert?.created_at;
  const time = value ? new Date(value).getTime() : NaN;
  return Number.isFinite(time) ? time : 0;
};

export const prioritizeAlerts = (alerts = []) =>
  [...alerts].sort((a, b) => {
    const rank = (SEVERITY_RANK[a?.severity] ?? 4) - (SEVERITY_RANK[b?.severity] ?? 4);
    return rank !== 0 ? rank : alertTime(b) - alertTime(a);
  });
