// FMM DrillSense Paystack checkout.
//   action "init":   a signed-in owner/admin of a company starts a payment for a paid plan. Returns Paystack's hosted checkout URL.
//   action "verify": after Paystack redirects back, confirms the charge with Paystack and activates the plan (idempotent).
// The price is ALWAYS read from billing_plans on the server; the browser never decides the amount.
// Secrets: PAYSTACK_SECRET_KEY (required). Optional: PAYSTACK_CURRENCY (default GHS), PAYSTACK_USD_RATE (minor units per USD cent, default 1 for USD).
import { createClient } from "npm:@supabase/supabase-js@2";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (b: unknown, s = 200) => new Response(JSON.stringify(b), { status: s, headers: { ...cors, "Content-Type": "application/json" } });

const URL_ = Deno.env.get("SUPABASE_URL")!;
const ANON = Deno.env.get("SUPABASE_ANON_KEY")!;
const SERVICE = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const SECRET = Deno.env.get("PAYSTACK_SECRET_KEY");
const CURRENCY = (Deno.env.get("PAYSTACK_CURRENCY") || "USD").toUpperCase();
const RATE = Number(Deno.env.get("PAYSTACK_USD_RATE") || "1");
const svc = createClient(URL_, SERVICE, { auth: { persistSession: false } });

const toMinor = (usdCents: number) => Math.round(usdCents * (CURRENCY === "USD" ? 1 : RATE));

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);
  if (!SECRET) return json({ error: "Online payment is not configured yet. Please contact FMM DrillSense." }, 503);

  const token = (req.headers.get("authorization") || "").replace(/^Bearer /i, "");
  const userClient = createClient(URL_, ANON, { global: { headers: { Authorization: `Bearer ${token}` } }, auth: { persistSession: false } });
  const { data: u } = await userClient.auth.getUser();
  if (!u?.user) return json({ error: "Please sign in again." }, 401);

  let body: Record<string, unknown> = {};
  try { body = await req.json(); } catch { return json({ error: "Invalid request" }, 400); }

  if (body.action === "init") {
    const plan = String(body.plan || "");
    const months = body.billing === "annual" ? 12 : 1;
    const { data: org } = await userClient.rpc("current_org_id");
    if (!org) return json({ error: "No company found for this account." }, 400);
    const { data: isAdmin } = await userClient.rpc("is_org_admin", { _org: org });
    if (!isAdmin) return json({ error: "Only a company owner or admin can pay for the plan." }, 403);
    const { data: bp } = await svc.from("billing_plans").select("code,name,monthly_price_cents,annual_price_cents").eq("code", plan).maybeSingle();
    if (!bp || !bp.monthly_price_cents) return json({ error: "That plan is not available for online payment." }, 400);
    const usd = months === 12 ? bp.annual_price_cents : bp.monthly_price_cents;
    const origin = String(body.return_url || "").split("?")[0];
    const reference = `fmm_${org.replace(/-/g, "").slice(0, 12)}_${Date.now().toString(36)}`;
    const res = await fetch("https://api.paystack.co/transaction/initialize", {
      method: "POST",
      headers: { Authorization: `Bearer ${SECRET}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        email: u.user.email, amount: toMinor(usd), currency: CURRENCY, reference,
        callback_url: origin || undefined,
        metadata: { org_id: org, plan: bp.code, months, usd_cents: usd, user_id: u.user.id },
      }),
    });
    const out = await res.json();
    if (!res.ok || !out.status) return json({ error: out.message || "Could not start the payment." }, 502);
    return json({ url: out.data.authorization_url, reference });
  }

  if (body.action === "verify") {
    const reference = String(body.reference || "");
    if (!/^fmm_[a-z0-9_]+$/i.test(reference)) return json({ error: "Invalid reference" }, 400);
    const res = await fetch(`https://api.paystack.co/transaction/verify/${encodeURIComponent(reference)}`, { headers: { Authorization: `Bearer ${SECRET}` } });
    const out = await res.json();
    const d = out?.data;
    if (!res.ok || d?.status !== "success") return json({ ok: false, status: d?.status || "unknown" });
    const m = d.metadata || {};
    const { data: bp } = await svc.from("billing_plans").select("monthly_price_cents,annual_price_cents").eq("code", m.plan).maybeSingle();
    const expectedUsd = m.months === 12 ? bp?.annual_price_cents : bp?.monthly_price_cents;
    if (!expectedUsd || d.amount < toMinor(expectedUsd) || String(d.currency).toUpperCase() !== CURRENCY) return json({ error: "Amount mismatch" }, 400);
    const { data: applied, error } = await svc.rpc("apply_payment", { _org: m.org_id, _plan: m.plan, _months: m.months, _amount_cents: m.usd_cents, _provider: "paystack", _reference: reference });
    if (error) return json({ error: error.message }, 500);
    return json({ ok: true, applied });
  }
  return json({ error: "Unknown action" }, 400);
});
