import { createClient } from "npm:@supabase/supabase-js@2";
const allowedOrigins = new Set(["https://fmmdrillsense.vercel.app", "http://localhost:3000"]);
const cors = (origin: string | null) => ({ ...(origin && allowedOrigins.has(origin) ? { "Access-Control-Allow-Origin": origin, "Vary": "Origin" } : {}), "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type", "Access-Control-Allow-Methods": "POST, OPTIONS" });
const json = (body: unknown, status = 200, origin: string | null = null) => new Response(JSON.stringify(body), { status, headers: { ...cors(origin), "Content-Type": "application/json" } });
const URL_ = Deno.env.get("SUPABASE_URL")!, ANON = Deno.env.get("SUPABASE_ANON_KEY")!, SERVICE = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, SECRET = Deno.env.get("PAYSTACK_SECRET_KEY");
const CURRENCY = (Deno.env.get("PAYSTACK_CURRENCY") || "USD").toUpperCase(), RATE = CURRENCY === "USD" ? 1 : Number(Deno.env.get("PAYSTACK_USD_RATE"));
const svc = createClient(URL_, SERVICE, { auth: { persistSession: false, autoRefreshToken: false } });
const toMinor = (usdCents: number) => Math.round(usdCents * RATE);
const validOrigin = (value: unknown) => { try { const parsed = new URL(String(value || "")); return allowedOrigins.has(parsed.origin) ? parsed.origin : null; } catch { return null; } };
Deno.serve(async (req) => {
  const origin = req.headers.get("origin");
  if (origin && !allowedOrigins.has(origin)) return json({ error: "Origin not allowed." }, 403);
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: cors(origin) });
  if (req.method !== "POST") return json({ error: "Method not allowed." }, 405, origin);
  if (!SECRET) return json({ error: "Online payment is not configured yet. Please contact FMM DrillSense." }, 503, origin);
  if (!Number.isFinite(RATE) || RATE <= 0) return json({ error: "Payment currency conversion is not configured." }, 503, origin);
  const authorization = req.headers.get("authorization") || "", token = authorization.startsWith("Bearer ") ? authorization.slice(7).trim() : "";
  if (!token) return json({ error: "Please sign in again." }, 401, origin);
  const userClient = createClient(URL_, ANON, { global: { headers: { Authorization: `Bearer ${token}` } }, auth: { persistSession: false, autoRefreshToken: false } });
  const { data: auth, error: authError } = await userClient.auth.getUser();
  if (authError || !auth?.user) return json({ error: "Please sign in again." }, 401, origin);
  let body: Record<string, unknown>;
  try { const parsed = await req.json(); if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) throw new Error(); body = parsed as Record<string, unknown>; }
  catch { return json({ error: "Invalid request." }, 400, origin); }
  const { data: org, error: orgError } = await userClient.rpc("current_org_id");
  if (orgError || !org) return json({ error: "No company found for this account." }, 400, origin);
  const { data: isAdmin, error: roleError } = await userClient.rpc("is_org_admin", { _org: org });
  if (roleError || !isAdmin) return json({ error: "Only a company owner or admin can pay for the plan." }, 403, origin);
  if (body.action === "init") {
    const plan = String(body.plan || ""), months = body.billing === "annual" ? 12 : body.billing === "monthly" ? 1 : 0;
    if (![1, 12].includes(months)) return json({ error: "Choose monthly or annual billing." }, 400, origin);
    const { data: bp, error: planError } = await svc.from("billing_plans").select("code,name,monthly_price_cents,annual_price_cents,is_active").eq("code", plan).maybeSingle();
    if (planError || !bp || !bp.is_active) return json({ error: "That plan is not available for online payment." }, 400, origin);
    const expectedUsd = months === 12 ? bp.annual_price_cents : bp.monthly_price_cents;
    if (!Number.isInteger(expectedUsd) || expectedUsd <= 0) return json({ error: "That plan is not available for online payment." }, 400, origin);
    const returnOrigin = validOrigin(body.return_url);
    if (!returnOrigin) return json({ error: "Payment return URL is not an approved app address." }, 400, origin);
    const reference = `fmm_${String(org).replaceAll("-", "").slice(0, 12)}_${crypto.randomUUID().replaceAll("-", "")}`;
    const response = await fetch("https://api.paystack.co/transaction/initialize", { method: "POST", headers: { Authorization: `Bearer ${SECRET}`, "Content-Type": "application/json" }, body: JSON.stringify({ email: auth.user.email, amount: toMinor(expectedUsd), currency: CURRENCY, reference, callback_url: `${returnOrigin}/billing`, metadata: { org_id: org, plan: bp.code, months, usd_cents: expectedUsd, user_id: auth.user.id } }) });
    const result = await response.json().catch(() => null);
    if (!response.ok || !result?.status || !result?.data?.authorization_url) { console.error("Paystack initialize rejected", response.status); return json({ error: "Could not start the payment." }, 502, origin); }
    return json({ url: result.data.authorization_url, reference }, 200, origin);
  }
  if (body.action === "verify") {
    const reference = String(body.reference || "");
    if (!reference.startsWith("fmm_") || reference.length > 100 || reference.includes(" ")) return json({ error: "Invalid payment reference." }, 400, origin);
    const response = await fetch(`https://api.paystack.co/transaction/verify/${encodeURIComponent(reference)}`, { headers: { Authorization: `Bearer ${SECRET}` } });
    const result = await response.json().catch(() => null), transaction = result?.data;
    if (!response.ok || transaction?.status !== "success") return json({ ok: false, status: transaction?.status || "unknown" }, 200, origin);
    const metadata = transaction.metadata || {}, months = Number(metadata.months), plan = String(metadata.plan || "");
    if (String(metadata.org_id) !== String(org) || String(metadata.user_id) !== auth.user.id || ![1, 12].includes(months)) return json({ error: "This payment does not belong to the signed-in company account." }, 403, origin);
    const { data: billingPlan, error: lookupError } = await svc.from("billing_plans").select("monthly_price_cents,annual_price_cents,is_active").eq("code", plan).maybeSingle();
    const expectedUsd = months === 12 ? billingPlan?.annual_price_cents : billingPlan?.monthly_price_cents;
    if (lookupError || !billingPlan?.is_active || !Number.isInteger(expectedUsd) || expectedUsd <= 0 || Number(metadata.usd_cents) !== expectedUsd || Number(transaction.amount) !== toMinor(expectedUsd) || String(transaction.currency).toUpperCase() !== CURRENCY) return json({ error: "Payment amount or metadata did not match the current plan price." }, 400, origin);
    const { data: applied, error } = await svc.rpc("apply_payment", { _org: org, _plan: plan, _months: months, _amount_cents: expectedUsd, _provider: "paystack", _reference: reference });
    if (error) { console.error("Payment activation failed", error.message); return json({ error: "Payment was verified but plan activation failed. Contact support with the payment reference." }, 500, origin); }
    return json({ ok: true, applied }, 200, origin);
  }
  return json({ error: "Unknown action." }, 400, origin);
});