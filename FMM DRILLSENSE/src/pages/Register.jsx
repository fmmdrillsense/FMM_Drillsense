import React, { useState } from "react";
import { Link } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { LEGAL_VERSION } from "@/lib/legalContent";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Building2, Mail, Loader2, KeyRound } from "lucide-react";
import AuthLayout from "@/components/AuthLayout";

// Company account creation. The company email + password open the company account; the unique access code is what
// the company's workers use (with their full name and role) to enter the workspace from any computer.
export default function Register() {
  const [form, setForm] = useState({ companyName: "", fullName: "", email: "", password: "", confirmPassword: "", accessCode: "", confirmCode: "" });
  const [agreed, setAgreed] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [showVerification, setShowVerification] = useState(false);
  const [verificationCode, setVerificationCode] = useState("");
  const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }));

  const createAccount = async () => {
    const { data, error: signUpError } = await supabase.auth.signUp({
      email: form.email.trim(),
      password: form.password,
      options: {
        // Deliberately omit emailRedirectTo. Verification is completed with the six-digit code below,
        // so the email never sends a company to a stale localhost callback.
        data: { full_name: form.fullName.trim() || form.companyName.trim(), company: form.companyName.trim(), access_code: form.accessCode.trim(), terms_version: LEGAL_VERSION },
      },
    });
    if (signUpError) throw signUpError;
    if (data.session) window.location.href = "/";
    else setShowVerification(true);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    const code = form.accessCode.trim();
    if (form.companyName.trim().length < 2) return setError("Enter the company name.");
    if (form.password.length < 8) return setError("The company password must be at least 8 characters.");
    if (form.password !== form.confirmPassword) return setError("Passwords do not match.");
    if (code.length < 6 || code.length > 64) return setError("The company access code must be 6 to 64 characters.");
    if (code !== form.confirmCode.trim()) return setError("Access codes do not match.");
    if (code === form.password) return setError("Use a different value for the access code and the password.");
    if (!agreed) return setError("Please accept the Terms of Service and Privacy Policy to continue.");
    setLoading(true);
    try {
      await createAccount();
    } catch (err) {
      setError(err.message || "Registration failed");
    } finally {
      setLoading(false);
    }
  };

  const verifyCode = async (e) => {
    e.preventDefault();
    setError("");
    const token = verificationCode.replace(/\D/g, "").slice(0, 6);
    if (token.length !== 6) return setError("Enter the six-digit code from the company inbox.");
    setLoading(true);
    try {
      const { data, error: verifyError } = await supabase.auth.verifyOtp({ email: form.email.trim(), token, type: "signup" });
      if (verifyError) throw verifyError;
      if (!data.session) throw new Error("The code was accepted, but no session was created. Please sign in.");
      window.location.href = "/";
    } catch (err) {
      setError(err.message || "That code is invalid or expired.");
    } finally {
      setLoading(false);
    }
  };

  const resendCode = async () => {
    setError("");
    setLoading(true);
    try {
      await createAccount();
    } catch (err) {
      setError(err.message || "Could not resend the code.");
    } finally {
      setLoading(false);
    }
  };

  if (showVerification) {
    return (
      <AuthLayout icon={Mail} title="Enter your verification code" subtitle={`We sent a six-digit code to ${form.email}`}>
        <form onSubmit={verifyCode} className="space-y-4">
          {error && <div role="alert" className="rounded-lg bg-destructive/10 p-3 text-sm text-destructive">{error}</div>}
          <div className="space-y-2">
            <Label htmlFor="verification-code">Verification code</Label>
            <Input id="verification-code" inputMode="numeric" autoComplete="one-time-code" maxLength={6} placeholder="123456" value={verificationCode} onChange={(e) => setVerificationCode(e.target.value.replace(/\D/g, "").slice(0, 6))} className="h-12 text-center text-xl tracking-[0.35em]" autoFocus required />
          </div>
          <Button type="submit" className="h-12 w-full font-medium" disabled={loading}>
            {loading ? <><Loader2 className="mr-2 h-4 w-4 animate-spin" />Verifying...</> : "Verify company email"}
          </Button>
        </form>
        <div className="mt-4 flex items-center justify-between text-sm">
          <button type="button" className="text-primary hover:underline" onClick={resendCode} disabled={loading}>Resend code</button>
          <Link to="/login" className="text-primary hover:underline">Go to sign in</Link>
        </div>
        <p className="mt-5 text-xs text-muted-foreground">The code expires soon. If it does not arrive, check spam or junk mail.</p>
      </AuthLayout>
    );
  }

  return (
    <AuthLayout
      icon={Building2}
      title="Create your company account"
      subtitle="Private company workspace · 14-day trial"
      footer={<>Already registered? <Link to="/login" className="font-medium text-primary hover:underline">Sign in</Link></>}
    >
      {error && <div role="alert" className="mb-4 rounded-lg bg-destructive/10 p-3 text-sm text-destructive">{error}</div>}
      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="space-y-2"><Label htmlFor="company">Company name</Label><Input id="company" autoComplete="organization" autoFocus value={form.companyName} onChange={set("companyName")} className="h-12" required /></div>
        <div className="space-y-2"><Label htmlFor="email">Company email</Label><Input id="email" type="email" autoComplete="email" placeholder="operations@company.com" value={form.email} onChange={set("email")} className="h-12" required /><p className="text-xs text-muted-foreground">Sign-in alerts for your company are sent here.</p></div>
        <div className="space-y-2"><Label htmlFor="full-name">Your full name</Label><Input id="full-name" autoComplete="name" value={form.fullName} onChange={set("fullName")} className="h-12" required /></div>
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-2"><Label htmlFor="password">Company password</Label><Input id="password" type="password" autoComplete="new-password" value={form.password} onChange={set("password")} className="h-12" minLength={8} required /></div>
          <div className="space-y-2"><Label htmlFor="confirm">Confirm password</Label><Input id="confirm" type="password" autoComplete="new-password" value={form.confirmPassword} onChange={set("confirmPassword")} className="h-12" minLength={8} required /></div>
        </div>
        <div className="space-y-3 rounded-lg border border-border bg-secondary/50 p-4">
          <p className="flex items-center gap-2 text-sm font-medium"><KeyRound className="h-4 w-4 text-primary" aria-hidden="true" />Company access code</p>
          <p className="text-xs text-muted-foreground">Your workers type this unique code to enter the company workspace. Only a scrambled copy is stored. You can change it later under Access Log.</p>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2"><Label htmlFor="access-code">Access code</Label><Input id="access-code" type="password" autoComplete="off" value={form.accessCode} onChange={set("accessCode")} className="h-12" minLength={6} maxLength={64} required /></div>
            <div className="space-y-2"><Label htmlFor="confirm-code">Confirm code</Label><Input id="confirm-code" type="password" autoComplete="off" value={form.confirmCode} onChange={set("confirmCode")} className="h-12" minLength={6} maxLength={64} required /></div>
          </div>
        </div>
        <label className="flex cursor-pointer items-start gap-2 text-xs text-muted-foreground">
          <input type="checkbox" checked={agreed} onChange={(e) => setAgreed(e.target.checked)} className="mt-0.5 h-4 w-4" />
          <span>I agree to the <Link to="/legal/terms" target="_blank" className="text-primary hover:underline">Terms of Service</Link>, <Link to="/legal/privacy" target="_blank" className="text-primary hover:underline">Privacy Policy</Link> and <Link to="/legal/aup" target="_blank" className="text-primary hover:underline">Acceptable Use Policy</Link>, and understand DrillSense is decision support, not a certified well-control system.</span>
        </label>
        <Button type="submit" className="h-12 w-full font-medium" disabled={loading}>
          {loading ? <><Loader2 className="mr-2 h-4 w-4 animate-spin" />Creating company account...</> : "Create company account"}
        </Button>
      </form>
    </AuthLayout>
  );
}
