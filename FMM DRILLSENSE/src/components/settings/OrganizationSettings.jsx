import db from "@/lib/db";
import { useState, useEffect } from "react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Building2, KeyRound, Eye, EyeOff, CheckCircle, RefreshCw, Copy } from "lucide-react";

export default function OrganizationSettings() {
  const [config, setConfig] = useState(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [companyName, setCompanyName] = useState("");
  const [accessCode, setAccessCode] = useState("");
  const [welcomeMessage, setWelcomeMessage] = useState("");
  const [showCode, setShowCode] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let disposed = false;
    Promise.allSettled([db.entities.PlatformConfig.list(), db.auth.me()]).then(([configResult, userResult]) => {
      if (disposed) return;
      const cfg = configResult.status === "fulfilled" ? configResult.value?.[0] : null;
      if (cfg) {
        setConfig(cfg);
        setCompanyName(cfg.company_name || "");
        setWelcomeMessage(cfg.welcome_message || "");
      }
      setIsAdmin(userResult.status === "fulfilled" && userResult.value?.role === "admin");
      setLoading(false);
    });
    return () => { disposed = true; };
  }, []);

  const generateCode = () => {
    const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
    const values = new Uint32Array(8);
    crypto.getRandomValues(values);
    setAccessCode(Array.from(values, (v) => chars[v % chars.length]).join(""));
    setShowCode(true);
  };

  const copyCode = () => navigator.clipboard?.writeText(accessCode).catch(() => {});

  const handleSave = async () => {
    if (!companyName.trim()) return;
    if (!config && !accessCode.trim()) { setError("Set an access code for the first configuration."); return; }
    setSaving(true);
    setError(null);
    try {
      const data = { company_name: companyName.trim(), welcome_message: welcomeMessage.trim() };
      if (accessCode.trim()) data.access_code = accessCode.trim();
      if (config) await db.entities.PlatformConfig.update(config.id, data);
      else setConfig(await db.entities.PlatformConfig.create(data));
      setAccessCode("");
      setSaved(true);
      setTimeout(() => setSaved(false), 3000);
    } catch (err) {
      setError(err.message || "Organization settings could not be saved.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <section className="rounded-lg border border-border bg-card">
      <header className="border-b border-border px-5 py-4">
        <h2 className="flex items-center gap-2 text-sm font-semibold text-foreground">
          <Building2 className="h-4 w-4 text-gray-500" aria-hidden="true" /> Organization and access control
        </h2>
        <p className="mt-1 text-xs text-muted-foreground">Company name, welcome message and the access code new users must enter to register.</p>
      </header>
      <div className="space-y-5 p-5">
        {loading ? (
          <p className="py-4 text-center text-sm text-muted-foreground">Loading organization settings…</p>
        ) : !isAdmin ? (
          <div className="rounded-md border border-border bg-secondary px-4 py-3 text-sm text-foreground">
            <p className="font-medium">{config?.company_name || "Organization"}</p>
            <p className="mt-1 text-muted-foreground">Only administrators can change organization details and the registration access code.</p>
          </div>
        ) : (
          <>
            <div className="space-y-1.5">
              <Label htmlFor="org-name">Company / organization name</Label>
              <Input id="org-name" placeholder="e.g. DrillCo Energy Ltd." value={companyName} onChange={(e) => setCompanyName(e.target.value)} />
              <p className="text-xs text-muted-foreground">Displayed on the registration screen.</p>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="org-welcome">Welcome message (optional)</Label>
              <Input id="org-welcome" placeholder="e.g. Welcome to the DrillCo drilling intelligence platform" value={welcomeMessage} onChange={(e) => setWelcomeMessage(e.target.value)} />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="org-code" className="flex items-center gap-1.5"><KeyRound className="h-3.5 w-3.5" aria-hidden="true" /> Registration access code</Label>
              <div className="flex gap-2">
                <div className="relative flex-1">
                  <Input
                    id="org-code"
                    type={showCode ? "text" : "password"}
                    autoComplete="off"
                    placeholder={config ? "Leave blank to keep the current code" : "Enter or generate an access code"}
                    value={accessCode}
                    onChange={(e) => setAccessCode(e.target.value)}
                    className="pr-10 font-mono"
                  />
                  <button type="button" onClick={() => setShowCode(!showCode)} aria-label={showCode ? "Hide code" : "Show code"} className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground">
                    {showCode ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
                <Button variant="outline" size="icon" onClick={generateCode} title="Generate random code" aria-label="Generate random code"><RefreshCw className="h-4 w-4" /></Button>
                <Button variant="outline" size="icon" onClick={copyCode} title="Copy code" aria-label="Copy code" disabled={!accessCode}><Copy className="h-4 w-4" /></Button>
              </div>
              <p className="text-xs text-muted-foreground">The current code is never displayed. Enter a new one only when you want to change it; existing users are unaffected.</p>
            </div>

            {error && <div role="alert" className="rounded-md border border-critical/30 bg-critical/5 px-3 py-2 text-sm text-critical">{error}</div>}

            <div className="flex justify-end">
              <Button onClick={handleSave} disabled={saving || !companyName.trim()}>
                {saving ? "Saving…" : saved ? <><CheckCircle className="h-4 w-4" /> Saved</> : "Save organization settings"}
              </Button>
            </div>
          </>
        )}
      </div>
    </section>
  );
}
