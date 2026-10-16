import { createClient } from "@supabase/supabase-js";
import type { Database } from "./types";

export const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL || "";
export const SUPABASE_PUBLISHABLE_KEY = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY || "";
export const supabaseConfigReady = Boolean(SUPABASE_URL && SUPABASE_PUBLISHABLE_KEY);

// Keep module evaluation safe so the app can show a useful setup message instead of a blank page.
// No request is made until both public frontend variables exist.
export const supabase = createClient<Database>(
  SUPABASE_URL || "https://missing-supabase-config.invalid",
  SUPABASE_PUBLISHABLE_KEY || "missing-supabase-publishable-key",
  { auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true } },
);
