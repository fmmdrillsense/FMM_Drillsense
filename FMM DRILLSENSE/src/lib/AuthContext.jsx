import React, { createContext, useState, useContext, useEffect, useCallback } from "react";
import { supabase } from "@/integrations/supabase/client";

const AuthContext = createContext();

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [isLoadingAuth, setIsLoadingAuth] = useState(true);
  const [isLoadingPublicSettings, setIsLoadingPublicSettings] = useState(true);
  const [authError, setAuthError] = useState(null);
  const [authChecked, setAuthChecked] = useState(false);
  const [appPublicSettings, setAppPublicSettings] = useState(null);

  const checkUserAuth = useCallback(async () => {
    setIsLoadingAuth(true);
    const { data, error } = await supabase.auth.getUser();
    if (error || !data?.user) {
      setUser(null); setIsAuthenticated(false); setAuthError(null);
    } else {
      const { data: profile } = await supabase.from("profiles").select("role,full_name").eq("id", data.user.id).maybeSingle();
      setUser({ id: data.user.id, email: data.user.email, full_name: profile?.full_name || data.user.user_metadata?.full_name || data.user.email, role: profile?.role || "user" });
      setIsAuthenticated(true); setAuthError(null);
    }
    setIsLoadingAuth(false); setAuthChecked(true);
  }, []);

  const loadPublicSettings = useCallback(async () => {
    const { data } = await supabase.rpc("get_platform_public");
    const cfg = (Array.isArray(data) ? data[0] : data) || { company_name: "FMM DrillSense", welcome_message: "" };
    setAppPublicSettings({ id: cfg.id, public_settings: cfg });
    setIsLoadingPublicSettings(false);
  }, []);

  useEffect(() => {
    loadPublicSettings().catch(() => setIsLoadingPublicSettings(false));
    checkUserAuth();
    const { data: listener } = supabase.auth.onAuthStateChange(() => checkUserAuth());
    return () => listener.subscription.unsubscribe();
  }, [loadPublicSettings, checkUserAuth]);

  const logout = async (shouldRedirect = true) => { await supabase.auth.signOut(); setUser(null); setIsAuthenticated(false); if (shouldRedirect) window.location.href = "/login"; };
  const navigateToLogin = () => { window.location.href = `/login?from=${encodeURIComponent(window.location.href)}`; };

  return <AuthContext.Provider value={{ user, isAuthenticated, isLoadingAuth, isLoadingPublicSettings, authError, appPublicSettings, authChecked, logout, navigateToLogin, checkUserAuth, checkAppState: () => { loadPublicSettings(); checkUserAuth(); } }}>{children}</AuthContext.Provider>;
};
export const useAuth = () => { const ctx = useContext(AuthContext); if (!ctx) throw new Error("useAuth must be used within an AuthProvider"); return ctx; };
