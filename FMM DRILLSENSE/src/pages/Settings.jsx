const db = globalThis.__B44_DB__ || { auth:{ isAuthenticated: async()=>false, me: async()=>null }, entities:new Proxy({}, { get:()=>({ filter:async()=>[], get:async()=>null, create:async()=>({}), update:async()=>({}), delete:async()=>({}) }) }), integrations:{ Core:{ UploadFile:async()=>({ file_url:'' }) } } };

import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Separator } from "@/components/ui/separator";
import { Bell, BrainCircuit, Database, Shield, CheckCircle } from "lucide-react";
import OrganizationSettings from "@/components/settings/OrganizationSettings";

export default function Settings() {
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);

  // Alert threshold state
  const [thresholds, setThresholds] = useState({
    pit_volume: 5,
    flow_rate: 20,
    spp_drop: 200,
    gas_alarm: 100,
    torque_spike: 15,
    ecd_deviation: 0.5,
  });

  // AI config state
  const [aiConfig, setAiConfig] = useState({
    anomaly_detection: true,
    kick_detection: true,
    auto_optimization: true,
    model: "ensemble",
    confidence_threshold: 75,
  });

  // Data integration state
  const [dataIntegration, setDataIntegration] = useState({
    witsml_url: "",
    refresh_interval: 5,
    openlab_url: "https://live.openlab.app",
    openlab_token: "",
  });

  // Security state
  const [security, setSecurity] = useState({
    two_factor: false,
    audit_logging: true,
  });

  const handleSave = async () => {
    setSaving(true);
    // Persist to PlatformConfig — find existing record or create
    const existing = await db.entities.PlatformConfig.list();
    const settingsPayload = {
      thresholds: JSON.stringify(thresholds),
      ai_config: JSON.stringify(aiConfig),
      data_integration: JSON.stringify(dataIntegration),
      security: JSON.stringify(security),
    };
    if (existing.length > 0) {
      await db.entities.PlatformConfig.update(existing[0].id, settingsPayload);
    } else {
      await db.entities.PlatformConfig.create({
        company_name: "DrillSense",
        access_code: "DRILLSENSE",
        ...settingsPayload,
      });
    }
    setSaving(false);
    setSaved(true);
    setTimeout(() => setSaved(false), 3000);
  };

  return (
    <div className="space-y-6 max-w-4xl">
      <div>
        <h1 className="text-2xl font-bold text-foreground tracking-tight">Settings</h1>
        <p className="text-sm text-muted-foreground mt-1">Configure platform parameters and thresholds</p>
      </div>

      {/* Organization — admin only */}
      <OrganizationSettings />

      {/* Alert Thresholds */}
      <Card className="bg-card border-border">
        <CardHeader className="pb-3">
          <CardTitle className="text-base flex items-center gap-2">
            <Bell className="w-4 h-4 text-primary" /> Alert Thresholds
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <Label className="text-xs">Pit Volume Gain (bbl)</Label>
              <Input type="number" value={thresholds.pit_volume} onChange={e => setThresholds(p => ({...p, pit_volume: +e.target.value}))} className="bg-secondary/50" />
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs">Flow Rate Delta (GPM)</Label>
              <Input type="number" value={thresholds.flow_rate} onChange={e => setThresholds(p => ({...p, flow_rate: +e.target.value}))} className="bg-secondary/50" />
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs">SPP Drop Threshold (PSI)</Label>
              <Input type="number" value={thresholds.spp_drop} onChange={e => setThresholds(p => ({...p, spp_drop: +e.target.value}))} className="bg-secondary/50" />
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs">Gas Alarm Level (units)</Label>
              <Input type="number" value={thresholds.gas_alarm} onChange={e => setThresholds(p => ({...p, gas_alarm: +e.target.value}))} className="bg-secondary/50" />
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs">Torque Spike % Threshold</Label>
              <Input type="number" value={thresholds.torque_spike} onChange={e => setThresholds(p => ({...p, torque_spike: +e.target.value}))} className="bg-secondary/50" />
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs">ECD Deviation (ppg)</Label>
              <Input type="number" step="0.1" value={thresholds.ecd_deviation} onChange={e => setThresholds(p => ({...p, ecd_deviation: +e.target.value}))} className="bg-secondary/50" />
            </div>
          </div>
        </CardContent>
      </Card>

      {/* AI Configuration */}
      <Card className="bg-card border-border">
        <CardHeader className="pb-3">
          <CardTitle className="text-base flex items-center gap-2">
            <BrainCircuit className="w-4 h-4 text-primary" /> AI Configuration
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-medium">Enable AI Anomaly Detection</p>
              <p className="text-xs text-muted-foreground">Automated real-time anomaly scanning</p>
            </div>
            <Switch checked={aiConfig.anomaly_detection} onCheckedChange={v => setAiConfig(p => ({...p, anomaly_detection: v}))} />
          </div>
          <Separator className="bg-border" />
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-medium">Predictive Kick Detection</p>
              <p className="text-xs text-muted-foreground">AI-based early kick warning system</p>
            </div>
            <Switch checked={aiConfig.kick_detection} onCheckedChange={v => setAiConfig(p => ({...p, kick_detection: v}))} />
          </div>
          <Separator className="bg-border" />
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-medium">Auto-generate Optimization Recommendations</p>
              <p className="text-xs text-muted-foreground">AI suggests drilling parameter adjustments</p>
            </div>
            <Switch checked={aiConfig.auto_optimization} onCheckedChange={v => setAiConfig(p => ({...p, auto_optimization: v}))} />
          </div>
          <Separator className="bg-border" />
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2">
            <div className="space-y-1.5">
              <Label className="text-xs">AI Model</Label>
              <Select value={aiConfig.model} onValueChange={v => setAiConfig(p => ({...p, model: v}))}>
                <SelectTrigger className="bg-secondary/50"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="lstm_autoencoder">LSTM Autoencoder</SelectItem>
                  <SelectItem value="isolation_forest">Isolation Forest</SelectItem>
                  <SelectItem value="transformer">Transformer Model</SelectItem>
                  <SelectItem value="ensemble">Ensemble (Recommended)</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs">Minimum Confidence Threshold (%)</Label>
              <Input type="number" value={aiConfig.confidence_threshold} onChange={e => setAiConfig(p => ({...p, confidence_threshold: +e.target.value}))} className="bg-secondary/50" />
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Data Integration */}
      <Card className="bg-card border-border">
        <CardHeader className="pb-3">
          <CardTitle className="text-base flex items-center gap-2">
            <Database className="w-4 h-4 text-primary" /> Data Integration
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <Label className="text-xs">WITSML Server URL</Label>
              <Input placeholder="https://witsml-server.example.com" value={dataIntegration.witsml_url} onChange={e => setDataIntegration(p => ({...p, witsml_url: e.target.value}))} className="bg-secondary/50" />
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs">Data Refresh Interval (sec)</Label>
              <Input type="number" value={dataIntegration.refresh_interval} onChange={e => setDataIntegration(p => ({...p, refresh_interval: +e.target.value}))} className="bg-secondary/50" />
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs">OpenLab Base URL</Label>
              <Input value={dataIntegration.openlab_url} onChange={e => setDataIntegration(p => ({...p, openlab_url: e.target.value}))} className="bg-secondary/50 font-mono text-xs" />
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs">OpenLab API Token</Label>
              <Input type="password" placeholder="Connect via Live Monitor → Connect" value={dataIntegration.openlab_token} onChange={e => setDataIntegration(p => ({...p, openlab_token: e.target.value}))} className="bg-secondary/50" />
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Security */}
      <Card className="bg-card border-border">
        <CardHeader className="pb-3">
          <CardTitle className="text-base flex items-center gap-2">
            <Shield className="w-4 h-4 text-primary" /> Security & Access
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-medium">Two-Factor Authentication</p>
              <p className="text-xs text-muted-foreground">Require 2FA for all users</p>
            </div>
            <Switch checked={security.two_factor} onCheckedChange={v => setSecurity(p => ({...p, two_factor: v}))} />
          </div>
          <Separator className="bg-border" />
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-medium">Audit Logging</p>
              <p className="text-xs text-muted-foreground">Log all user actions and data changes</p>
            </div>
            <Switch checked={security.audit_logging} onCheckedChange={v => setSecurity(p => ({...p, audit_logging: v}))} />
          </div>
        </CardContent>
      </Card>

      <div className="flex justify-end pb-8">
        <Button onClick={handleSave} disabled={saving}>
          {saving ? "Saving..." : saved ? <><CheckCircle className="w-4 h-4 mr-2" />Saved!</> : "Save Settings"}
        </Button>
      </div>
    </div>
  );
}