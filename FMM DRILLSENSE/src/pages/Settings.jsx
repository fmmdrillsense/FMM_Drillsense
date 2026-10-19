import db from "@/lib/db";
import { useEffect, useState } from "react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Bell, BrainCircuit, Database, Shield, CheckCircle, Info } from "lucide-react";
import OrganizationSettings from "@/components/settings/OrganizationSettings";
import PageHeader from "@/components/layout/PageHeader";

const parseJson = (value) => {
  if (!value) return null;
  if (typeof value === "object") return value;
  try { return JSON.parse(value); } catch { return null; }
};

function Section({ icon: Icon, title, description, children }) {
  return (
    <section className="rounded-lg border border-border bg-card">
      <header className="border-b border-border px-5 py-4">
        <h2 className="flex items-center gap-2 text-sm font-semibold text-foreground">
          <Icon className="h-4 w-4 text-gray-500" aria-hidden="true" /> {title}
        </h2>
        {description && <p className="mt-1 text-xs text-muted-foreground">{description}</p>}
      </header>
      <div className="space-y-4 p-5">{children}</div>
    </section>
  );
}

function Field({ id, label, children, hint }) {
  return (
    <div className="space-y-1.5">
      <Label htmlFor={id} className="text-sm">{label}</Label>
      {children}
      {hint && <p className="text-xs text-muted-foreground">{hint}</p>}
    </div>
  );
}

function ToggleRow({ id, title, description, checked, onCheckedChange }) {
  return (
    <div className="flex items-start justify-between gap-4 border-b border-border py-3 last:border-0 last:pb-0 first:pt-0">
      <div>
        <Label htmlFor={id} className="text-sm font-medium text-foreground">{title}</Label>
        <p className="text-xs text-muted-foreground">{description}</p>
      </div>
      <Switch id={id} checked={checked} onCheckedChange={onCheckedChange} />
    </div>
  );
}

export default function Settings() {
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [saveError, setSaveError] = useState(null);
  const [configId, setConfigId] = useState(null);

  const [thresholds, setThresholds] = useState({ pit_volume: 5, flow_rate: 20, spp_drop: 200, gas_alarm: 100, torque_spike: 15, ecd_deviation: 0.5 });
  const [aiConfig, setAiConfig] = useState({ anomaly_detection: true, kick_detection: true, auto_optimization: true, model: "ensemble", confidence_threshold: 75 });
  const [dataIntegration, setDataIntegration] = useState({ witsml_url: "", refresh_interval: 5, openlab_url: "https://live.openlab.app" });
  const [security, setSecurity] = useState({ two_factor: false, audit_logging: true });

  useEffect(() => {
    let disposed = false;
    db.entities.PlatformConfig.list()
      .then(async (rows) => {
        const id = rows?.[0]?.id || null;
        if (disposed) return;
        setConfigId(id);
        if (!id) return;
        const { data } = await db.supabase.from("platform_config").select("thresholds,ai_config,data_integration,security").eq("id", id).maybeSingle();
        if (disposed || !data) return;
        const t = parseJson(data.thresholds); if (t) setThresholds((p) => ({ ...p, ...t }));
        const a = parseJson(data.ai_config); if (a) setAiConfig((p) => ({ ...p, ...a }));
        const d = parseJson(data.data_integration);
        if (d) { const { openlab_token: _omit, ...rest } = d; setDataIntegration((p) => ({ ...p, ...rest })); }
        const s = parseJson(data.security); if (s) setSecurity((p) => ({ ...p, ...s }));
      })
      .catch(() => {});
    return () => { disposed = true; };
  }, []);

  const handleSave = async () => {
    setSaving(true);
    setSaveError(null);
    try {
      if (!configId) throw new Error("No platform configuration exists for your organization. Save the organization settings above first.");
      await db.entities.PlatformConfig.update(configId, {
        thresholds: JSON.stringify(thresholds),
        ai_config: JSON.stringify(aiConfig),
        data_integration: JSON.stringify(dataIntegration),
        security: JSON.stringify(security),
      });
      setSaved(true);
      setTimeout(() => setSaved(false), 3000);
    } catch (error) {
      setSaveError(error.message || "Settings could not be saved. Administrator access is required.");
    } finally {
      setSaving(false);
    }
  };

  const numberInput = (setter, key, step) => ({
    type: "number",
    step,
    onChange: (e) => setter((p) => ({ ...p, [key]: +e.target.value })),
  });

  return (
    <div className="mx-auto w-full max-w-4xl space-y-6">
      <PageHeader title="Settings" description="Organization, alerting, AI and integration preferences. Changes require administrator access and are enforced by row-level security." />

      <OrganizationSettings />

      <Section icon={Bell} title="Alert thresholds" description="Stored threshold preferences for your organization. Units are shown as configured.">
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <Field id="t-pit" label="Pit volume gain (bbl)"><Input id="t-pit" value={thresholds.pit_volume} {...numberInput(setThresholds, "pit_volume")} /></Field>
          <Field id="t-flow" label="Flow rate delta (GPM)"><Input id="t-flow" value={thresholds.flow_rate} {...numberInput(setThresholds, "flow_rate")} /></Field>
          <Field id="t-spp" label="SPP drop threshold (PSI)"><Input id="t-spp" value={thresholds.spp_drop} {...numberInput(setThresholds, "spp_drop")} /></Field>
          <Field id="t-gas" label="Gas alarm level (units)"><Input id="t-gas" value={thresholds.gas_alarm} {...numberInput(setThresholds, "gas_alarm")} /></Field>
          <Field id="t-torque" label="Torque spike threshold (%)"><Input id="t-torque" value={thresholds.torque_spike} {...numberInput(setThresholds, "torque_spike")} /></Field>
          <Field id="t-ecd" label="ECD deviation (ppg)"><Input id="t-ecd" value={thresholds.ecd_deviation} {...numberInput(setThresholds, "ecd_deviation", "0.1")} /></Field>
        </div>
      </Section>

      <Section icon={BrainCircuit} title="AI configuration" description="Stored preferences. AI output is decision support and always requires engineer review.">
        <div>
          <ToggleRow id="ai-anomaly" title="AI anomaly detection" description="Automated real-time anomaly scanning" checked={aiConfig.anomaly_detection} onCheckedChange={(v) => setAiConfig((p) => ({ ...p, anomaly_detection: v }))} />
          <ToggleRow id="ai-kick" title="Predictive kick detection" description="Early kick warning from live measurements" checked={aiConfig.kick_detection} onCheckedChange={(v) => setAiConfig((p) => ({ ...p, kick_detection: v }))} />
          <ToggleRow id="ai-opt" title="Generate optimization recommendations" description="Suggests parameter reviews; never changes setpoints by itself" checked={aiConfig.auto_optimization} onCheckedChange={(v) => setAiConfig((p) => ({ ...p, auto_optimization: v }))} />
        </div>
        <div className="grid grid-cols-1 gap-4 pt-2 md:grid-cols-2">
          <Field id="ai-model" label="Preferred model">
            <Select value={aiConfig.model} onValueChange={(v) => setAiConfig((p) => ({ ...p, model: v }))}>
              <SelectTrigger id="ai-model"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="lstm_autoencoder">LSTM Autoencoder</SelectItem>
                <SelectItem value="isolation_forest">Isolation Forest</SelectItem>
                <SelectItem value="transformer">Transformer Model</SelectItem>
                <SelectItem value="ensemble">Ensemble</SelectItem>
              </SelectContent>
            </Select>
          </Field>
          <Field id="ai-conf" label="Minimum confidence threshold (%)"><Input id="ai-conf" value={aiConfig.confidence_threshold} {...numberInput(setAiConfig, "confidence_threshold")} /></Field>
        </div>
      </Section>

      <Section icon={Database} title="Data integration" description="Connection endpoints. Credentials are entered in Live Monitor and are never stored in these settings.">
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <Field id="di-witsml" label="WITSML server URL"><Input id="di-witsml" placeholder="https://witsml-server.example.com" value={dataIntegration.witsml_url} onChange={(e) => setDataIntegration((p) => ({ ...p, witsml_url: e.target.value }))} /></Field>
          <Field id="di-refresh" label="Data refresh interval (s)"><Input id="di-refresh" value={dataIntegration.refresh_interval} {...numberInput(setDataIntegration, "refresh_interval")} /></Field>
          <Field id="di-openlab" label="OpenLab base URL" hint="API tokens are entered when connecting in Live Monitor."><Input id="di-openlab" className="font-mono text-sm" value={dataIntegration.openlab_url} onChange={(e) => setDataIntegration((p) => ({ ...p, openlab_url: e.target.value }))} /></Field>
        </div>
      </Section>

      <Section icon={Shield} title="Security and access" description="Stored policy preferences for your organization.">
        <div>
          <ToggleRow id="sec-2fa" title="Two-factor authentication" description="Require 2FA for all users" checked={security.two_factor} onCheckedChange={(v) => setSecurity((p) => ({ ...p, two_factor: v }))} />
          <ToggleRow id="sec-audit" title="Audit logging" description="Log user actions and data changes" checked={security.audit_logging} onCheckedChange={(v) => setSecurity((p) => ({ ...p, audit_logging: v }))} />
        </div>
      </Section>

      {saveError && (
        <div role="alert" className="flex items-start gap-2 rounded-md border border-critical/30 bg-critical/5 px-4 py-3 text-sm text-critical">
          <Info className="mt-0.5 h-4 w-4 flex-shrink-0" aria-hidden="true" /> {saveError}
        </div>
      )}

      <div className="sticky bottom-0 -mx-4 flex justify-end border-t border-border bg-white/95 px-4 py-3 sm:mx-0 sm:rounded-lg sm:border">
        <Button onClick={handleSave} disabled={saving}>
          {saving ? "Saving…" : saved ? <><CheckCircle className="h-4 w-4" />Saved</> : "Save settings"}
        </Button>
      </div>
    </div>
  );
}
