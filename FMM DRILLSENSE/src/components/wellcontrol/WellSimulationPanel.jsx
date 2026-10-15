import { useMemo } from "react";
import { computeExpected, compareLive, mergeProfile } from "@/lib/wellModel";
import { AlertTriangle, CheckCircle2 } from "lucide-react";

const fmt = (v, d = 1) => (v == null || !Number.isFinite(v) ? "—" : v.toFixed(d));

export default function WellSimulationPanel({ well, liveData }) {
  const profile = mergeProfile(well?.profile);
  const depth = liveData?.bitDepth ?? (well?.current_depth_ft ? well.current_depth_ft / 3.28084 : 0);
  const flow = liveData?.flowIn ?? 0;
  const exp = useMemo(() => computeExpected(profile, { bitDepth: depth, flowIn: flow }), [JSON.stringify(profile), depth, flow]);
  const devs = compareLive(exp, liveData || {});

  const rows = [
    ["Standpipe pressure", exp.spp, liveData?.spp, "bar"],
    ["Bottom-hole pressure", exp.bhp, liveData?.downholePressure, "bar"],
    ["ECD", exp.ecd, liveData?.ecd, "SG", 3],
    ["Flow out", exp.flowOut, liveData?.flowOut, "L/min", 0],
    ["Bottom-hole temperature", exp.bottomTemp, null, "°C"],
  ];

  return (
    <div className="rounded-xl border border-border bg-card p-4 space-y-4">
      <div>
        <h3 className="font-semibold text-foreground">Well Simulation — expected vs live</h3>
        <p className="text-xs text-muted-foreground">
          {well ? `Profile: ${well.name}` : "No well selected — using default profile"} · depth {fmt(depth, 0)} m · TVD {fmt(exp.tvd, 0)} m · flow {fmt(flow, 0)} L/min
        </p>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="text-xs text-muted-foreground">
            <tr><th className="text-left py-1">Parameter</th><th className="text-right">Expected</th><th className="text-right">Live</th><th className="text-right">Δ%</th></tr>
          </thead>
          <tbody className="font-mono">
            {rows.map(([label, e, a, u, d = 1]) => {
              const pct = a != null && e ? ((a - e) / e) * 100 : null;
              return (
                <tr key={label} className="border-t border-border">
                  <td className="py-1.5 font-sans">{label}</td>
                  <td className="text-right">{fmt(e, d)} {u}</td>
                  <td className="text-right">{fmt(a, d)} {a != null ? u : ""}</td>
                  <td className={`text-right ${pct != null && Math.abs(pct) >= 10 ? "text-destructive" : "text-muted-foreground"}`}>{pct == null ? "—" : `${pct > 0 ? "+" : ""}${pct.toFixed(0)}%`}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <div className="grid grid-cols-2 md:grid-cols-4 gap-2 text-xs">
        <Stat label="Pore pressure" v={`${fmt(exp.porePressure)} bar`} />
        <Stat label="Fracture pressure" v={`${fmt(exp.fracPressure)} bar`} />
        <Stat label="Kick margin" v={`${fmt(exp.margins.kickMarginSg, 3)} SG`} />
        <Stat label="Frac margin" v={`${fmt(exp.margins.fracMarginSg, 3)} SG`} />
        <Stat label="Bit pressure drop" v={`${fmt(exp.bitLoss)} bar`} />
        <Stat label="Annular loss" v={`${fmt(exp.annularLoss)} bar`} />
        <Stat label="Min annular velocity" v={`${fmt(exp.annVel, 2)} m/s`} />
        <Stat label="Cuttings transport" v={`${fmt(exp.transportRatio * 100, 0)} %`} />
      </div>
      <div className="space-y-1.5">
        {devs.length === 0 ? (
          <p className="flex items-center gap-2 text-xs text-muted-foreground"><CheckCircle2 className="w-4 h-4" /> Live data within 10% of the model.</p>
        ) : devs.map((d) => (
          <p key={d.key} className={`flex items-start gap-2 text-xs ${d.severity === "critical" ? "text-destructive" : "text-foreground"}`}>
            <AlertTriangle className="w-4 h-4 shrink-0" />
            <span>{d.label}{d.pct != null ? `: live ${fmt(d.actual, 2)} vs expected ${fmt(d.expected, 2)} ${d.unit} (${d.pct > 0 ? "+" : ""}${d.pct.toFixed(0)}%)` : ""} — verify sensors and rig state before acting.</span>
          </p>
        ))}
      </div>
    </div>
  );
}

function Stat({ label, v }) {
  return (
    <div className="rounded-md bg-muted/40 p-2">
      <p className="text-muted-foreground">{label}</p>
      <p className="font-mono text-foreground">{v}</p>
    </div>
  );
}
