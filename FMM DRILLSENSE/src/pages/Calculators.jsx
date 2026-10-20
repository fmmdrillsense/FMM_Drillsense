import { useState } from "react";
import { Calculator, Droplets, Gauge, ShieldCheck } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import PageHeader from "@/components/layout/PageHeader";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

// Every calculation runs in the database (public.* SQL functions) so results are identical across
// the app, exports and API. Oilfield units: ppg, psi, ft, gpm, in, cP, lbf/100ft2.
const num = (v) => (v === "" || v === null || v === undefined ? null : Number(v));
const fmt = (v, d = 2) => (v === null || v === undefined || !Number.isFinite(Number(v)) ? "—" : Number(v).toLocaleString(undefined, { minimumFractionDigits: d, maximumFractionDigits: d }));

function CalcCard({ icon: Icon, title, description, fields, run, outputs, note }) {
  const [values, setValues] = useState(() => Object.fromEntries(fields.map((f) => [f.key, f.default])));
  const [result, setResult] = useState(null);
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true); setError(null);
    try {
      const parsed = Object.fromEntries(fields.map((f) => [f.key, num(values[f.key])]));
      if (Object.values(parsed).some((v) => v === null || !Number.isFinite(v))) throw new Error("Fill in every field with a number.");
      setResult(await run(parsed));
    } catch (err) {
      setResult(null); setError(err.message || "Calculation failed.");
    } finally { setBusy(false); }
  };

  return (
    <section className="panel">
      <header className="panel-header">
        <h2 className="panel-title flex items-center gap-2"><Icon className="h-4 w-4 text-primary" aria-hidden="true" /> {title}</h2>
      </header>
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
        <Button type="submit" disabled={busy}>{busy ? "Calculating…" : "Calculate"}</Button>
        {error && <p role="alert" className="text-sm text-critical">{error}</p>}
        {result && (
          <dl className="grid grid-cols-2 gap-3 rounded-md border border-border bg-secondary/60 p-3">
            {outputs.map((o) => (
              <div key={o.key}>
                <dt className="text-xs text-muted-foreground">{o.label}</dt>
                <dd className="font-mono text-lg font-semibold">{fmt(result[o.key], o.digits ?? 2)} <span className="text-xs font-normal text-muted-foreground">{o.unit}</span></dd>
              </div>
            ))}
          </dl>
        )}
        {note && <p className="text-xs text-muted-foreground">{note}</p>}
      </form>
    </section>
  );
}

const rpc = async (name, args) => {
  const { data, error } = await supabase.rpc(name, args);
  if (error) throw error;
  return Array.isArray(data) ? data[0] : data;
};

export default function Calculators() {
  return (
    <div className="page">
      <PageHeader title="Engineering calculators" description="Hydraulics, well-control and drilling-efficiency calculations from the DrillSense engineering engine. Inputs are in oilfield units." />
      <div className="grid gap-4 lg:grid-cols-2 xl:grid-cols-3">
        <CalcCard
          icon={Droplets} title="Annular hydraulics and ECD"
          description="Bingham-plastic laminar annular pressure loss, equivalent circulating density and hydrostatic pressure."
          fields={[
            { key: "mw", label: "Mud weight", unit: "ppg", default: "10.5" },
            { key: "tvd", label: "True vertical depth", unit: "ft", default: "9500" },
            { key: "len", label: "Annulus length", unit: "ft", default: "9500" },
            { key: "flow", label: "Flow rate", unit: "gpm", default: "500" },
            { key: "hole", label: "Hole / casing ID", unit: "in", default: "8.5" },
            { key: "pipe", label: "Pipe OD", unit: "in", default: "5" },
            { key: "pv", label: "Plastic viscosity", unit: "cP", default: "20" },
            { key: "yp", label: "Yield point", unit: "lbf/100ft²", default: "12" },
          ]}
          run={async (v) => {
            const av = await rpc("annular_velocity_ft_min", { _flow_gpm: v.flow, _hole_in: v.hole, _pipe_od_in: v.pipe });
            const dp = await rpc("annular_dp_laminar_psi", { _length_ft: v.len, _flow_gpm: v.flow, _hole_in: v.hole, _pipe_od_in: v.pipe, _pv_cp: v.pv, _yp_lbf_100ft2: v.yp });
            const ecd = await rpc("ecd_ppg", { _mw_ppg: v.mw, _annular_dp_psi: dp, _tvd_ft: v.tvd });
            const hyd = await rpc("hydrostatic_psi", { _mw_ppg: v.mw, _tvd_ft: v.tvd });
            return { av, dp, ecd, hyd };
          }}
          outputs={[
            { key: "ecd", label: "ECD", unit: "ppg" },
            { key: "dp", label: "Annular pressure loss", unit: "psi", digits: 0 },
            { key: "av", label: "Annular velocity", unit: "ft/min", digits: 0 },
            { key: "hyd", label: "Hydrostatic pressure", unit: "psi", digits: 0 },
          ]}
          note="Laminar flow assumed. Verify the flow regime and use your hydraulics program for turbulent or complex geometries."
        />
        <CalcCard
          icon={ShieldCheck} title="Kill sheet"
          description="Kill mud weight, initial and final circulating pressure for the Driller's / Wait-and-Weight methods (vertical well)."
          fields={[
            { key: "sidp", label: "Shut-in drillpipe pressure", unit: "psi", default: "400" },
            { key: "mw", label: "Current mud weight", unit: "ppg", default: "10.5" },
            { key: "tvd", label: "True vertical depth", unit: "ft", default: "9500" },
            { key: "scr", label: "Slow circulating pressure", unit: "psi", default: "800" },
          ]}
          run={(v) => rpc("kill_sheet", { _sidp_psi: v.sidp, _mw_ppg: v.mw, _tvd_ft: v.tvd, _scr_psi: v.scr })}
          outputs={[
            { key: "kill_mw_ppg", label: "Kill mud weight", unit: "ppg" },
            { key: "icp_psi", label: "Initial circulating pressure", unit: "psi", digits: 0 },
            { key: "fcp_psi", label: "Final circulating pressure", unit: "psi", digits: 0 },
          ]}
          note="Reference calculation only. Follow your well-control procedures and have results verified by a qualified well-control supervisor."
        />
        <CalcCard
          icon={Gauge} title="MAASP and kick tolerance"
          description="Maximum allowable annular surface pressure and kick intensity from the casing-shoe fracture gradient."
          fields={[
            { key: "frac", label: "Fracture gradient at shoe", unit: "ppg", default: "14.2" },
            { key: "mw", label: "Current mud weight", unit: "ppg", default: "10.5" },
            { key: "shoe", label: "Shoe TVD", unit: "ft", default: "5200" },
            { key: "tvd", label: "Well TVD", unit: "ft", default: "9500" },
          ]}
          run={async (v) => ({
            maasp: await rpc("maasp_psi", { _frac_ppg: v.frac, _mw_ppg: v.mw, _shoe_tvd_ft: v.shoe }),
            kick: await rpc("kick_intensity_ppg", { _frac_ppg: v.frac, _mw_ppg: v.mw, _shoe_tvd_ft: v.shoe, _well_tvd_ft: v.tvd }),
          })}
          outputs={[
            { key: "maasp", label: "MAASP", unit: "psi", digits: 0 },
            { key: "kick", label: "Kick tolerance (intensity)", unit: "ppg" },
          ]}
        />
        <CalcCard
          icon={Calculator} title="Mechanical specific energy"
          description="Drilling efficiency indicator (Teale). A rising MSE at constant parameters can indicate bit dulling or dysfunction."
          fields={[
            { key: "wob", label: "Weight on bit", unit: "klbs", default: "25" },
            { key: "rpm", label: "Rotary speed", unit: "rpm", default: "120" },
            { key: "tq", label: "Torque", unit: "kft·lbf", default: "12" },
            { key: "rop", label: "Rate of penetration", unit: "ft/hr", default: "60" },
            { key: "bit", label: "Bit diameter", unit: "in", default: "8.5" },
          ]}
          run={async (v) => ({ mse: await rpc("mse_psi", { _wob_klbs: v.wob, _rpm: v.rpm, _torque_kft_lbs: v.tq, _rop_ft_hr: v.rop, _bit_dia_in: v.bit }) })}
          outputs={[{ key: "mse", label: "MSE", unit: "psi", digits: 0 }]}
        />
      </div>
    </div>
  );
}
