import React, { useState } from "react";
import { Link } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Loader2, Building2, HardHat } from "lucide-react";
import AuthLayout from "@/components/AuthLayout";
import GoogleIcon from "@/components/GoogleIcon";
import { isPlatformAdmin, recordCompanyLogin, workerSignIn } from "@/lib/companyAuth";
import { cn } from "@/lib/utils";

const MODES = [
  { id: "staff", label: "Company staff", icon: HardHat },
  { id: "account", label: "Company account", icon: Building2 },
];

function Field({ id, label, hint, ...props }) {
  return (
    <div className="space-y-2">
      <Label htmlFor={id}>{label}</Label>
      <Input id={id} name={id} className="h-12" required {...props} />
      {hint && <p className="text-xs text-muted-foreground">{hint}</p>}
    </div>
  );
}

/** Company account owners and the platform administrator sign in with email + password. */
function AccountForm({ busy, setBusy, setError }) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [googleLoading, setGoogleLoading] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    setError("");
    setBusy(true);
    try {
      const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
      if (error) throw error;
      if (await isPlatformAdmin()) {
        window.location.href = "/admin";
        return;
      }
      await recordCompanyLogin();
      window.location.href = "/";
    } catch (err) {
      setError(err.message || "Invalid email or password");
      setBusy(false);
    }
  };

  const google = async () => {
    setError("");
    setGoogleLoading(true);
    try {
      const { error } = await supabase.auth.signInWithOAuth({ provider: "google", options: { redirectTo: `${window.location.origin}/` } });
      if (error) throw error;
    } catch (err) {
      setError(err.message || "Google sign-in is not available.");
      setGoogleLoading(false);
    }
  };

  return (
    <>
      <form onSubmit={submit} className="space-y-4">
        <Field id="email" label="Company email" type="email" autoComplete="email" autoFocus placeholder="operations@company.com" value={email} onChange={(e) => setEmail(e.target.value)} />
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <Label htmlFor="password">Password</Label>
            <Link to="/forgot-password" className="text-xs text-primary hover:underline">Forgot password?</Link>
          </div>
          <Input id="password" name="password" type="password" autoComplete="current-password" placeholder="••••••••" value={password} onChange={(e) => setPassword(e.target.value)} className="h-12" required />
        </div>
        <Button type="submit" className="h-12 w-full font-medium" disabled={busy || googleLoading}>
          {busy ? <><Loader2 className="mr-2 h-4 w-4 animate-spin" />Signing in...</> : "Sign in"}
        </Button>
      </form>
      <div className="relative my-6">
        <div className="absolute inset-0 flex items-center"><div className="w-full border-t border-border" /></div>
        <div className="relative flex justify-center text-xs uppercase"><span className="bg-card px-3 text-muted-foreground">or</span></div>
      </div>
      <Button variant="outline" type="button" className="h-12 w-full text-sm font-medium" onClick={google} disabled={busy || googleLoading}>
        <GoogleIcon className="mr-2 h-5 w-5" />{googleLoading ? "Connecting to Google..." : "Continue with Google"}
      </Button>
    </>
  );
}

/** Company workers: full name, role, company name, company email and the company access code or password. */
function StaffForm({ busy, setBusy, setError }) {
  const [form, setForm] = useState({ fullName: "", jobRole: "", companyName: "", companyEmail: "", secret: "" });
  const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }));

  const submit = async (e) => {
    e.preventDefault();
    setError("");
    setBusy(true);
    try {
      await workerSignIn({ ...form, companyEmail: form.companyEmail.trim() });
      window.location.href = "/";
    } catch (err) {
      setError(err.message || "Company details, password or access code are not correct.");
      setBusy(false);
    }
  };

  return (
    <form onSubmit={submit} className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <Field id="full-name" label="Full name" autoComplete="name" autoFocus placeholder="Kwame Mensah" value={form.fullName} onChange={set("fullName")} />
        <Field id="job-role" label="Your role" autoComplete="organization-title" placeholder="Drilling engineer" value={form.jobRole} onChange={set("jobRole")} />
      </div>
      <Field id="company-name" label="Company name" autoComplete="organization" value={form.companyName} onChange={set("companyName")} />
      <Field id="company-email" label="Company email" type="email" autoComplete="off" placeholder="operations@company.com" value={form.companyEmail} onChange={set("companyEmail")} />
      <Field
        id="company-secret"
        label="Company access code or password"
        type="password"
        autoComplete="off"
        value={form.secret}
        onChange={set("secret")}
        hint="Use the unique code your company set up, or the company account password. Your company is emailed every time someone signs in."
      />
      <Button type="submit" className="h-12 w-full font-medium" disabled={busy}>
        {busy ? <><Loader2 className="mr-2 h-4 w-4 animate-spin" />Entering workspace...</> : "Enter company workspace"}
      </Button>
    </form>
  );
}

export default function Login() {
  const [mode, setMode] = useState("staff");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  return (
    <AuthLayout
      subtitle={mode === "staff" ? "Sign in to your company's workspace" : "Company account and administrator sign-in"}
      footer={<>New company? <Link to="/register" className="font-medium text-primary hover:underline">Create a company account</Link></>}
    >
      <div role="tablist" aria-label="Sign-in type" className="mb-6 grid grid-cols-2 gap-1 rounded-lg bg-secondary p-1">
        {MODES.map(({ id, label, icon: Icon }) => (
          <button
            key={id}
            type="button"
            role="tab"
            aria-selected={mode === id}
            onClick={() => { setMode(id); setError(""); }}
            disabled={busy}
            className={cn("flex h-10 items-center justify-center gap-2 rounded-md text-sm font-medium transition-colors", mode === id ? "bg-white text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground")}
          >
            <Icon className="h-4 w-4" aria-hidden="true" />{label}
          </button>
        ))}
      </div>
      {error && <div role="alert" className="mb-4 rounded-lg bg-destructive/10 p-3 text-sm text-destructive">{error}</div>}
      {mode === "staff"
        ? <StaffForm busy={busy} setBusy={setBusy} setError={setError} />
        : <AccountForm busy={busy} setBusy={setBusy} setError={setError} />}
    </AuthLayout>
  );
}
