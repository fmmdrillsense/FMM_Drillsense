import React, { createContext, useState, useContext, useEffect, useCallback, useRef } from "react";
import { supabase } from "@/integrations/supabase/client";
import { authEventAction } from "@/lib/authEvents";
import { recordCompanyLogin } from "@/lib/companyAuth";

const AuthContext = createContext();

async function loadProfile(authUser) {
  const { data: profile } = await supabase.from("profiles").select("role,full_name").eq("id", authUser.id).maybeSingle();
  return { id: authUser.id, email: authUser.email, full_name: profile?.full_name || authUser.user_metadata?.full_name || authUser.email, role: profile?.role || "user", job_role: authUser.user_metadata?.job_role || "" };
}

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [isLoadingAuth, setIsLoadingAuth] = useState(true);
  const [isLoadingPublicSettings, setIsLoadingPublicSettings] = useState(true);
  const [authError, setAuthError] = useState(null);
  const [authChecked, setAuthChecked] = useState(false);
  const [appPublicSettings, setAppPublicSettings] = useState(null);
  const userIdRef = useRef(null);
  const authCheckedRef = useRef(false);

  const applySignedOut = useCallback(() => {
    userIdRef.current = null;
    setUser(null); setIsAuthenticated(false); setAuthError(null);
  }, []);

  // Only the very first check shows the full-screen loader. Later checks run silently,
  // so pages stay mounted (no "auto refresh") when Supabase re-validates the session.
  const checkUserAuth = useCallback(async () => {
    const firstCheck = !authCheckedRef.current;
    if (firstCheck) setIsLoadingAuth(true);
    try {
      const { data, error } = await supabase.auth.getUser();
      if (error || !data?.user) {
        applySignedOut();
      } else {
        const next = await loadProfile(data.user);
        userIdRef.current = next.id;
        setUser(next); setIsAuthenticated(true); setAuthError(null);
        // Company-account sign-ins (including Google) go to the permanent access log once per session.
        recordCompanyLogin();
      }
    } catch (err) {
      // A network blip must not sign the user out or leave the loader spinning.
      if (firstCheck) applySignedOut();
      setAuthError(err?.message || "Unable to verify session");
    } finally {
      authCheckedRef.current = true;
      setIsLoadingAuth(false); setAuthChecked(true);
    }
  }, [applySignedOut]);

  const loadPublicSettings = useCallback(async () => {
    const { data } = await supabase.rpc("get_platform_public");
    const cfg = (Array.isArray(data) ? data[0] : data) || { company_name: "FMM DrillSense", welcome_message: "" };
    setAppPublicSettings({ id: cfg.id, public_settings: cfg });
    setIsLoadingPublicSettings(false);
  }, []);

  useEffect(() => {
    loadPublicSettings().catch(() => setIsLoadingPublicSettings(false));
    checkUserAuth();
    const { data: listener } = supabase.auth.onAuthStateChange((event, session) => {
      if (!authCheckedRef.current) return; // the initial check above owns the first load
      const action = authEventAction(event, userIdRef.current, session?.user?.id || null);
      if (action === "signed_out") applySignedOut();
      // Defer Supabase calls out of the auth callback (calling them inline can deadlock supabase-js).
      else if (action === "load_user") setTimeout(() => { checkUserAuth(); }, 0);
    });
    return () => listener.subscription.unsubscribe();
  }, [loadPublicSettings, checkUserAuth, applySignedOut]);

  const logout = async (shouldRedirect = true) => { await supabase.auth.signOut(); applySignedOut(); if (shouldRedirect) window.location.href = "/login"; };
  const navigateToLogin = () => { window.location.href = `/login?from=${encodeURIComponent(window.location.href)}`; };

  return <AuthContext.Provider value={{ user, isAuthenticated, isLoadingAuth, isLoadingPublicSettings, authError, appPublicSettings, authChecked, logout, navigateToLogin, checkUserAuth, checkAppState: () => { loadPublicSettings(); checkUserAuth(); } }}>{children}</AuthContext.Provider>;
};
export const useAuth = () => { const ctx = useContext(AuthContext); if (!ctx) throw new Error("useAuth must be used within an AuthProvider"); return ctx; };
