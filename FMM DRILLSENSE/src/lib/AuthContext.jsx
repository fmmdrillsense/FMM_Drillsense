import React, { createContext, useState, useContext, useEffect, useCallback } from "react";

const db = globalThis.__B44_DB__;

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
    try {
      setIsLoadingAuth(true);
      const me = await db.auth.me();
      setUser(me);
      setIsAuthenticated(true);
      setAuthError(null);
    } catch (err) {
      setUser(null);
      setIsAuthenticated(false);
      // Only treat as error when on a protected route
    } finally {
      setIsLoadingAuth(false);
      setAuthChecked(true);
    }
  }, []);

  const loadPublicSettings = useCallback(async () => {
    try {
      const { supabase } = await import("@/integrations/supabase/client");
      const { data } = await supabase.rpc("get_platform_public");
      const cfg = (Array.isArray(data) ? data[0] : data) || { company_name: "DrillSense", welcome_message: "" };
      setAppPublicSettings({ id: cfg.id, public_settings: cfg });
    } catch (err) {
      setAppPublicSettings({ id: null, public_settings: { company_name: "DrillSense" } });
    } finally {
      setIsLoadingPublicSettings(false);
    }
  }, []);

  useEffect(() => {
    loadPublicSettings();
    checkUserAuth();
  }, [loadPublicSettings, checkUserAuth]);

  const logout = async (shouldRedirect = true) => {
    await db.auth.logout(shouldRedirect ? "/login" : undefined);
    setUser(null);
    setIsAuthenticated(false);
  };

  const navigateToLogin = () => {
    db.auth.redirectToLogin(window.location.href);
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        isAuthenticated,
        isLoadingAuth,
        isLoadingPublicSettings,
        authError,
        appPublicSettings,
        authChecked,
        logout,
        navigateToLogin,
        checkUserAuth,
        checkAppState: () => {
          loadPublicSettings();
          checkUserAuth();
        },
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used within an AuthProvider");
  return ctx;
};
