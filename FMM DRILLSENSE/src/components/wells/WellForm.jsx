import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { X } from "lucide-react";
import WellProfileFields from "./WellProfileFields";
import { DEFAULT_PROFILE } from "@/lib/wellModel";

const STATUSES = ["drilling", "tripping", "casing", "cementing", "completed", "suspended", "abandoned"];
const WELL_TYPES = ["exploration", "development", "appraisal", "injection"];
const RISK_LEVELS = ["low", "moderate", "high", "critical"];

export default function WellForm({ well, onSubmit, onCancel }) {
  const [form, setForm] = useState(well || {
    name: "", field: "", operator: "", rig_name: "",
    status: "drilling", well_type: "exploration",
    latitude: "", longitude: "",
    target_depth_ft: "", current_depth_ft: "",
    spud_date: "", estimated_completion: "",
    mud_weight_ppg: "", risk_level: "low", notes: "", profile: DEFAULT_PROFILE
  });

  const handleSubmit = (e) => {
    e.preventDefault();
    const cleaned = { ...form };
    ["latitude", "longitude", "target_depth_ft", "current_depth_ft", "mud_weight_ppg"].forEach(k => {
      if (cleaned[k] !== "" && cleaned[k] !== undefined && cleaned[k] !== null) cleaned[k] = Number(cleaned[k]);
      else delete cleaned[k];
    });
    ["spud_date", "estimated_completion"].forEach(k => { if (!cleaned[k]) cleaned[k] = null; });
    for (const k of ["id", "created_date", "updated_at", "created_by"]) delete cleaned[k];
    onSubmit(cleaned);
  };

  const update = (key, val) => setForm(prev => ({ ...prev, [key]: val }));

  return (
    <div className="rounded-xl border border-border bg-card p-6">
      <div className="flex items-center justify-between mb-5">
        <h2 className="text-lg font-semibold text-foreground">{well ? "Edit Well" : "Add New Well"}</h2>
        <Button variant="ghost" size="icon" onClick={onCancel}><X className="w-4 h-4" /></Button>
      </div>
      <form onSubmit={handleSubmit} className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="space-y-1.5">
          <Label className="text-xs">Well Name *</Label>
          <Input value={form.name} onChange={e => update("name", e.target.value)} required placeholder="e.g. WELL-A1" />
        </div>
        <div className="space-y-1.5">
          <Label className="text-xs">Field *</Label>
          <Input value={form.field} onChange={e => update("field", e.target.value)} required placeholder="e.g. North Sea Block 22" />
        </div>
        <div className="space-y-1.5">
          <Label className="text-xs">Operator</Label>
          <Input value={form.operator} onChange={e => update("operator", e.target.value)} placeholder="Operating company" />
        </div>
        <div className="space-y-1.5">
          <Label className="text-xs">Rig Name</Label>
          <Input value={form.rig_name} onChange={e => update("rig_name", e.target.value)} placeholder="Rig identifier" />
        </div>
        <div className="space-y-1.5">
          <Label className="text-xs">Status</Label>
          <Select value={form.status} onValueChange={v => update("status", v)}>
            <SelectTrigger><SelectValue /></SelectTrigger>
            <SelectContent>{STATUSES.map(s => <SelectItem key={s} value={s}>{s.replace(/_/g, " ")}</SelectItem>)}</SelectContent>
          </Select>
        </div>
        <div className="space-y-1.5">
          <Label className="text-xs">Well Type</Label>
          <Select value={form.well_type} onValueChange={v => update("well_type", v)}>
            <SelectTrigger><SelectValue /></SelectTrigger>
            <SelectContent>{WELL_TYPES.map(t => <SelectItem key={t} value={t}>{t}</SelectItem>)}</SelectContent>
          </Select>
        </div>
        <div className="space-y-1.5">
          <Label className="text-xs">Target Depth (ft)</Label>
          <Input type="number" value={form.target_depth_ft} onChange={e => update("target_depth_ft", e.target.value)} />
        </div>
        <div className="space-y-1.5">
          <Label className="text-xs">Current Depth (ft)</Label>
          <Input type="number" value={form.current_depth_ft} onChange={e => update("current_depth_ft", e.target.value)} />
        </div>
        <div className="space-y-1.5">
          <Label className="text-xs">Mud Weight (ppg)</Label>
          <Input type="number" step="0.1" value={form.mud_weight_ppg} onChange={e => update("mud_weight_ppg", e.target.value)} />
        </div>
        <div className="space-y-1.5">
          <Label className="text-xs">Risk Level</Label>
          <Select value={form.risk_level} onValueChange={v => update("risk_level", v)}>
            <SelectTrigger><SelectValue /></SelectTrigger>
            <SelectContent>{RISK_LEVELS.map(r => <SelectItem key={r} value={r}>{r}</SelectItem>)}</SelectContent>
          </Select>
        </div>
        <div className="space-y-1.5">
          <Label className="text-xs">Spud Date</Label>
          <Input type="date" value={form.spud_date} onChange={e => update("spud_date", e.target.value)} />
        </div>
        <div className="space-y-1.5">
          <Label className="text-xs">Est. Completion</Label>
          <Input type="date" value={form.estimated_completion} onChange={e => update("estimated_completion", e.target.value)} />
        </div>
        <div className="md:col-span-2 space-y-1.5">
          <Label className="text-xs">Notes</Label>
          <Textarea value={form.notes} onChange={e => update("notes", e.target.value)} rows={2} />
        </div>
        <div className="md:col-span-2">
          <h3 className="text-sm font-semibold text-foreground">Well profile (used by Well Simulation)</h3>
          <p className="text-xs text-muted-foreground">Formation, mud, BHA and geometry drive the expected pressures, ECD and temperatures compared with live data.</p>
        </div>
        <WellProfileFields value={form.profile} onChange={(v) => update("profile", v)} />
        <div className="md:col-span-2 flex justify-end gap-3 pt-2">
          <Button type="button" variant="outline" onClick={onCancel}>Cancel</Button>
          <Button type="submit">{well ? "Update Well" : "Create Well"}</Button>
        </div>
      </form>
    </div>
  );
}