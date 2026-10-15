import { supabase } from '@/integrations/supabase/client';

const TABLES = {
  Well: 'wells',
  Alert: 'alerts',
  DrillingData: 'drilling_data',
  DrillingOptimization: 'drilling_optimizations',
  PlatformConfig: 'platform_config',
};

const parseOrder = (orderArg) => {
  if (!orderArg) return { column: 'created_date', ascending: false };
  const desc = orderArg.startsWith('-');
  return { column: desc ? orderArg.slice(1) : orderArg, ascending: !desc };
};

function entityApi(name) {
  const table = TABLES[name];
  return {
    async list(orderArg, limit = 100) {
      const { column, ascending } = parseOrder(orderArg);
      const { data, error } = await supabase.from(table).select('*').order(column, { ascending, nullsFirst: false }).limit(limit);
      if (error) throw error;
      return data || [];
    },
    async filter(criteria = {}, orderArg, limit = 100) {
      const { column, ascending } = parseOrder(orderArg);
      let query = supabase.from(table).select('*');
      for (const [key, value] of Object.entries(criteria)) if (value !== undefined && value !== null) query = query.eq(key, value);
      const { data, error } = await query.order(column, { ascending, nullsFirst: false }).limit(limit);
      if (error) throw error;
      return data || [];
    },
    async get(id) {
      const { data, error } = await supabase.from(table).select('*').eq('id', id).maybeSingle();
      if (error) throw error;
      return data;
    },
    async create(values) {
      const { data, error } = await supabase.from(table).insert(values).select().single();
      if (error) throw error;
      return data;
    },
    async update(id, values) {
      const { data, error } = await supabase.from(table).update(values).eq('id', id).select().single();
      if (error) throw error;
      return data;
    },
    async delete(id) {
      const { error } = await supabase.from(table).delete().eq('id', id);
      if (error) throw error;
      return { ok: true };
    },
    subscribe(callback) {
      const channel = supabase.channel(`realtime:${table}:${crypto.randomUUID()}`).on('postgres_changes', { event: '*', schema: 'public', table }, (payload) => callback({ type: payload.eventType, record: payload.new ?? payload.old })).subscribe();
      return () => supabase.removeChannel(channel);
    },
  };
}

const entities = new Proxy({}, { get: (_, name) => entityApi(name) });

const auth = {
  async me() {
    const { data, error } = await supabase.auth.getUser();
    if (error || !data.user) throw Object.assign(new Error('Not authenticated'), { status: 401 });
    const { data: profile } = await supabase.from('profiles').select('role,full_name').eq('id', data.user.id).maybeSingle();
    return { id: data.user.id, email: data.user.email, full_name: profile?.full_name || data.user.user_metadata?.full_name || data.user.email, role: profile?.role || 'user' };
  },
  async isAuthenticated() { try { await this.me(); return true; } catch { return false; } },
  async loginViaEmailPassword(email, password) { const { data, error } = await supabase.auth.signInWithPassword({ email, password }); if (error) throw error; return data; },
  async register({ email, password, full_name, access_code }) { const { data, error } = await supabase.auth.signUp({ email, password, options: { emailRedirectTo: `${window.location.origin}/`, data: { full_name, access_code } } }); if (error) throw error; return data; },
  async logout(redirectUrl) { await supabase.auth.signOut(); if (redirectUrl) window.location.href = redirectUrl; },
  redirectToLogin() { if (!window.location.pathname.startsWith('/login')) window.location.href = '/login'; },
  async resetPasswordRequest(email) { const { error } = await supabase.auth.resetPasswordForEmail(email, { redirectTo: `${window.location.origin}/reset-password` }); if (error) throw error; return { ok: true }; },
  async resetPassword({ newPassword }) { const { error } = await supabase.auth.updateUser({ password: newPassword }); if (error) throw error; return { ok: true }; },
};

const functions = { async invoke(name, body) { const { data, error } = await supabase.functions.invoke(name, { body }); if (error) throw error; return data; } };
const integrations = { Core: {
  async InvokeLLM(payload) { return functions.invoke('ai-llm', payload); },
  async SendEmail() { return { ok: false, queued: false, message: 'Email provider not configured' }; },
  async UploadFile({ file, organizationId }) { const key = `${organizationId || 'unscoped'}/${crypto.randomUUID()}-${file.name}`; const { error } = await supabase.storage.from('uploads').upload(key, file); if (error) throw error; return { file_url: supabase.storage.from('uploads').getPublicUrl(key).data.publicUrl }; },
} };

export const db = { auth, entities, functions, integrations, supabase };
if (typeof globalThis !== 'undefined') globalThis.__DRILLSENSE_DB__ = db;
// Temporary compatibility for untouched feature modules while they are migrated.
if (typeof globalThis !== 'undefined') globalThis.__B44_DB__ = db;
export default db;
