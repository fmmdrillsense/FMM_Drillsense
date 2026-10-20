import React, { useState } from "react";
import { Link } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { authRedirect } from "@/lib/authRedirect";
import { LEGAL_VERSION } from "@/lib/legalContent";
import { Button } from "@/components/ui/button"; import { Input } from "@/components/ui/input"; import { Label } from "@/components/ui/label";
import { UserPlus, Mail, Loader2, Building2 } from "lucide-react"; import AuthLayout from "@/components/AuthLayout"; import GoogleIcon from "@/components/GoogleIcon";

// Self-serve sign-up: every new customer gets a private workspace on a 14-day trial.
// A colleague invited from Team > Invite joins that workspace by registering with the invited email.
export default function Register() {
  const [fullName, setFullName] = useState("");
  const [company, setCompany] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [agreed, setAgreed] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [showConfirmation, setShowConfirmation] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    if (password !== confirmPassword) return setError("Passwords do not match");
    if (!agreed) return setError("Please accept the Terms of Service and Privacy Policy to continue");
    setLoading(true);
    try {
      const { data, error: signUpError } = await supabase.auth.signUp({
        email, password,
        options: { emailRedirectTo: authRedirect("/"), data: { full_name: fullName.trim() || email.split("@")[0], company: company.trim(), terms_version: LEGAL_VERSION } },
      });
      if (signUpError) throw signUpError;
      if (data.session) window.location.href = authRedirect("/");
      else setShowConfirmation(true);
    } catch (err) {
      setError(err.message || "Registration failed");
    } finally {
      setLoading(false);
    }
  };

  const handleGoogle = async () => {
    setError("");
    if (!agreed) return setError("Please accept the Terms of Service and Privacy Policy to continue");
    setGoogleLoading(true);
    try {
      const { error: oauthError } = await supabase.auth.signInWithOAuth({ provider: "google", options: { redirectTo: authRedirect("/") } });
      if (oauthError) throw oauthError;
    } catch (err) {
      setError(err.message || "Google sign-up is not available. Check the Supabase provider configuration.");
      setGoogleLoading(false);
    }
  };

  const busy = loading || googleLoading;

  if (showConfirmation) {
    return (
      <AuthLayout icon={Mail} title="Check your email" subtitle={`We sent a confirmation link to ${email}`}>
        <p className="mb-6 text-sm text-muted-foreground">Click the link in the email to activate your account, then log in. Your 14-day trial starts now.</p>
        <Button className="h-12 w-full font-medium" onClick={() => (window.location.href = authRedirect("/login"))}>Go to login</Button>
      </AuthLayout>
    );
  }

  return (
    <AuthLayout
      icon={UserPlus}
      title="Start your free trial"
      subtitle="14 days · private workspace · no card required"
      footer={<>Already have an account? <Link to="/login" className="font-medium text-primary hover:underline">Log in</Link></>}
    >
      <Button variant="outline" className="mb-6 h-12 w-full text-sm font-medium" onClick={handleGoogle} disabled={busy} type="button">
        <GoogleIcon className="mr-2 h-5 w-5" />{googleLoading ? "Connecting to Google..." : "Continue with Google"}
      </Button>
      <div className="relative mb-6">
        <div className="absolute inset-0 flex items-center"><div className="w-full border-t border-border" /></div>
        <div className="relative flex justify-center text-xs uppercase"><span className="bg-card px-3 text-muted-foreground">or</span></div>
      </div>
      {error && <div role="alert" className="mb-4 rounded-lg bg-destructive/10 p-3 text-sm text-destructive">{error}</div>}
      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="space-y-2"><Label htmlFor="full-name">Full name</Label><Input id="full-name" autoComplete="name" autoFocus value={fullName} onChange={(e) => setFullName(e.target.value)} className="h-12" required /></div>
        <div className="space-y-2">
          <Label htmlFor="company"><Building2 className="mr-1 inline h-3.5 w-3.5" />Company</Label>
          <Input id="company" autoComplete="organization" value={company} onChange={(e) => setCompany(e.target.value)} className="h-12" placeholder="Leave blank if you were invited by a colleague" />
        </div>
        <div className="space-y-2"><Label htmlFor="email">Work email</Label><Input id="email" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} className="h-12" required /></div>
        <div className="space-y-2"><Label htmlFor="password">Password</Label><Input id="password" type="password" autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} className="h-12" minLength={8} required /></div>
        <div className="space-y-2"><Label htmlFor="confirm">Confirm password</Label><Input id="confirm" type="password" autoComplete="new-password" value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)} className="h-12" minLength={8} required /></div>
        <label className="flex cursor-pointer items-start gap-2 text-xs text-muted-foreground">
          <input type="checkbox" checked={agreed} onChange={(e) => setAgreed(e.target.checked)} className="mt-0.5 h-4 w-4" />
          <span>I agree to the <Link to="/legal/terms" target="_blank" className="text-primary hover:underline">Terms of Service</Link>, <Link to="/legal/privacy" target="_blank" className="text-primary hover:underline">Privacy Policy</Link> and <Link to="/legal/aup" target="_blank" className="text-primary hover:underline">Acceptable Use Policy</Link>, and understand DrillSense is decision support, not a certified well-control system.</span>
        </label>
        <Button type="submit" className="h-12 w-full font-medium" disabled={busy}>
          {loading ? <><Loader2 className="mr-2 h-4 w-4 animate-spin" />Creating workspace...</> : "Create account"}
        </Button>
      </form>
    </AuthLayout>
  );
}
