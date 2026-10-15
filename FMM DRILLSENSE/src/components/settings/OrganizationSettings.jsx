const db = globalThis.__B44_DB__ || { auth:{ isAuthenticated: async()=>false, me: async()=>null }, entities:new Proxy({}, { get:()=>({ filter:async()=>[], get:async()=>null, create:async()=>({}), update:async()=>({}), delete:async()=>({}) }) }), integrations:{ Core:{ UploadFile:async()=>({ file_url:'' }) } } };

import { useState, useEffect } from "react";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Building2, KeyRound, Eye, EyeOff, CheckCircle, RefreshCw, Copy } from "lucide-react";

export default function OrganizationSettings() {
  const [config, setConfig] = useState(null);
  const [companyName, setCompanyName] = useState("");
  const [accessCode, setAccessCode] = useState("");
  const [welcomeMessage, setWelcomeMessage] = useState("");
  const [showCode, setShowCode] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    db.entities.PlatformConfig.list().then((results) => {
      if (results.length > 0) {
        const cfg = results[0];
        setConfig(cfg);
        setCompanyName(cfg.company_name || "");
        setAccessCode(cfg.access_code || "");
        setWelcomeMessage(cfg.welcome_message || "");
      }
      setLoading(false);
    });
  }, []);

  const generateCode = () => {
    const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
    const code = Array.from({ length: 8 }, () => chars[Math.floor(Math.random() * chars.length)]).join("");
    setAccessCode(code);
  };

  const copyCode = () => {
    navigator.clipboard.writeText(accessCode);
  };

  const handleSave = async () => {
    if (!companyName.trim() || !accessCode.trim()) return;
    setSaving(true);
    const data = { company_name: companyName.trim(), access_code: accessCode.trim(), welcome_message: welcomeMessage.trim() };
    if (config) {
      await db.entities.PlatformConfig.update(config.id, data);
    } else {
      const created = await db.entities.PlatformConfig.create(data);
      setConfig(created);
    }
    setSaving(false);
    setSaved(true);
    setTimeout(() => setSaved(false), 3000);
  };

  if (loading) {
    return (
      <Card className="bg-card border-border">
        <CardContent className="py-8 text-center text-muted-foreground text-sm">Loading organization settings...</CardContent>
      </Card>
    );
  }

  return (
    <Card className="bg-card border-border">
      <CardHeader className="pb-3">
        <CardTitle className="text-base flex items-center gap-2">
          <Building2 className="w-4 h-4 text-primary" /> Organization & Access Control
        </CardTitle>
        <p className="text-xs text-muted-foreground mt-1">
          Set your company name and the access code required for new users to register.
        </p>
      </CardHeader>
      <CardContent className="space-y-5">
        <div className="space-y-1.5">
          <Label className="text-xs">Company / Organization Name</Label>
          <Input
            placeholder="e.g. DrillCo Energy Ltd."
            value={companyName}
            onChange={(e) => setCompanyName(e.target.value)}
            className="bg-secondary/50"
          />
          <p className="text-[11px] text-muted-foreground">Displayed on the login and registration screens.</p>
        </div>

        <div className="space-y-1.5">
          <Label className="text-xs">Welcome Message (optional)</Label>
          <Input
            placeholder="e.g. Welcome to the DrillCo Drilling Intelligence Platform"
            value={welcomeMessage}
            onChange={(e) => setWelcomeMessage(e.target.value)}
            className="bg-secondary/50"
          />
        </div>

        <div className="space-y-1.5">
          <Label className="text-xs flex items-center gap-1.5">
            <KeyRound className="w-3 h-3" /> Registration Access Code
          </Label>
          <div className="flex gap-2">
            <div className="relative flex-1">
              <Input
                type={showCode ? "text" : "password"}
                placeholder="Enter or generate an access code"
                value={accessCode}
                onChange={(e) => setAccessCode(e.target.value)}
                className="bg-secondary/50 font-mono pr-10"
              />
              <button
                type="button"
                onClick={() => setShowCode(!showCode)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
              >
                {showCode ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
              </button>
            </div>
            <Button variant="outline" size="icon" onClick={generateCode} title="Generate random code">
              <RefreshCw className="w-4 h-4" />
            </Button>
            <Button variant="outline" size="icon" onClick={copyCode} title="Copy code" disabled={!accessCode}>
              <Copy className="w-4 h-4" />
            </Button>
          </div>
          <p className="text-[11px] text-muted-foreground">
            Share this code with authorized users — they must enter it when creating an account.
          </p>
        </div>

        <div className="p-3 rounded-lg bg-primary/5 border border-primary/20">
          <p className="text-[11px] text-muted-foreground">
            <strong className="text-foreground">How it works:</strong> When a new user registers, they must enter this exact code. Without it, registration is blocked. Change the code at any time to revoke access for future registrations.
          </p>
        </div>

        <Button onClick={handleSave} disabled={saving || !companyName.trim() || !accessCode.trim()} className="w-full">
          {saving ? "Saving..." : saved ? <><CheckCircle className="w-4 h-4 mr-2" /> Saved!</> : "Save Organization Settings"}
        </Button>
      </CardContent>
    </Card>
  );
}