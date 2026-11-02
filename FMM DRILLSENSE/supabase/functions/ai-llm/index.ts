import { createClient } from "npm:@supabase/supabase-js@2";
import { requireUser } from "../_shared/require-user.ts";

const ALLOWED_ORIGINS = new Set(["https://fmmdrillsense.vercel.app", "http://localhost:3000"]);
const MODEL = "google/gemini-3-flash-preview";
const MAX_TOTAL_CHARS = 30_000;
const MAX_MESSAGES = 40;
const noPersist = { auth: { persistSession: false, autoRefreshToken: false } };

function corsHeaders(origin: string | null) {
  const allowedOrigin = origin && ALLOWED_ORIGINS.has(origin) ? origin : "";
  return {
    ...(allowedOrigin ? { "Access-Control-Allow-Origin": allowedOrigin, "Vary": "Origin" } : {}),
    "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
  };
}
const json = (body: unknown, status = 200, origin: string | null = null) =>
  new Response(JSON.stringify(body), { status, headers: { ...corsHeaders(origin), "Content-Type": "application/json" } });

async function hasAiEntitlement(user: { id: string; app_metadata?: Record<string, unknown> }) {
  const url = Deno.env.get("SUPABASE_URL");
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!url || !serviceKey) throw new Error("Server authorization is not configured.");
  const admin = createClient(url, serviceKey, noPersist);
  const { data: platformAdmin, error: adminError } = await admin.from("platform_admins").select("user_id").eq("user_id", user.id).maybeSingle();
  if (adminError) throw adminError;
  if (platformAdmin) return true;

  let organizationId = typeof user.app_metadata?.worker_org === "string" ? user.app_metadata.worker_org : null;
  if (!organizationId) {
    const { data: profile, error: profileError } = await admin.from("profiles").select("default_org_id").eq("id", user.id).maybeSingle();
    if (profileError) throw profileError;
    organizationId = profile?.default_org_id || null;
    if (organizationId) {
      const { data: member, error: memberError } = await admin.from("organization_members").select("user_id").eq("organization_id", organizationId).eq("user_id", user.id).maybeSingle();
      if (memberError) throw memberError;
      if (!member) organizationId = null;
    }
    if (!organizationId) {
      const { data: membership, error: membershipError } = await admin.from("organization_members").select("organization_id").eq("user_id", user.id).order("created_date", { ascending: true }).limit(1).maybeSingle();
      if (membershipError) throw membershipError;
      organizationId = membership?.organization_id || null;
    }
  }
  if (!organizationId) return false;

  const { data: org, error: orgError } = await admin.from("organizations").select("billing_plan_code,billing_status,trial_ends_at").eq("id", organizationId).maybeSingle();
  if (orgError) throw orgError;
  if (!org) return false;
  const trialValid = org.billing_status === "trial" && (!org.trial_ends_at || new Date(org.trial_ends_at).getTime() > Date.now());
  if (!(org.billing_status === "active" || org.billing_status === "past_due" || trialValid)) return false;
  const { data: plan, error: planError } = await admin.from("billing_plans").select("features").eq("code", org.billing_plan_code).maybeSingle();
  if (planError) throw planError;
  return plan?.features?.ai_assistant === true;
}

function normalizeMessages(body: Record<string, unknown>) {
  const input = body.messages;
  const messages: Array<{ role: string; content: string }> = Array.isArray(input) && input.length
    ? input.map((entry) => {
        if (!entry || typeof entry !== "object") throw new Error("Invalid message format.");
        const row = entry as Record<string, unknown>;
        if (!["system", "user", "assistant"].includes(String(row.role))) throw new Error("Invalid message role.");
        if (typeof row.content !== "string") throw new Error("Message content must be text.");
        return { role: String(row.role), content: row.content };
      })
    : [
        ...(typeof body.system === "string" && body.system.trim() ? [{ role: "system", content: body.system }] : []),
        { role: "user", content: typeof body.prompt === "string" ? body.prompt : "" },
      ];
  if (!messages.length || messages.length > MAX_MESSAGES) throw new Error("Too many messages.");
  const totalChars = messages.reduce((sum, message) => sum + message.content.length, 0);
  if (totalChars === 0 || totalChars > MAX_TOTAL_CHARS) throw new Error("Request is empty or exceeds the size limit.");
  return messages;
}

Deno.serve(async (req) => {
  const origin = req.headers.get("origin");
  if (origin && !ALLOWED_ORIGINS.has(origin)) return json({ error: "Origin not allowed." }, 403, null);
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: corsHeaders(origin) });
  if (req.method !== "POST") return json({ error: "Method not allowed." }, 405, origin);
  try {
    const user = await requireUser(req);
    if (!user) return json({ error: "Sign in required." }, 401, origin);
    let entitled: boolean;
    try { entitled = await hasAiEntitlement(user); } catch (error) {
      console.error("AI entitlement lookup failed", error instanceof Error ? error.message : String(error));
      return json({ error: "Could not verify AI access. Try again later." }, 503, origin);
    }
    if (!entitled) return json({ error: "AI assistant is not included in this organization's current plan." }, 403, origin);

    const contentLength = Number(req.headers.get("content-length") || 0);
    if (contentLength > 120_000) return json({ error: "Request exceeds the size limit." }, 413, origin);
    let body: Record<string, unknown>;
    try {
      const parsed = await req.json();
      if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return json({ error: "Invalid request body." }, 400, origin);
      body = parsed as Record<string, unknown>;
    } catch {
      return json({ error: "Invalid JSON request body." }, 400, origin);
    }
    const messages = normalizeMessages(body);
    const apiKey = Deno.env.get("LOVABLE_API_KEY");
    if (!apiKey) return json({ error: "AI service is not configured." }, 503, origin);

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 25_000);
    let resp: Response;
    try {
      resp = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
        method: "POST", headers: { "Content-Type": "application/json", "Lovable-API-Key": apiKey },
        body: JSON.stringify({ model: MODEL, messages }), signal: controller.signal,
      });
    } finally { clearTimeout(timeout); }
    if (!resp.ok) {
      console.error("AI gateway returned status", resp.status);
      return json({ error: resp.status === 429 ? "AI request limit reached. Try again shortly." : "AI service is temporarily unavailable." }, resp.status === 429 ? 429 : 502, origin);
    }
    const result = await resp.json();
    const text = result?.choices?.[0]?.message?.content;
    if (typeof text !== "string") return json({ error: "AI service returned an invalid response." }, 502, origin);
    return json({ text, model: MODEL }, 200, origin);
  } catch (error) {
    console.error("AI function error", error instanceof Error ? error.message : String(error));
    const timeout = error instanceof Error && error.name === "AbortError";
    return json({ error: timeout ? "AI request timed out. Try again." : "AI request failed. Try again." }, 502, origin);
  }
});
