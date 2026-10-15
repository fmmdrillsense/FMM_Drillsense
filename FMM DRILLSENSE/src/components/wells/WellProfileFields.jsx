import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { mergeProfile } from "@/lib/wellModel";

const GROUPS = [
  ["formation", "Formation", [["name", "Formation name", "text"], ["pore_sg", "Pore pressure (SG)"], ["frac_sg", "Fracture gradient (SG)"], ["surface_temp_c", "Surface temp (°C)"], ["geothermal_c_per_100m", "Geothermal gradient (°C/100 m)"]]],
  ["mud", "Mud", [["type", "Mud type", "text"], ["density_sg", "Density (SG)"], ["pv_cp", "Plastic viscosity (cP)"], ["yp_pa", "Yield point (Pa)"]]],
  ["bha", "BHA / Drillstring", [["bit_size_in", "Bit size (in)"], ["tfa_in2", "Nozzle TFA (in²)"], ["dp_od_in", "Drillpipe OD (in)"], ["dp_id_in", "Drillpipe ID (in)"], ["collar_od_in", "Collar OD (in)"], ["collar_id_in", "Collar ID (in)"], ["bha_length_m", "BHA length (m)"]]],
  ["geometry", "Well geometry", [["casing_shoe_md_m", "Casing shoe MD (m)"], ["casing_id_in", "Casing ID (in)"], ["tvd_md_ratio", "TVD / MD ratio"], ["surface_loss_bar", "Surface equipment loss (bar)"]]],
];

export default function WellProfileFields({ value, onChange }) {
  const p = mergeProfile(value);
  const set = (g, k, v, text) => onChange({ ...p, [g]: { ...p[g], [k]: text ? v : v === "" ? "" : Number(v) } });
  return (
    <div className="md:col-span-2 space-y-4">
      {GROUPS.map(([g, title, fields]) => (
        <fieldset key={g} className="rounded-lg border border-border p-3">
          <legend className="px-1 text-xs font-semibold text-foreground">{title}</legend>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            {fields.map(([k, label, type]) => (
              <div key={k} className="space-y-1">
                <Label className="text-[11px]">{label}</Label>
                <Input type={type || "number"} step="any" value={p[g][k] ?? ""} onChange={(e) => set(g, k, e.target.value, type === "text")} />
              </div>
            ))}
          </div>
        </fieldset>
      ))}
    </div>
  );
}
