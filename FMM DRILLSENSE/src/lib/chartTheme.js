import { createElement } from "react";

// Shared chart styling: white canvas, deep-sea-blue structure, white bold numbers on blue pills.
// Colours are presentation only; they never change the plotted values.
export const SEA = {
  abyss: "#0B3C5D", // deep sea blue: number pills, headings
  deep: "#164E7A",
  blue: "#1D6FA3",
  mid: "#3A8DC9",
  light: "#7FB3DA", // light deep sea blue: axes and secondary text (replaces ash grey)
  pale: "#D6E8F5", // grid lines and borders
  mist: "#F3F8FC", // empty-state fill
};

export const CHART_BG = "#FFFFFF";

export const CHART_COLORS = {
  blue: SEA.blue,
  charcoal: SEA.abyss,
  slate: SEA.light,
  teal: "#0E9FC4",
  violet: SEA.deep,
  amber: "#B45309",
  red: "#DC2626",
  green: "#15803D",
};

export const SERIES_COLORS = [SEA.abyss, SEA.mid, "#0E7490", SEA.blue, "#5B8DB8", SEA.deep, "#2C8FB8", SEA.light];

export const GRID_STROKE = SEA.pale;
export const AXIS_STROKE = SEA.light;

export const TOOLTIP_STYLE = {
  background: "#FFFFFF",
  border: `1px solid ${SEA.pale}`,
  borderRadius: 10,
  boxShadow: "0 12px 32px -8px rgba(11, 60, 93, 0.28)",
  color: SEA.abyss,
  fontSize: 12,
};

export const VALUE_PILL_STYLE = {
  background: SEA.abyss,
  color: "#FFFFFF",
  fontWeight: 700,
  borderRadius: 6,
  padding: "2px 8px",
  fontFamily: "ui-monospace, SFMono-Regular, Menlo, monospace",
  fontSize: 12,
  whiteSpace: "nowrap",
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

const formatTickValue = (value) => {
  if (typeof value === "number" && Number.isFinite(value)) {
    const abs = Math.abs(value);
    return value.toFixed(abs >= 100 ? 0 : abs >= 10 ? 1 : 2);
  }
  if (typeof value === "string" && value.includes("T") && !Number.isNaN(Date.parse(value))) return formatClock(value);
  return String(value ?? "");
};

// Recharts tick renderer: white bold number on a deep-sea-blue pill, readable on the white canvas.
export function PillTick(props) {
  const { x, y, payload, textAnchor = "middle", verticalAnchor, tickFormatter, fontSize = 10 } = props;
  if (payload == null || !Number.isFinite(x) || !Number.isFinite(y)) return null;
  const raw = tickFormatter ? tickFormatter(payload.value, payload.index) : payload.value;
  const text = formatTickValue(raw);
  const width = Math.max(18, text.length * fontSize * 0.62 + 10);
  const height = fontSize + 7;
  const left = textAnchor === "end" ? -width : textAnchor === "start" ? 0 : -width / 2;
  const offsetY = verticalAnchor === "start" ? height / 2 + 2 : verticalAnchor === "end" ? -(height / 2 + 2) : 0;
  return createElement(
    "g",
    { transform: `translate(${x},${y + offsetY})` },
    createElement("rect", { x: left, y: -height / 2, width, height, rx: 6, fill: SEA.mist, stroke: SEA.pale }),
    createElement(
      "text",
      { x: left + width / 2, y: 0, textAnchor: "middle", dominantBaseline: "central", fill: SEA.abyss, fontSize, fontWeight: 600, fontFamily: "ui-monospace, SFMono-Regular, Menlo, monospace" },
      text
    )
  );
}

// Pass as tick={AXIS_TICK} to get pill ticks. If spread as an object it falls back to bold deep-sea-blue text.
export const AXIS_TICK = Object.assign((props) => createElement(PillTick, props), { fontSize: 10, fill: SEA.abyss, fontWeight: 700 });
