// Shared chart styling for the white enterprise theme.
// Colours are presentation only; they never change the plotted values.
export const CHART_COLORS = {
  blue: "#2563EB",
  charcoal: "#111827",
  slate: "#475569",
  teal: "#0F766E",
  violet: "#6D28D9",
  amber: "#B45309",
  red: "#DC2626",
  green: "#15803D",
};

export const SERIES_COLORS = ["#2563EB", "#111827", "#0F766E", "#6D28D9", "#B45309", "#475569", "#0369A1", "#BE185D"];

export const GRID_STROKE = "#E5E7EB";
export const AXIS_STROKE = "#D1D5DB";
export const AXIS_TICK = { fontSize: 12, fill: "#4B5563" };

export const TOOLTIP_STYLE = {
  background: "#FFFFFF",
  border: "1px solid #E5E7EB",
  borderRadius: 6,
  boxShadow: "0 4px 12px rgba(17, 24, 39, 0.08)",
  color: "#111827",
  fontSize: 12,
};

export const formatClock = (value) => {
  if (value == null) return "";
  const date = typeof value === "number" ? new Date(value) : new Date(String(value));
  if (Number.isNaN(date.getTime())) return String(value);
  return date.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", second: "2-digit" });
};

export const formatNumber = (value, digits = 1) => {
  const number = Number(value);
  if (value == null || value === "" || !Number.isFinite(number)) return null;
  return number.toLocaleString(undefined, { minimumFractionDigits: digits, maximumFractionDigits: digits });
};

export const formatAge = (timestamp, now = Date.now()) => {
  if (!timestamp) return "No samples yet";
  const seconds = Math.max(0, Math.round((now - new Date(timestamp).getTime()) / 1000));
  if (!Number.isFinite(seconds)) return "Unknown";
  if (seconds < 5) return "Just now";
  if (seconds < 60) return `${seconds}s ago`;
  const minutes = Math.round(seconds / 60);
  if (minutes < 60) return `${minutes} min ago`;
  const hours = Math.round(minutes / 60);
  return `${hours} h ago`;
};
