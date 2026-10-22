import { useMemo, useState } from "react";
import { Compass, Droplets, Scale, Waves } from "lucide-react";
import PageHeader from "@/components/layout/PageHeader";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { balance, buoyancyFactor, buoyedWeightKlbs, minimumCurvature, parseSurvey, triplexPump, volumes } from "@/lib/engineering";

const fmt = (v, d = 2) => (Number.isFinite(v) ? v.toLocaleString(undefined, { minimumFractionDigits: d, maximumFractionDigits: d }) : "—");

function Card({ icon: Icon, title, description, fields, compute, outputs, note }) {
  const [values, setValues] = useState(() => Object.fromEntries(fields.map((f) => [f.key, f.default])));
  const [result, setResult] = useState(null);
  const [error, setError] = useState(null);
  const submit = (e) => {
    e.preventDefault();
    try {
      const parsed = Object.fromEntries(fields.map((f) => [f.key, Number(values[f.key])]));
      if (fields.some((f) => values[f.key] === "" || !Number.isFinite(parsed[f.key]))) throw new Error("Fill in every field with a number.");
      if (fields.some((f) => f.positive !== false && parsed[f.key] <= 0)) throw new Error("Values must be greater than zero.");
      setResult(compute(parsed)); setError(null);
    } catch (err) { setResult(null); setError(err.message); }
  };
  return (
    <section className="panel">
      <header className="panel-header"><h2 className="panel-title flex items-center gap-2"><Icon className="h-4 w-4 text-primary" aria-hidden="true" /> {title}</h2></header>
      <form onSubmit={submit} className="space-y-4 p-4">
        <p className="text-xs text-muted-foreground">{description}</p>
        <div className="grid grid-cols-2 gap-3">
          {fields.map((f) => (
            <div key={f.key} className="space-y-1">
              <Label htmlFor={`${title}-${f.key}`} className="text-xs">{f.label} <span className="text-muted-foreground">({f.unit})</span></Label>
              <Input id={`${title}-${f.key}`} type="number" step="any" inputMode="decimal" value={values[f.key]} onChange={(e) => setValues((p) => ({ ...p, [f.key]: e.target.value }))} className="font-mono" />
            </div>
          ))}
        </div>
        <Button type="submit">Calculate</Button>
        {error && <p role="alert" className="text-sm text-critical">{error}</p>}
        {result && (
          <dl className="grid grid-cols-2 gap-3 rounded-md border border-border bg-secondary/60 p-3">
            {outputs.map((o) => (<div key={o.key}><dt className="text-xs text-muted-foreground">{o.label}</dt><dd className="font-mono text-lg font-semibold">{fmt(result[o.key], o.digits ?? 2)} <span className="text-xs font-normal text-muted-foreground">{o.unit}</span></dd></div>))}
          </dl>
        )}
        {note && <p className="text-xs text-muted-foreground">{note}</p>}
      </form>
    </section>
  );
}

function SurveyCard() {
  const [text, setText] = useState("");
  const parsed = useMemo(() => parseSurvey(text), [text]);
  const stations = useMemo(() => (parsed.rows.length > 1 ? minimumCurvature(parsed.rows) : []), [parsed]);
  const last = stations.at(-1);
  const maxDls = stations.reduce((m, s) => Math.max(m, s.dls), 0);
  return (
    <section className="panel lg:col-span-2">
      <header className="panel-header"><h2 className="panel-title flex items-center gap-2"><Compass className="h-4 w-4 text-primary" aria-hidden="true" /> Directional survey (minimum curvature)</h2></header>
      <div className="space-y-4 p-4">
        <p className="text-xs text-muted-foreground">Paste survey stations from your directional driller, one per line: measured depth (ft), inclination (deg), azimuth (deg). Nothing is stored.</p>
        <Textarea value={text} onChange={(e) => setText(e.target.value)} rows={6} className="font-mono text-xs" placeholder={"0, 0, 0\n1000, 0, 0\n2000, 30, 90"} aria-label="Survey stations" />
        {parsed.errors.length > 0 && <p role="alert" className="text-sm text-critical">{parsed.errors.join(" · ")}</p>}
        {last && (
          <>
            <dl className="grid grid-cols-2 gap-3 rounded-md border border-border bg-secondary/60 p-3 sm:grid-cols-4">
              {[["TVD at last station", fmt(last.tvd, 1), "ft"], ["Northing", fmt(last.north, 1), "ft"], ["Easting", fmt(last.east, 1), "ft"], ["Max dogleg", fmt(maxDls, 2), "deg/100ft"]].map(([l, v, u]) => (
                <div key={l}><dt className="text-xs text-muted-foreground">{l}</dt><dd className="font-mono text-lg font-semibold">{v} <span className="text-xs font-normal text-muted-foreground">{u}</span></dd></div>
              ))}
            </dl>
            <div className="overflow-x-auto"><table className="w-full text-left text-sm"><thead><tr className="text-xs text-muted-foreground"><th className="py-1 pr-4">MD</th><th className="pr-4">Inc</th><th className="pr-4">Azi</th><th className="pr-4">TVD</th><th className="pr-4">N</th><th className="pr-4">E</th><th>DLS</th></tr></thead>
              <tbody className="font-mono">{stations.map((s, i) => (<tr key={i} className="border-t border-border"><td className="py-1 pr-4">{fmt(s.md, 0)}</td><td className="pr-4">{fmt(s.inc, 1)}</td><td className="pr-4">{fmt(s.azi, 1)}</td><td className="pr-4">{fmt(s.tvd, 1)}</td><td className="pr-4">{fmt(s.north, 1)}</td><td className="pr-4">{fmt(s.east, 1)}</td><td>{fmt(s.dls, 2)}</td></tr>))}</tbody></table></div>
          </>
        )}
      </div>
    </section>
  );
}

export default function Toolkit() {
  return (
    <div className="mx-auto w-full max-w-6xl space-y-6">
      <PageHeader title="Engineering Toolkit" description="Standard oilfield relations in API field units. Every result comes from your inputs; nothing is simulated or pre-filled." />
      <div className="grid gap-4 lg:grid-cols-2">
        <Card icon={Droplets} title="Pump output (triplex)" description="Output of a triplex mud pump from liner size, stroke, rate and volumetric efficiency."
          fields={[{ key: "linerIn", label: "Liner ID", unit: "in", default: "" }, { key: "strokeIn", label: "Stroke length", unit: "in", default: "" }, { key: "spm", label: "Strokes per minute", unit: "spm", default: "" }, { key: "eff", label: "Efficiency", unit: "%", default: "" }]}
          compute={triplexPump} outputs={[{ key: "bblPerStroke", label: "Output per stroke", unit: "bbl/stk", digits: 4 }, { key: "bblPerMin", label: "Rate", unit: "bbl/min", digits: 2 }, { key: "gpm", label: "Flow rate", unit: "gpm", digits: 0 }]} />
        <Card icon={Waves} title="Capacities and bottoms-up" description="Annular and string volumes, bottoms-up time and a full circulation."
          fields={[{ key: "holeIn", label: "Hole / casing ID", unit: "in", default: "" }, { key: "pipeOdIn", label: "Pipe OD", unit: "in", default: "" }, { key: "pipeIdIn", label: "Pipe ID", unit: "in", default: "" }, { key: "lengthFt", label: "Length", unit: "ft", default: "" }, { key: "bblPerMin", label: "Pump rate", unit: "bbl/min", default: "" }]}
          compute={(v) => { if (v.holeIn <= v.pipeOdIn) throw new Error("Hole size must be larger than pipe OD."); if (v.pipeIdIn >= v.pipeOdIn) throw new Error("Pipe ID must be smaller than pipe OD."); return volumes(v); }}
          outputs={[{ key: "annularBbl", label: "Annular volume", unit: "bbl", digits: 1 }, { key: "stringBbl", label: "String volume", unit: "bbl", digits: 1 }, { key: "bottomsUpMin", label: "Bottoms-up", unit: "min", digits: 1 }, { key: "fullCycleMin", label: "Full circulation", unit: "min", digits: 1 }]} />
        <Card icon={Scale} title="Pore pressure and overbalance" description="Equivalent mud weight of a formation pressure, with a trip margin, and the overbalance of your current mud."
          fields={[{ key: "poreFluidPsi", label: "Formation pressure", unit: "psi", default: "" }, { key: "tvdFt", label: "TVD", unit: "ft", default: "" }, { key: "mwPpg", label: "Current mud weight", unit: "ppg", default: "" }, { key: "tripMarginPpg", label: "Trip margin", unit: "ppg", default: "0", positive: false }]}
          compute={balance} outputs={[{ key: "equivMwPpg", label: "Equivalent mud weight", unit: "ppg" }, { key: "requiredMwPpg", label: "Required with margin", unit: "ppg" }, { key: "hydrostaticPsi", label: "Hydrostatic", unit: "psi", digits: 0 }, { key: "overbalancePsi", label: "Overbalance", unit: "psi", digits: 0 }]} />
        <Card icon={Scale} title="Buoyed string weight" description="Hookload contribution of a string section in mud."
          fields={[{ key: "airLbFt", label: "Air weight", unit: "lb/ft", default: "" }, { key: "lengthFt", label: "Length", unit: "ft", default: "" }, { key: "mwPpg", label: "Mud weight", unit: "ppg", default: "" }]}
          compute={(v) => ({ bf: buoyancyFactor(v.mwPpg), kips: buoyedWeightKlbs(v.airLbFt, v.lengthFt, v.mwPpg) })} outputs={[{ key: "bf", label: "Buoyancy factor", unit: "", digits: 3 }, { key: "kips", label: "Buoyed weight", unit: "klbs", digits: 1 }]} />
        <SurveyCard />
      </div>
    </div>
  );
}
