import db from "@/lib/db";
import { useState, useEffect } from "react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Building2, CheckCircle } from "lucide-react";

export default function OrganizationSettings() {
  const [config, setConfig] = useState(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [companyName, setCompanyName] = useState("");
  const [welcomeMessage, setWelcomeMessage] = useState("");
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

  const handleSave = async () => {
    if (!companyName.trim()) return;
    setSaving(true);
    setError(null);
    try {
      const data = { company_name: companyName.trim(), welcome_message: welcomeMessage.trim() };
      if (config) await db.entities.PlatformConfig.update(config.id, data);
      else setConfig(await db.entities.PlatformConfig.create(data));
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
          <Building2 className="h-4 w-4 text-gray-500" aria-hidden="true" /> Organization
        </h2>
        <p className="mt-1 text-xs text-muted-foreground">Company name and welcome message. Invite colleagues from the Team page.</p>
      </header>
      <div className="space-y-5 p-5">
        {loading ? (
          <p className="py-4 text-center text-sm text-muted-foreground">Loading organization settings…</p>
        ) : !isAdmin ? (
          <div className="rounded-md border border-border bg-secondary px-4 py-3 text-sm text-foreground">
            <p className="font-medium">{config?.company_name || "Organization"}</p>
            <p className="mt-1 text-muted-foreground">Only administrators can change organization details.</p>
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
