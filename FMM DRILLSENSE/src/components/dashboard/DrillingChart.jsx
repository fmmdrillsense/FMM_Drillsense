import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer } from "recharts";
import { AXIS_STROKE, AXIS_TICK, CHART_COLORS, GRID_STROKE, TOOLTIP_STYLE, formatClock, formatNumber } from "@/lib/chartTheme";

/**
 * Trend chart for real samples only. Pass `data` (e.g. LiveDataContext.dataHistory)
 * and either `series` or a single `dataKey`. With no samples it shows an empty state.
 */
export default function DrillingChart({
  data = [],
  dataKey = "rop",
  series,
  title = "ROP",
  color = CHART_COLORS.blue,
  unit = "",
  digits = 1,
  height = 240,
  timeKey = "_t",
}) {
  const lines = series?.length ? series : [{ key: dataKey, label: title, color }];
  const points = (Array.isArray(data) ? data : []).filter(
    (row) => row && row[timeKey] != null && lines.some((line) => typeof row[line.key] === "number" && Number.isFinite(row[line.key]))
  );
  const latest = points[points.length - 1];

  return (
    <section className="rounded-lg border border-border bg-card" aria-label={`${title} trend`}>
      <header className="flex items-start justify-between gap-3 border-b border-border px-4 py-3">
        <div className="min-w-0">
          <h3 className="truncate text-sm font-semibold text-foreground">{title}</h3>
          <p className="text-xs text-muted-foreground">{unit ? `Unit: ${unit}` : "Units as reported by source"} · {points.length} samples</p>
        </div>
        <div className="text-right">
          {lines.map((line) => {
            const value = latest ? formatNumber(latest[line.key], digits) : null;
            return (
              <p key={line.key} className="whitespace-nowrap text-xs text-muted-foreground">
                {lines.length > 1 && <span className="mr-1">{line.label}</span>}
                <span className="font-mono text-sm font-semibold text-foreground">{value ?? "Unavailable"}</span>
                {value && unit ? <span className="ml-1">{unit}</span> : null}
              </p>
            );
          })}
        </div>
      </header>
      <div className="px-2 pb-2 pt-3">
        {points.length < 2 ? (
          <div className="flex items-center justify-center text-sm text-muted-foreground" style={{ height }}>
            Waiting for at least two real samples
          </div>
        ) : (
          <ResponsiveContainer width="100%" height={height}>
            <LineChart data={points} margin={{ top: 4, right: 12, bottom: 0, left: 4 }}>
              <CartesianGrid stroke={GRID_STROKE} strokeDasharray="3 3" vertical={false} />
              <XAxis
                dataKey={timeKey}
                type="number"
                scale="time"
                domain={["dataMin", "dataMax"]}
                tickFormatter={formatClock}
                tick={AXIS_TICK}
                stroke={AXIS_STROKE}
                minTickGap={40}
              />
              <YAxis
                tick={AXIS_TICK}
                stroke={AXIS_STROKE}
                width={56}
                domain={["auto", "auto"]}
                tickFormatter={(value) => formatNumber(value, Math.abs(value) >= 100 ? 0 : digits) ?? ""}
              />
              <Tooltip
                contentStyle={TOOLTIP_STYLE}
                labelFormatter={(value) => formatClock(value)}
                formatter={(value, name) => [`${formatNumber(value, digits) ?? "Unavailable"}${unit ? ` ${unit}` : ""}`, name]}
              />
              <Legend verticalAlign="top" height={24} iconType="plainline" wrapperStyle={{ fontSize: 12 }} />
              {lines.map((line, index) => (
                <Line
                  key={line.key}
                  type="monotone"
                  dataKey={line.key}
                  name={line.label}
                  stroke={line.color || [CHART_COLORS.blue, CHART_COLORS.charcoal, CHART_COLORS.teal][index % 3]}
                  strokeWidth={2}
                  dot={false}
                  connectNulls={false}
                  isAnimationActive={false}
                />
              ))}
            </LineChart>
          </ResponsiveContainer>
        )}
      </div>
    </section>
  );
}
