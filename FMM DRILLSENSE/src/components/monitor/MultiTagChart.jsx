import { useMemo, useState } from "react";
import { LineChart, Line, ScatterChart, Scatter, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, ReferenceDot } from "recharts";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { LineChart as LineIcon, MessageSquare, Save, X, Clock } from "lucide-react";
import { SEA, SERIES_COLORS, GRID_STROKE, AXIS_STROKE, TOOLTIP_STYLE, VALUE_PILL_STYLE, PillTick, formatClock } from "@/lib/chartTheme";

const s = (key, label, unit) => ({ key, label, unit });

export const TIME_GRAPHS = [
  { id: "depths", label: "Bit depth and total depth", series: [s("bitDepth", "Bit depth", "m"), s("holeDepth", "Total depth", "m")] },
  { id: "bopPressure", label: "BOP pressure", series: [s("bopPressure", "BOP pressure", "bar")] },
  { id: "bhPwdEcd", label: "Bottom hole and PWD ECD", series: [s("ecd", "Bottom hole ECD", "SG"), s("pwdEcd", "PWD ECD", "SG")] },
  { id: "bhPwdPressure", label: "Bottom hole and PWD pressure", series: [s("downholePressure", "Bottom hole pressure", "bar"), s("pwdPressure", "PWD pressure", "bar")] },
  { id: "chokeOpening", label: "Choke opening", series: [s("chokeOpening", "Choke opening", "fraction")] },
  { id: "flowRate", label: "Flow rate", series: [s("flowIn", "Flow in", "L/min"), s("flowOut", "Flow out", "L/min")] },
  { id: "gasFlow", label: "Gas flow rate", series: [s("gas", "Gas flow out", "L/min")] },
  { id: "hookLoad", label: "Hook load", series: [s("hookLoad", "Hook load", "kN")] },
  { id: "inSlips", label: "In slips", series: [s("inSlips", "In slips", "0/1")] },
  { id: "liquidLevel", label: "Liquid level", series: [s("liquidLevel", "Liquid level", "m")] },
  { id: "mudReturnPressures", label: "Mud return pressures", series: [s("mudReturnPressure", "Mud return pressure", "bar")] },
  { id: "mudReturnDelta", label: "Mud return delta pressures", series: [s("mudReturnDeltaP", "Mud return ΔP", "bar")] },
  { id: "mudTemp", label: "Mud temperature", series: [s("mudTempIn", "Mud temp in", "°C"), s("mudTempOut", "Mud temp out", "°C")] },
  { id: "pitDensities", label: "Pit densities", series: [s("pitDensity", "Active pit", "SG"), s("mudDensityIn", "Mud in", "SG"), s("mudDensityOut", "Mud out", "SG")] },
  { id: "pitTemps", label: "Pit temperatures", series: [s("pitTemp", "Pit temperature", "°C")] },
  { id: "pitVolumes", label: "Pit volumes", series: [s("pitVol", "Active pit volume", "m³")] },
  { id: "reservoirFlow", label: "Reservoir flow", series: [s("reservoirInflow", "Reservoir inflow", "L/min")] },
  { id: "rop", label: "ROP", series: [s("rop", "ROP", "m/h")] },
  { id: "spp", label: "Stand pipe pressure", series: [s("spp", "Stand pipe pressure", "bar")] },
  { id: "stringPosition", label: "String and hook position", series: [s("topOfStringPosition", "Top of string position", "m")] },
  { id: "stringSpeed", label: "String and hook speed", series: [s("topOfStringVelocity", "Top of string speed", "m/s")] },
  { id: "rpm", label: "Surface RPM", series: [s("rpm", "Surface RPM", "rpm")] },
  { id: "torque", label: "Surface torque", series: [s("torque", "Surface torque", "kNm")] },
  { id: "wob", label: "WOB", series: [s("wob", "WOB", "kN")] },
];

export const DEPTH_GRAPHS = [
  { id: "cuttings", label: "Cuttings transport", series: [s("cuttingsConcentration", "Cuttings concentration", "fraction"), s("cuttingsBedHeight", "Cuttings bed height", "m")] },
  { id: "density", label: "Density", series: [s("annulusDensity", "Annulus", "SG"), s("drillstringDensity", "Drill string", "SG")] },
  { id: "gasVolume", label: "Gas volume", series: [s("gasVolumeFraction", "Gas volume fraction", "fraction")] },
  { id: "ecd", label: "ECD", series: [s("annulusEcd", "Annulus ECD", "SG")] },
  { id: "massRate", label: "Mass rate", series: [s("annulusMassRate", "Annulus", "kg/s"), s("drillstringMassRate", "Drill string", "kg/s")] },
  { id: "mudVelocity", label: "Mud velocity", series: [s("annulusVelocity", "Annulus", "m/s"), s("drillstringVelocity", "Drill string", "m/s")] },
  { id: "pressure", label: "Pressure", series: [s("annulusPressure", "Annulus", "bar"), s("drillstringPressure", "Drill string", "bar")] },
  { id: "temperature", label: "Temperature", series: [s("annulusTemperature", "Annulus", "°C"), s("drillstringTemperature", "Drill string", "°C")] },
  { id: "tension", label: "Tension", series: [s("drillstringTension", "Drill string tension", "kN")] },
  { id: "torque", label: "Torque", series: [s("drillstringTorque", "Drill string torque", "kNm")] },
];

// Kept for other screens that import the flat tag list.
export const AVAILABLE_TAGS = [
  ...TIME_GRAPHS.flatMap((graph) => graph.series.map((item, i) => ({ ...item, color: SERIES_COLORS[i % SERIES_COLORS.length], group: graph.label }))),
  { key: "flowDelta", label: "Flow Δ", unit: "L/min", color: SEA.blue, group: "Flow rate" },
  { key: "influxMass", label: "Influx mass", unit: "kg", color: SEA.deep, group: "Pit volumes" },
];

const ANNOTATION_KEY = "drillsense.graph.annotations.v1";
const loadAnnotations = () => { try { return JSON.parse(localStorage.getItem(ANNOTATION_KEY) || "{}"); } catch { return {}; } };
const fmt = (value) => {
  const n = Number(value);
  if (value == null || value === "" || !Number.isFinite(n)) return "—";
  const abs = Math.abs(n);
  return n.toFixed(abs >= 100 ? 0 : abs >= 10 ? 1 : 2);
};
const hasSeriesData = (data, key) => data.some((row) => row[key] != null && Number.isFinite(Number(row[key])));

function ValuePill({ children }) {
  return <span style={VALUE_PILL_STYLE}>{children}</span>;
}

function EmptyGraph({ text, height }) {
  return (
    <div className="flex items-center justify-center rounded-md px-4 text-center text-sm" style={{ height, background: SEA.mist, color: SEA.blue }}>
      {text}
    </div>
  );
}

function TimeTooltip({ active, payload, label }) {
  if (!active || !payload?.length) return null;
  return (
    <div style={TOOLTIP_STYLE} className="min-w-48 p-2.5">
      <p className="mb-1.5 text-xs font-semibold" style={{ color: SEA.blue }}>{formatClock(label)}</p>
      {payload.map((entry) => (
        <div key={entry.dataKey} className="flex items-center gap-2 py-0.5">
          <span className="h-2 w-2 shrink-0 rounded-full" style={{ background: entry.color }} />
          <span className="text-xs" style={{ color: SEA.abyss }}>{entry.name}</span>
          <span className="ml-auto"><ValuePill>{fmt(entry.value)}</ValuePill></span>
        </div>
      ))}
    </div>
  );
}

function DepthTooltip({ active, payload }) {
  const point = payload?.[0]?.payload;
  if (!active || !point) return null;
  return (
    <div style={TOOLTIP_STYLE} className="min-w-44 p-2.5">
      <p className="mb-1.5 text-xs font-semibold" style={{ color: SEA.blue }}>Depth <ValuePill>{fmt(point.depth)} m</ValuePill></p>
      <div className="flex items-center gap-2 text-xs" style={{ color: SEA.abyss }}>
        {point.series}<span className="ml-auto"><ValuePill>{fmt(point.value)} {point.unit}</ValuePill></span>
      </div>
    </div>
  );
}

function GraphPicker({ title, idPrefix, graphs, selected, onChange }) {
  const allOn = graphs.every((graph) => selected.includes(graph.id));
  const someOn = !allOn && graphs.some((graph) => selected.includes(graph.id));
  const allId = `${idPrefix}-select-all`;
  return (
    <fieldset className="rounded-lg border bg-white p-3" style={{ borderColor: SEA.pale }}>
      <legend className="px-1 text-sm font-bold" style={{ color: SEA.abyss }}>{title}</legend>
      <label htmlFor={allId} className="mb-2 flex w-fit cursor-pointer items-center gap-2 text-sm font-bold" style={{ color: SEA.abyss }}>
        <input
          id={allId}
          name={allId}
          type="checkbox"
          className="h-4 w-4"
          style={{ accentColor: SEA.blue }}
          checked={allOn}
          ref={(el) => { if (el) el.indeterminate = someOn; }}
          onChange={() => onChange(allOn ? [] : graphs.map((graph) => graph.id))}
        />
        SELECT ALL
      </label>
      <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2 lg:grid-cols-3">
        {graphs.map((graph) => {
          const id = `${idPrefix}-${graph.id}`;
          const on = selected.includes(graph.id);
          return (
            <label key={graph.id} htmlFor={id} className="flex cursor-pointer items-center gap-2 text-sm" style={{ color: SEA.deep }}>
              <input
                id={id}
                name={id}
                type="checkbox"
                className="h-4 w-4"
                style={{ accentColor: SEA.blue }}
                checked={on}
                onChange={() => onChange(on ? selected.filter((item) => item !== graph.id) : [...selected, graph.id])}
              />
              {graph.label}
            </label>
          );
        })}
      </div>
    </fieldset>
  );
}

function GraphHeader({ label, series, values }) {
  return (
    <div className="mb-2 flex flex-wrap items-center gap-x-3 gap-y-1.5">
      <h3 className="mr-auto text-sm font-bold" style={{ color: SEA.abyss }}>{label}</h3>
      {series.map((item, i) => (
        <span key={item.key} className="flex items-center gap-1.5 text-xs" style={{ color: SEA.deep }}>
          <span className="h-2 w-2 rounded-full" style={{ background: SERIES_COLORS[i] }} />
          {item.label}
          <ValuePill>{fmt(values[item.key])} {item.unit}</ValuePill>
        </span>
      ))}
    </div>
  );
}

function TimeGraphCard({ graph, data, notes, onAnnotate }) {
  const latest = data.at(-1) || {};
  const hasData = graph.series.some((item) => hasSeriesData(data, item.key));
  return (
    <div className="rounded-lg border bg-white p-3" style={{ borderColor: SEA.pale }}>
      <GraphHeader label={graph.label} series={graph.series} values={latest} />
      {hasData ? (
        <ResponsiveContainer width="100%" height={200}>
          <LineChart
            data={data}
            margin={{ top: 8, right: 14, bottom: 4, left: 4 }}
            style={{ background: "#FFFFFF" }}
            onClick={(state) => { const point = state?.activePayload?.[0]?.payload; if (point) onAnnotate(graph, point); }}
          >
            <CartesianGrid stroke={GRID_STROKE} strokeDasharray="3 5" />
            <XAxis dataKey="time" stroke={AXIS_STROKE} tick={<PillTick />} tickLine={{ stroke: AXIS_STROKE }} minTickGap={64} height={32} />
            <YAxis stroke={AXIS_STROKE} tick={<PillTick />} tickLine={{ stroke: AXIS_STROKE }} width={60} domain={["auto", "auto"]} />
            <Tooltip content={<TimeTooltip />} cursor={{ stroke: SEA.light }} />
            {graph.series.map((item, i) => (
              <Line key={item.key} type="monotone" dataKey={item.key} name={`${item.label} (${item.unit})`} stroke={SERIES_COLORS[i]} strokeWidth={2} dot={false} isAnimationActive={false} connectNulls />
            ))}
            {notes.slice(-20).map((note) => (
              <ReferenceDot key={note.id} x={note.time} y={note[note.tagKey]} r={4} fill={SEA.abyss} stroke="#FFFFFF" />
            ))}
          </LineChart>
        </ResponsiveContainer>
      ) : (
        <EmptyGraph height={200} text="No data from the connected source for this channel yet." />
      )}
    </div>
  );
}

function DepthGraphCard({ graph, profiles }) {
  const series = graph.series
    .map((item, i) => ({ ...item, color: SERIES_COLORS[i], profile: profiles?.[item.key] }))
    .filter((item) => item.profile?.points?.length);
  const estimated = series.some((item) => item.profile.depthEstimated);
  const atBit = Object.fromEntries(series.map((item) => [item.key, item.profile.points.at(-1)?.value]));
  return (
    <div className="rounded-lg border bg-white p-3" style={{ borderColor: SEA.pale }}>
      <GraphHeader label={graph.label} series={series.length ? series : graph.series} values={atBit} />
      {series.length ? (
        <ResponsiveContainer width="100%" height={280}>
          <ScatterChart margin={{ top: 8, right: 14, bottom: 4, left: 4 }} style={{ background: "#FFFFFF" }}>
            <CartesianGrid stroke={GRID_STROKE} strokeDasharray="3 5" />
            <XAxis type="number" dataKey="value" stroke={AXIS_STROKE} tick={<PillTick />} tickLine={{ stroke: AXIS_STROKE }} domain={["auto", "auto"]} height={32} />
            <YAxis type="number" dataKey="depth" reversed stroke={AXIS_STROKE} tick={<PillTick />} tickLine={{ stroke: AXIS_STROKE }} width={60} domain={[0, "auto"]} />
            <Tooltip content={<DepthTooltip />} cursor={{ stroke: SEA.light }} />
            {series.map((item) => (
              <Scatter
                key={item.key}
                name={`${item.label} (${item.unit})`}
                data={item.profile.points.map((p) => ({ ...p, series: item.label, unit: item.unit }))}
                fill={item.color}
                line={{ stroke: item.color, strokeWidth: 2 }}
                lineJointType="linear"
                shape={(p) => <circle cx={p.cx} cy={p.cy} r={1.5} fill={item.color} />}
                isAnimationActive={false}
              />
            ))}
          </ScatterChart>
        </ResponsiveContainer>
      ) : (
        <EmptyGraph height={280} text="The connected source has not sent a depth profile for this graph yet." />
      )}
      {estimated && <p className="mt-2 text-xs" style={{ color: SEA.blue }}>Depth spacing estimated from bit depth; the source sent no depth axis.</p>}
    </div>
  );
}

export default function MultiTagChart({ dataHistory = [], profiles }) {
  const [timeSelected, setTimeSelected] = useState(() => TIME_GRAPHS.map((graph) => graph.id));
  const [depthSelected, setDepthSelected] = useState(() => DEPTH_GRAPHS.map((graph) => graph.id));
  const [pickerOpen, setPickerOpen] = useState(false);
  const [annotations, setAnnotations] = useState(loadAnnotations);
  const [selectedPoint, setSelectedPoint] = useState(null);
  const [draft, setDraft] = useState("");

  const latestProfiles = profiles || dataHistory.at(-1)?.profiles || {};
  const timeline = useMemo(
    () => Object.entries(annotations).map(([id, note]) => ({ id, ...note })).sort((a, b) => new Date(a.time || a.savedAt) - new Date(b.time || b.savedAt)),
    [annotations]
  );
  const activeTime = TIME_GRAPHS.filter((graph) => timeSelected.includes(graph.id));
  const activeDepth = DEPTH_GRAPHS.filter((graph) => depthSelected.includes(graph.id));

  const openAnnotation = (graph, point) => {
    if (!point) return;
    const tag = graph.series.find((item) => Number.isFinite(Number(point[item.key]))) || graph.series[0];
    const { profiles: _profiles, ...row } = point;
    const id = `${tag.key}:${row._t || row.time}`;
    setSelectedPoint({ id, tag, point: row });
    setDraft(annotations[id]?.text || "");
  };
  const saveAnnotation = () => {
    if (!selectedPoint || !draft.trim()) return;
    const next = { ...annotations, [selectedPoint.id]: { ...selectedPoint.point, tagKey: selectedPoint.tag.key, tagLabel: selectedPoint.tag.label, text: draft.trim(), savedAt: new Date().toISOString() } };
    setAnnotations(next);
    try { localStorage.setItem(ANNOTATION_KEY, JSON.stringify(next)); } catch { /* storage may be disabled */ }
    setSelectedPoint(null);
    setDraft("");
  };

  return (
    <section className="rounded-xl border bg-white" style={{ borderColor: SEA.pale }}>
      <div className="flex flex-wrap items-center gap-3 border-b px-5 py-4" style={{ borderColor: SEA.pale }}>
        <LineIcon className="h-4 w-4" style={{ color: SEA.blue }} />
        <div className="min-w-0 flex-1">
          <h2 className="text-sm font-bold uppercase tracking-wider" style={{ color: SEA.abyss }}>Live graphs</h2>
          <p className="mt-0.5 text-sm" style={{ color: SEA.blue }}>Click any time graph to annotate a point.</p>
        </div>
        <ValuePill>{activeTime.length} time · {activeDepth.length} depth · {dataHistory.length} pts</ValuePill>
        <Button size="sm" variant="outline" onClick={() => setPickerOpen((open) => !open)} style={{ borderColor: SEA.light, color: SEA.abyss }}>
          {pickerOpen ? "Done" : "Choose graphs"}
        </Button>
      </div>

      {pickerOpen && (
        <div className="grid gap-3 border-b p-4 lg:grid-cols-2" style={{ borderColor: SEA.pale, background: SEA.mist }}>
          <GraphPicker title="Time graphs" idPrefix="time-graph" graphs={TIME_GRAPHS} selected={timeSelected} onChange={setTimeSelected} />
          <GraphPicker title="Depth graphs" idPrefix="depth-graph" graphs={DEPTH_GRAPHS} selected={depthSelected} onChange={setDepthSelected} />
        </div>
      )}

      {selectedPoint && (
        <div className="m-3 rounded-lg border bg-white p-3" style={{ borderColor: SEA.light }}>
          <div className="mb-2 flex items-center gap-2">
            <MessageSquare className="h-4 w-4" style={{ color: SEA.blue }} />
            <span className="text-sm font-semibold" style={{ color: SEA.abyss }}>Annotate {selectedPoint.tag.label} at {formatClock(selectedPoint.point.time)}</span>
            <ValuePill>{fmt(selectedPoint.point[selectedPoint.tag.key])} {selectedPoint.tag.unit}</ValuePill>
            <button type="button" aria-label="Close annotation" className="ml-auto" onClick={() => setSelectedPoint(null)} style={{ color: SEA.blue }}><X className="h-4 w-4" /></button>
          </div>
          <label htmlFor="graph-annotation" className="sr-only">Annotation</label>
          <Textarea id="graph-annotation" name="graph-annotation" value={draft} onChange={(e) => setDraft(e.target.value)} placeholder="Engineering observation, event, or decision context" className="min-h-20 text-sm" />
          <Button size="sm" className="mt-2" onClick={saveAnnotation} disabled={!draft.trim()} style={{ background: SEA.abyss, color: "#FFFFFF" }}>
            <Save className="mr-1.5 h-3.5 w-3.5" />Save annotation
          </Button>
        </div>
      )}

      {timeline.length > 0 && (
        <div className="mx-3 mt-3 rounded-lg border bg-white p-3" style={{ borderColor: SEA.pale }}>
          <div className="mb-2 flex items-center gap-2">
            <Clock className="h-4 w-4" style={{ color: SEA.blue }} />
            <span className="text-xs font-bold uppercase tracking-wider" style={{ color: SEA.abyss }}>Annotation timeline</span>
          </div>
          <div className="max-h-56 space-y-2 overflow-y-auto">
            {timeline.map((note) => (
              <div key={note.id} className="rounded-md border p-2" style={{ borderColor: SEA.pale }}>
                <div className="flex items-center gap-2 text-xs" style={{ color: SEA.deep }}>
                  <b style={{ color: SEA.abyss }}>{note.tagLabel || note.tagKey}</b>
                  <span>{formatClock(note.time)}</span>
                  <span className="ml-auto"><ValuePill>{fmt(note[note.tagKey])}</ValuePill></span>
                </div>
                <p className="mt-1 text-sm" style={{ color: SEA.deep }}>{note.text}</p>
              </div>
            ))}
          </div>
        </div>
      )}

      {dataHistory.length === 0 ? (
        <EmptyGraph height={240} text="Waiting for data from the connected source…" />
      ) : (
        <div className="space-y-5 p-3">
          {activeTime.length > 0 && (
            <div>
              <h3 className="mb-2 px-1 text-sm font-bold uppercase tracking-wider" style={{ color: SEA.abyss }}>Time graphs</h3>
              <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
                {activeTime.map((graph) => (
                  <TimeGraphCard
                    key={graph.id}
                    graph={graph}
                    data={dataHistory}
                    notes={timeline.filter((note) => graph.series.some((item) => item.key === note.tagKey))}
                    onAnnotate={openAnnotation}
                  />
                ))}
              </div>
            </div>
          )}
          {activeDepth.length > 0 && (
            <div>
              <h3 className="mb-2 px-1 text-sm font-bold uppercase tracking-wider" style={{ color: SEA.abyss }}>Depth graphs</h3>
              <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
                {activeDepth.map((graph) => <DepthGraphCard key={graph.id} graph={graph} profiles={latestProfiles} />)}
              </div>
            </div>
          )}
          {!activeTime.length && !activeDepth.length && <EmptyGraph height={160} text="Choose graphs to display." />}
        </div>
      )}
    </section>
  );
}
