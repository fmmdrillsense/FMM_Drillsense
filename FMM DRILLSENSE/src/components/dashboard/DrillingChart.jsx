import { useId } from "react";
import { Area, CartesianGrid, ComposedChart, Legend, Line, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { AXIS_STROKE, AXIS_TICK, CHART_COLORS, GRID_STROKE, TOOLTIP_STYLE, formatClock, formatNumber } from "@/lib/chartTheme";

/**
 * Trend chart for real samples only. Pass `data` (e.g. LiveDataContext.dataHistory)
 * and either `series` or a single `dataKey`. With no samples it shows an empty state.
 * A single series gets a soft deep-sea gradient fill; multiple series stay as clean lines.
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
  const gradientId = useId().replace(/:/g, "");
  const lines = series?.length ? series : [{ key: dataKey, label: title, color }];
  const points = (Array.isArray(data) ? data : []).filter(
    (row) => row && row[timeKey] != null && lines.some((line) => typeof row[line.key] === "number" && Number.isFinite(row[line.key]))
  );
  const latest = points[points.length - 1];
  const single = lines.length === 1;

  return (
    <section className="panel overflow-hidden" aria-label={`${title} trend`}>
      <header className="flex items-start justify-between gap-3 px-4 pb-1 pt-4">
        <div className="min-w-0">
          <h3 className="truncate text-sm font-semibold text-foreground">{title}</h3>
          <p className="mt-0.5 text-xs text-muted-foreground">{unit ? `${unit}` : "Units as reported"} · {points.length} samples</p>
        </div>
        <div className="text-right">
          {lines.map((line) => {
            const value = latest ? formatNumber(latest[line.key], digits) : null;
            return (
              <p key={line.key} className="flex items-baseline justify-end gap-1.5 whitespace-nowrap text-xs text-muted-foreground">
                {!single && <span className="inline-flex items-center gap-1"><span className="h-2 w-2 rounded-full" style={{ background: line.color }} aria-hidden="true" />{line.label}</span>}
                <span className="font-mono text-lg font-semibold text-primary">{value ?? "—"}</span>
                {value && unit ? <span>{unit}</span> : null}
              </p>
            );
          })}
        </div>
      </header>
      <div className="px-2 pb-3 pt-2">
        {points.length < 2 ? (
          <div className="flex items-center justify-center rounded-lg bg-secondary/60 text-sm text-muted-foreground" style={{ height }}>
            Waiting for at least two real samples
          </div>
        ) : (
          <ResponsiveContainer width="100%" height={height}>
            <ComposedChart data={points} margin={{ top: 6, right: 12, bottom: 0, left: 4 }}>
              <defs>
                <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor={lines[0].color || color} stopOpacity={0.28} />
                  <stop offset="100%" stopColor={lines[0].color || color} stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid stroke={GRID_STROKE} strokeDasharray="2 6" vertical={false} />
              <XAxis dataKey={timeKey} type="number" scale="time" domain={["dataMin", "dataMax"]} tickFormatter={formatClock} tick={AXIS_TICK} stroke={AXIS_STROKE} minTickGap={40} tickLine={false} />
              <YAxis tick={AXIS_TICK} stroke={AXIS_STROKE} width={56} domain={["auto", "auto"]} tickLine={false} tickFormatter={(value) => formatNumber(value, Math.abs(value) >= 100 ? 0 : digits) ?? ""} />
              <Tooltip
                contentStyle={TOOLTIP_STYLE}
                cursor={{ stroke: CHART_COLORS.teal, strokeWidth: 1, strokeDasharray: "3 3" }}
                labelFormatter={(value) => formatClock(value)}
                formatter={(value, name) => [`${formatNumber(value, digits) ?? "Unavailable"}${unit ? ` ${unit}` : ""}`, name]}
              />
              {!single && <Legend verticalAlign="top" height={24} iconType="plainline" wrapperStyle={{ fontSize: 12 }} />}
              {single && <Area type="monotone" dataKey={lines[0].key} stroke="none" fill={`url(#${gradientId})`} isAnimationActive={false} legendType="none" tooltipType="none" connectNulls={false} />}
              {lines.map((line, index) => (
                <Line
                  key={line.key}
                  type="monotone"
                  dataKey={line.key}
                  name={line.label}
                  stroke={line.color || [CHART_COLORS.blue, CHART_COLORS.charcoal, CHART_COLORS.teal][index % 3]}
                  strokeWidth={2.25}
                  dot={false}
                  activeDot={{ r: 4, strokeWidth: 2, stroke: "#FFFFFF" }}
                  connectNulls={false}
                  isAnimationActive={false}
                />
              ))}
            </ComposedChart>
          </ResponsiveContainer>
        )}
      </div>
    </section>
  );
}
