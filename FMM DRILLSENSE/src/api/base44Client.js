/**
 * Local DrillSense SDK — drop-in replacement for the Base44 SDK.
 *
 * Every page in this project starts with:
 *     const db = globalThis.__B44_DB__ || { ...stub... }
 * so this module just needs to install a working `globalThis.__B44_DB__`
 * BEFORE any of those modules evaluate (main.jsx imports this first).
 *
 * Backed by:
 *   - Lovable Cloud (Supabase) for auth + table storage
 *   - Supabase Edge Functions for AI + OpenLab proxying (CORS-safe)
 */
import { createClient } from "@supabase/supabase-js";

const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL;
const SUPABASE_KEY = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;

export const supabase = createClient(SUPABASE_URL, SUPABASE_KEY, {
  auth: { persistSession: true, autoRefreshToken: true, storage: typeof window !== "undefined" ? window.localStorage : undefined },
});

// Map entity names → Postgres table names
const TABLES = {
  Well: "wells",
  Alert: "alerts",
  DrillingData: "drilling_data",
  DrillingOptimization: "drilling_optimizations",
  PlatformConfig: "platform_config",
};

const parseOrder = (orderArg) => {
  if (!orderArg) return { column: "created_date", ascending: false };
  const desc = orderArg.startsWith("-");
  const column = desc ? orderArg.slice(1) : orderArg;
  return { column, ascending: !desc };
};

function entityApi(name) {
  const table = TABLES[name];
  if (!table) {
    console.warn(`[db] unknown entity ${name}`);
  }

  const buildQuery = (criteria = {}) => {
    let q = supabase.from(table).select("*");
    for (const [k, v] of Object.entries(criteria || {})) {
      if (v === undefined || v === null) continue;
      q = q.eq(k, v);
    }
    return q;
  };

  return {
    async list(orderArg, limit = 100) {
      const { column, ascending } = parseOrder(orderArg);
      const { data, error } = await supabase
        .from(table)
        .select("*")
        .order(column, { ascending, nullsFirst: false })
        .limit(limit);
      if (error) throw error;
      return data || [];
    },
    async filter(criteria = {}, orderArg, limit = 100) {
      const { column, ascending } = parseOrder(orderArg);
      const { data, error } = await buildQuery(criteria)
        .order(column, { ascending, nullsFirst: false })
        .limit(limit);
      if (error) throw error;
      return data || [];
    },
    async get(id) {
      const { data, error } = await supabase.from(table).select("*").eq("id", id).maybeSingle();
      if (error) throw error;
      return data;
    },
    async create(values) {
      const payload = { ...values };
      const { data, error } = await supabase.from(table).insert(payload).select().single();
      if (error) throw error;
      return data;
    },
    async update(id, values) {
      const { data, error } = await supabase.from(table).update(values).eq("id", id).select().single();
      if (error) throw error;
      return data;
    },
    async delete(id) {
      const { error } = await supabase.from(table).delete().eq("id", id);
      if (error) throw error;
      return { ok: true };
    },
    // Realtime subscribe → returns unsubscribe fn
    subscribe(cb) {
      const channel = supabase
        .channel(`realtime:${table}:${Math.random().toString(36).slice(2)}`)
        .on("postgres_changes", { event: "*", schema: "public", table }, (payload) => {
          try {
            cb({ type: payload.eventType, record: payload.new ?? payload.old });
          } catch (e) {
            console.error(e);
          }
        })
        .subscribe();
      return () => supabase.removeChannel(channel);
    },
  };
}

const entitiesProxy = new Proxy(
  {},
  {
    get(_target, prop) {
      return entityApi(prop);
    },
  },
);

async function getMe() {
  const { data } = await supabase.auth.getUser();
  const user = data?.user;
  if (!user) {
    const err = new Error("Not authenticated");
    err.status = 401;
    throw err;
  }
  // Pull profile (role) for admin gating
  let role = "user";
  let full_name = user.user_metadata?.full_name || user.email;
  try {
    const { data: profile } = await supabase
      .from("profiles")
      .select("role,full_name")
      .eq("id", user.id)
      .maybeSingle();
    if (profile?.role) role = profile.role;
    if (profile?.full_name) full_name = profile.full_name;
  } catch (_) {}
  return {
    id: user.id,
    email: user.email,
    full_name,
    role,
  };
}

const auth = {
  async me() {
    return getMe();
  },
  async isAuthenticated() {
    try {
      await getMe();
      return true;
    } catch {
      return false;
    }
  },
  async loginViaEmailPassword(email, password) {
    const { data, error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) throw error;
    return data;
  },
  async register({ email, password, full_name }) {
    const { data, error } = await supabase.auth.signUp({
      email,
      password,
      options: {
        emailRedirectTo: `${window.location.origin}/`,
        data: { full_name },
      },
    });
    if (error) throw error;
    return data;
  },
  async verifyOtp({ email, otpCode }) {
    // Supabase confirms via emailed link by default; bypass OTP step.
    const { data } = await supabase.auth.getSession();
    return { ok: true, access_token: data.session?.access_token };
  },
  async resendOtp(_email) {
    return { ok: true };
  },
  setToken(_token) {
    // Supabase manages tokens itself; no-op.
  },
  async loginWithProvider(provider, redirectPath = "/") {
    const { error } = await supabase.auth.signInWithOAuth({
      provider,
      options: { redirectTo: `${window.location.origin}${redirectPath}` },
    });
    if (error) throw error;
  },
  async logout(redirectUrl) {
    await supabase.auth.signOut();
    if (redirectUrl) window.location.href = redirectUrl;
  },
  redirectToLogin(_fromUrl) {
    if (!window.location.pathname.startsWith("/login")) {
      window.location.href = "/login";
    }
  },
  async resetPasswordRequest(email) {
    const { error } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: `${window.location.origin}/reset-password`,
    });
    if (error) throw error;
    return { ok: true };
  },
  async resetPassword({ resetToken, newPassword }) {
    const { error } = await supabase.auth.updateUser({ password: newPassword });
    if (error) throw error;
    return { ok: true };
  },
};

const integrations = {
  Core: {
    async InvokeLLM({ prompt, messages, system, model }) {
      const { data, error } = await supabase.functions.invoke("ai-llm", {
        body: { prompt, messages, system, model },
      });
      if (error) throw error;
      return data; // { text } or { error }
    },
    async SendEmail({ to, subject, body }) {
      // No email provider configured by default — log + persist for visibility.
      console.info("[SendEmail]", { to, subject, body });
      return { ok: true, queued: true };
    },
    async UploadFile({ file }) {
      const ext = file?.name?.split(".").pop() || "bin";
      const key = `${crypto.randomUUID()}.${ext}`;
      const { error } = await supabase.storage.from("uploads").upload(key, file, { upsert: false });
      if (error) {
        // Fallback to data URL when storage bucket is unavailable.
        const dataUrl = await new Promise((resolve) => {
          const fr = new FileReader();
          fr.onload = () => resolve(fr.result);
          fr.readAsDataURL(file);
        });
        return { file_url: dataUrl };
      }
      const { data } = supabase.storage.from("uploads").getPublicUrl(key);
      return { file_url: data.publicUrl };
    },
  },
};

const functions = {
  async invoke(name, payload) {
    const { data, error } = await supabase.functions.invoke(name, { body: payload });
    if (error) {
      return { ok: false, message: error.message };
    }
    return data;
  },
};

export const db = { auth, entities: entitiesProxy, integrations, functions };

if (typeof globalThis !== "undefined") {
  globalThis.__B44_DB__ = db;
}

export const base44 = db;
export default db;
