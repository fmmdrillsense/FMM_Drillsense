import { supabase } from "@/integrations/supabase/client";

/** Calls the company-auth edge function. Throws with the server's friendly message on failure. */
async function callCompanyAuth(body) {
  const { data, error } = await supabase.functions.invoke("company-auth", { body });
  if (error) {
    let message = error.message || "Something went wrong. Please try again.";
    try {
      const payload = await error.context?.json?.();
      if (payload?.error) message = payload.error;
    } catch {
      /* keep the generic message */
    }
    throw new Error(message);
  }
  if (data?.error) throw new Error(data.error);
  return data;
}

/** Company worker sign-in: full name, job role, company name, company email and the company access code OR password. */
export async function workerSignIn({ fullName, jobRole, companyName, companyEmail, secret }) {
  const data = await callCompanyAuth({
    action: "worker_login",
    full_name: fullName,
    job_role: jobRole,
    company_name: companyName,
    company_email: companyEmail,
    secret,
  });
  const { error } = await supabase.auth.setSession(data.session);
  if (error) throw error;
  return data.company;
}

const sessionIdOf = (token) => {
  try {
    const payload = token.split(".")[1].replace(/-/g, "+").replace(/_/g, "/");
    return JSON.parse(atob(payload.padEnd(Math.ceil(payload.length / 4) * 4, "="))).session_id || null;
  } catch {
    return null;
  }
};

/**
 * Writes the company account's sign-in to the permanent access log (and emails the company) once per session.
 * Platform administrators and workers are skipped by the server; duplicates are rejected by the database.
 */
export async function recordCompanyLogin() {
  try {
    const { data } = await supabase.auth.getSession();
    const token = data?.session?.access_token;
    if (!token) return;
    const key = `ds.login.recorded.${sessionIdOf(token) || token.slice(-16)}`;
    if (sessionStorage.getItem(key)) return;
    await callCompanyAuth({ action: "record_login" });
    sessionStorage.setItem(key, "1");
  } catch {
    /* logging must never block the app */
  }
}

/** True when the signed-in account is the FMM DrillSense platform administrator (decided by the database). */
export async function isPlatformAdmin() {
  const { data, error } = await supabase.rpc("is_platform_admin");
  return !error && Boolean(data);
}
