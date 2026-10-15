import { useMemo, useState } from "react";
import {
  LineChart, Line, XAxis, YAxis, CartesianGrid,
  Tooltip, ResponsiveContainer, Legend,
} from "recharts";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { LineChart as LineIcon, Check } from "lucide-react";
import { cn } from "@/lib/utils";

// All tags we map in LiveDataContext.mapOpenLabData. Units shown match what OpenLab's UI uses.
export const AVAILABLE_TAGS = [
  // Pressure (bar)
  { key: "spp",              label: "Standpipe P",       unit: "bar",   color: "#3b82f6", group: "Pressure",
    interp: "Surface pump pressure. Sudden drop → washout / nozzle loss / pump failure. Sudden rise → bit balling, pack-off, plugged nozzle." },
  { key: "downholePressure", label: "Downhole P",        unit: "bar",   color: "#60a5fa", group: "Pressure",
    interp: "Bottomhole pressure. Must stay between pore and fracture pressure. Rising → ECD load; falling → swab or losses." },
  { key: "chokePressure",    label: "Choke P",           unit: "bar",   color: "#93c5fd", group: "Pressure",
    interp: "Casing pressure at choke. Rising on shut-in → influx / gas migration. Climbing during MPD → adjust choke opening." },
  { key: "bopPressure",      label: "BOP P",             unit: "bar",   color: "#1d4ed8", group: "Pressure",
    interp: "BOP / wellhead pressure. Any reading at open-hole state is abnormal — check seals and shut-in status." },
  { key: "pwdPressure",      label: "PWD P",             unit: "bar",   color: "#2563eb", group: "Pressure",
    interp: "Annular pressure at the BHA — best real-time indicator of true downhole conditions." },
  { key: "mudReturnPressure",label: "Mud Return P",      unit: "bar",   color: "#7dd3fc", group: "Pressure",
    interp: "Pressure in the return line. Rising → restriction or pack-off; falling → seal/connection leak." },
  { key: "mudReturnDeltaP",  label: "Mud Return ΔP",     unit: "bar",   color: "#0284c7", group: "Pressure",
    interp: "Pressure drop across return line. Climbs with cuttings load / hole-cleaning issues." },
  // ECD / Density (SG)
  { key: "ecd",              label: "ECD (BHP)",         unit: "SG",    color: "#a855f7", group: "Density",
    interp: "Equivalent circulating density. Trending toward fracture gradient → reduce flow/RPM; toward pore pressure → kick risk." },
  { key: "pwdEcd",           label: "PWD ECD",           unit: "SG",    color: "#c084fc", group: "Density",
    interp: "Downhole-measured ECD. Diverging from surface ECD → cuttings load or gas in annulus." },
  { key: "mudDensityIn",     label: "Mud Density In",    unit: "SG",    color: "#9333ea", group: "Density",
    interp: "Mud weight entering hole. Should match the mud program; drop → dilution or water influx in pits." },
  { key: "mudDensityOut",    label: "Mud Density Out",   unit: "SG",    color: "#d946ef", group: "Density",
    interp: "Mud weight returning. Density-out < density-in → gas cut / influx. Higher → cuttings loaded." },
  { key: "pitDensity",       label: "Pit Density",       unit: "SG",    color: "#e879f9", group: "Density",
    interp: "Active pit density. Drift indicates mud treatment, contamination, or losses." },
  // Flow (L/min)
  { key: "flowIn",           label: "Flow In",           unit: "L/min", color: "#10b981", group: "Flow",
    interp: "Mud pumped downhole. Should match commanded pump rate; mismatch → pump or sensor issue." },
  { key: "flowOut",          label: "Flow Out",          unit: "L/min", color: "#34d399", group: "Flow",
    interp: "Mud returning from well. Flow-out > flow-in with steady pumps → KICK. Flow-out < flow-in → LOSSES." },
  { key: "flowDelta",        label: "Flow Δ",            unit: "L/min", color: "#ef4444", group: "Flow",
    interp: "Flow-out minus flow-in. Persistent positive Δ ≥ 30 s → flow check / shut-in. Negative → loss zone." },
  { key: "gas",              label: "Gas Flow Out",      unit: "L/min", color: "#dc2626", group: "Flow",
    interp: "Free gas at surface. Background, connection and trip gas expected; sustained rise → influx/swab." },
  { key: "reservoirInflow",  label: "Reservoir Flow",    unit: "L/min", color: "#f43f5e", group: "Flow",
    interp: "Modelled formation inflow. Any positive value = active influx into the well." },
  // Volumes
  { key: "pitVol",           label: "Pit Volume",        unit: "m³",    color: "#f59e0b", group: "Volumes",
    interp: "Active pit volume. Unexplained gain (> 0.5–1 bbl) → kick. Loss → losses or transfer error." },
  { key: "liquidLevel",      label: "Liquid Level",      unit: "m",     color: "#fbbf24", group: "Volumes",
    interp: "Riser / annulus fluid level. Drop while not pumping → swabbing or losses; rise → influx." },
  { key: "influxMass",       label: "Influx Mass",       unit: "kg",    color: "#b91c1c", group: "Volumes",
    interp: "Total formation fluid mass in the well. Any growth → confirmed kick; size drives kill design." },
  // Drilling
  { key: "wob",              label: "WOB",               unit: "kN",    color: "#06b6d4", group: "Drilling",
    interp: "Weight on bit. Erratic → bit bouncing / hard streak. Loss of WOB → off bottom / drillstring failure." },
  { key: "rpm",              label: "Surface RPM",       unit: "rpm",   color: "#0ea5e9", group: "Drilling",
    interp: "Rotary speed. Unstable RPM with rising torque → stick-slip; zero RPM → connection or stuck." },
  { key: "torque",           label: "Surface Torque",    unit: "kNm",   color: "#f97316", group: "Drilling",
    interp: "Reaction torque. Steady climb → cuttings loading / tight hole; spike → pack-off / stuck pipe imminent." },
  { key: "rop",              label: "ROP",               unit: "m/h",   color: "#84cc16", group: "Drilling",
    interp: "Rate of penetration. Drop at constant WOB/RPM → bit dull or hard rock; jump → drilling break (possible high-perm zone)." },
  { key: "hookLoad",         label: "Hook Load",         unit: "kN",    color: "#eab308", group: "Drilling",
    interp: "Weight at hook. Climbing on trip-out → drag / stuck; dropping on trip-in → swab / cavity." },
  // Depth / position
  { key: "bitDepth",            label: "Bit Depth",      unit: "m",     color: "#8b5cf6", group: "Depth",
    interp: "Current bit MD. Bit < TD = off-bottom (no formation contact)." },
  { key: "holeDepth",           label: "Total Depth",    unit: "m",     color: "#c084fc", group: "Depth",
    interp: "Deepest point drilled. Increases only while making hole." },
  { key: "topOfStringPosition", label: "String/Block Pos", unit: "m",   color: "#64748b", group: "Depth",
    interp: "Travelling-block position. Drives trip-tank logic and slip status." },
  { key: "topOfStringVelocity", label: "String/Block Vel", unit: "m/s", color: "#94a3b8", group: "Depth",
    interp: "Block speed. + = trip-in (surge risk), − = trip-out (swab risk). Keep under planned limit." },
  // Temperature
  { key: "mudTempIn",        label: "Mud Temp In",       unit: "°C",    color: "#fb7185", group: "Temperature",
    interp: "Inlet (suction) mud temperature — baseline for thermal load on the well." },
  { key: "mudTempOut",       label: "Mud Temp Out",      unit: "°C",    color: "#f472b6", group: "Temperature",
    interp: "Return mud temperature. Sudden rise → geothermal contact or hot formation influx." },
  { key: "pitTemp",          label: "Pit Temp",          unit: "°C",    color: "#ec4899", group: "Temperature",
    interp: "Active pit temperature. Slow drift expected; sharp change → hot returns or surface heating issue." },
  // Control / state
  { key: "chokeOpening",     label: "Choke Opening",     unit: "0–1",   color: "#facc15", group: "Control",
    interp: "Mud-return choke position. 1.0 = fully open. MPD modulates this to hold target pressure / ECD." },
  { key: "inSlips",          label: "In Slips",          unit: "bool",  color: "#a3a3a3", group: "Control",
    interp: "1 = string in slips (connection). Used to filter trip / connection signatures." },
];

const DEFAULT_TAGS = [];

function Tip({ active, payload, label }) {
  if (!active || !payload?.length) return null;
  return (
    <div className="bg-card border border-border rounded-lg p-2 shadow-xl text-[11px]">
      <p className="text-muted-foreground mb-1 font-mono">{label}</p>
      {payload.map((e, i) => (
        <div key={i} className="flex items-center gap-1.5">
          <div className="w-2 h-2 rounded-full" style={{ background: e.color }} />
          <span className="text-muted-foreground">{e.name}:</span>
          <span className="font-mono font-bold text-foreground">
            {e.value == null ? "—" : Number(e.value).toFixed(2)}
          </span>
        </div>
      ))}
    </div>
  );
}

export default function MultiTagChart({ dataHistory }) {
  const [selectedKey, setSelectedKey] = useState(DEFAULT_TAGS[0] || null);
  const [pickerOpen, setPickerOpen] = useState(false);

  const openGraph = (key) => setSelectedKey((current) => current === key ? null : key);

  const groups = useMemo(() => {
    const map = {};
    for (const t of AVAILABLE_TAGS) (map[t.group] ||= []).push(t);
    return map;
  }, []);

  const activeTags = selectedKey ? AVAILABLE_TAGS.filter((t) => t.key === selectedKey) : [];

  return (
    <div className="rounded-xl border border-border bg-card">
      <div className="flex items-center gap-3 px-5 py-4 border-b border-border flex-wrap">
        <LineIcon className="w-4 h-4 text-primary" />
        <div className="flex-1 min-w-0">
          <h2 className="text-sm font-bold text-foreground uppercase tracking-wider">Source Live Chart</h2>
          <p className="text-[11px] text-muted-foreground mt-0.5">
            Mirror of the OpenLab/source plot — choose one tag at a time. Updates in real time.
          </p>
        </div>
        <Badge variant="outline" className="text-[10px]">{dataHistory.length} pts</Badge>
        <Button size="sm" variant="outline" onClick={() => setPickerOpen((v) => !v)}>
          {pickerOpen ? "Done" : selectedKey ? "Change Graph" : "Open Graph"}
        </Button>
      </div>

      {pickerOpen && (
        <div className="border-b border-border p-4 bg-secondary/20 space-y-3">
          {Object.entries(groups).map(([group, tags]) => (
            <div key={group}>
              <p className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground mb-1.5">{group}</p>
              <div className="flex flex-wrap gap-1.5">
                {tags.map((t) => {
                  const on = selectedKey === t.key;
                  return (
                    <button
                      key={t.key}
                      onClick={() => openGraph(t.key)}
                      className={cn(
                        "flex items-center gap-1.5 px-2.5 py-1 rounded-md border text-[11px] font-medium transition-colors",
                        on
                          ? "border-primary/50 bg-primary/10 text-foreground"
                          : "border-border bg-card text-muted-foreground hover:text-foreground"
                      )}
                      style={on ? { boxShadow: `inset 0 0 0 1px ${t.color}40` } : undefined}
                    >
                      <span className="w-2 h-2 rounded-full" style={{ background: t.color }} />
                      {t.label}
                      {on && <Check className="w-3 h-3" />}
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      )}

      <div className="p-3">
        {dataHistory.length === 0 ? (
          <div className="h-72 flex items-center justify-center text-xs text-muted-foreground">
            Waiting for data from source…
          </div>
        ) : activeTags.length === 0 ? (
          <div className="h-40 flex items-center justify-center text-xs text-muted-foreground">
            Pick one tag to open its graph. Graphs open separately, matching the OpenLab view.
          </div>
        ) : (
          <div
            className={cn(
              "grid gap-3",
              activeTags.length === 1
                ? "grid-cols-1"
                : activeTags.length === 2
                ? "grid-cols-1 md:grid-cols-2"
                : "grid-cols-1 md:grid-cols-2 xl:grid-cols-3"
            )}
          >
            {activeTags.map((t) => {
              const last = dataHistory[dataHistory.length - 1] || {};
              const latest = last[t.key];
              const latestTime = last.time ?? "—";
              const chartH = activeTags.length <= 2 ? 220 : activeTags.length <= 4 ? 180 : 150;
              return (
                <div
                  key={t.key}
                  className="rounded-lg border border-border bg-secondary/10 p-2"
                  style={{ boxShadow: `inset 0 0 0 1px ${t.color}25` }}
                >
                  {/* OpenLab-style readout header: black time bar + colored dot rows */}
                  <div className="rounded-md bg-black/60 border border-border/60 px-2 py-1.5 mb-1.5">
                    <div className="flex items-center justify-between text-[10px] sm:text-[11px] mb-1">
                      <span className="text-muted-foreground">Time:</span>
                      <span className="font-mono font-bold text-primary">{latestTime}</span>
                    </div>
                    <div className="flex items-center gap-2 text-[11px] sm:text-xs">
                      <span
                        className="inline-block w-2.5 h-2.5 rounded-full flex-shrink-0 ring-2"
                        style={{ background: t.color, boxShadow: `0 0 0 1px ${t.color}` }}
                      />
                      <span className="font-mono font-bold text-foreground tabular-nums w-14 text-right">
                        {latest == null ? "—" : Number(latest).toFixed(latest >= 100 ? 0 : 2)}
                      </span>
                      <span className="text-foreground truncate">
                        {t.label} <span className="text-muted-foreground">({t.unit})</span>
                      </span>
                    </div>
                  </div>

                  <ResponsiveContainer width="100%" height={chartH}>
                    <LineChart data={dataHistory} margin={{ top: 4, right: 8, left: 0, bottom: 0 }}>
                      <CartesianGrid strokeDasharray="2 6" stroke="hsl(222,30%,14%)" />
                      <XAxis dataKey="time" tick={{ fontSize: 8, fill: "hsl(215,20%,45%)" }} minTickGap={40} />
                      <YAxis tick={{ fontSize: 8, fill: "hsl(215,20%,45%)" }} width={38} />
                      <Tooltip content={<Tip />} />
                      <Line
                        type="monotone"
                        dataKey={t.key}
                        name={`${t.label} (${t.unit})`}
                        stroke={t.color}
                        strokeWidth={1.75}
                        dot={false}
                        isAnimationActive={false}
                        connectNulls
                      />
                    </LineChart>
                  </ResponsiveContainer>

                  {/* Interpretation line — what this graph means */}
                  {t.interp && (
                    <p className="mt-1.5 px-1 text-[10px] sm:text-[11px] leading-snug text-muted-foreground">
                      <span className="text-foreground font-semibold">How to read: </span>{t.interp}
                    </p>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
