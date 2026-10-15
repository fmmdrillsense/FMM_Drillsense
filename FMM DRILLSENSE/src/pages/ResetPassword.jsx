import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Lock, Loader2, AlertTriangle } from "lucide-react";
import AuthLayout from "@/components/AuthLayout";

export default function ResetPassword() {
  const [ready, setReady] = useState(false); const [newPassword, setNewPassword] = useState(""); const [confirmPassword, setConfirmPassword] = useState(""); const [error, setError] = useState(""); const [loading, setLoading] = useState(false);
  useEffect(() => { supabase.auth.getSession().then(({ data }) => setReady(Boolean(data.session))).catch(() => setReady(false)); }, []);
  const handleSubmit = async (e) => { e.preventDefault(); setError(""); if (newPassword !== confirmPassword) return setError("Passwords do not match"); setLoading(true); try { const { error: updateError } = await supabase.auth.updateUser({ password: newPassword }); if (updateError) throw updateError; await supabase.auth.signOut(); window.location.href = "/login"; } catch (err) { setError(err.message || "Failed to reset password"); } finally { setLoading(false); } };
  if (!ready) return <AuthLayout icon={AlertTriangle} title="Invalid reset link" subtitle="This password reset link is missing or expired" footer={<Link to="/forgot-password" className="text-primary font-medium hover:underline">Request a new link</Link>}><p className="text-sm text-foreground text-center">Open the password-reset link from your email in the same browser.</p></AuthLayout>;
  return <AuthLayout icon={Lock} title="New password" subtitle="Enter your new password below">{error && <div className="mb-4 p-3 rounded-lg bg-destructive/10 text-destructive text-sm">{error}</div>}<form onSubmit={handleSubmit} className="space-y-4"><div className="space-y-2"><Label htmlFor="password">New Password</Label><Input id="password" type="password" autoComplete="new-password" autoFocus value={newPassword} onChange={(e) => setNewPassword(e.target.value)} className="h-12" minLength={8} required /></div><div className="space-y-2"><Label htmlFor="confirm">Confirm Password</Label><Input id="confirm" type="password" autoComplete="new-password" value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)} className="h-12" minLength={8} required /></div><Button type="submit" className="w-full h-12 font-medium" disabled={loading}>{loading ? <><Loader2 className="w-4 h-4 mr-2 animate-spin" />Resetting...</> : "Reset password"}</Button></form></AuthLayout>;
}
