import { createClient } from "npm:@supabase/supabase-js@2";
const SECRET = Deno.env.get("PAYSTACK_SECRET_KEY");
const CURRENCY = (Deno.env.get("PAYSTACK_CURRENCY") || "USD").toUpperCase();
const RATE = CURRENCY === "USD" ? 1 : Number(Deno.env.get("PAYSTACK_USD_RATE"));
const svc = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false, autoRefreshToken: false } });
const toMinor = (usdCents: number) => Math.round(usdCents * RATE);
function hexBytes(value: string) { if (!/^[0-9a-f]{128}$/i.test(value)) return null; return new Uint8Array(value.match(/.{2}/g)!.map((x) => parseInt(x, 16))); }
async function validSignature(secret: string, raw: string, header: string | null) {
  const signature = header ? hexBytes(header) : null;
  if (!signature) return false;
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(secret), { name: "HMAC", hash: "SHA-512" }, false, ["verify"]);
  return crypto.subtle.verify("HMAC", key, signature, new TextEncoder().encode(raw));
}
const reply = (text: string, status = 200) => new Response(text, { status, headers: { "Content-Type": "text/plain; charset=utf-8" } });
Deno.serve(async (req) => {
  if (req.method !== "POST") return reply("method not allowed", 405);
  if (!SECRET || !Number.isFinite(RATE) || RATE <= 0) return reply("payment configuration unavailable", 503);
  try {
    const raw = await req.text();
    if (raw.length > 1_000_000) return reply("payload too large", 413);
    if (!await validSignature(SECRET, raw, req.headers.get("x-paystack-signature"))) return reply("bad signature", 401);
    let evt: Record<string, unknown>;
    try { evt = JSON.parse(raw); } catch { return reply("invalid payload", 400); }
    if (evt.event !== "charge.success") return reply("ok");
    const d = (evt.data && typeof evt.data === "object" ? evt.data : {}) as Record<string, unknown>;
    const m = (d.metadata && typeof d.metadata === "object" ? d.metadata : {}) as Record<string, unknown>;
    const reference = String(d.reference || ""), org = String(m.org_id || ""), plan = String(m.plan || ""), months = Number(m.months);
    if (!/^fmm_[a-z0-9_]+$/i.test(reference) || !/^[0-9a-f-]{36}$/i.test(org) || ![1, 12].includes(months)) return reply("invalid payment metadata", 400);
    const { data: bp, error: planError } = await svc.from("billing_plans").select("monthly_price_cents,annual_price_cents,is_active").eq("code", plan).maybeSingle();
    if (planError || !bp?.is_active) return reply("unknown plan", 400);
    const expectedUsd = months === 12 ? bp.annual_price_cents : bp.monthly_price_cents;
    if (!Number.isInteger(expectedUsd) || expectedUsd <= 0 || Number(m.usd_cents) !== expectedUsd || Number(d.amount) !== toMinor(expectedUsd) || String(d.currency).toUpperCase() !== CURRENCY) return reply("amount mismatch", 400);
    const { error } = await svc.rpc("apply_payment", { _org: org, _plan: plan, _months: months, _amount_cents: expectedUsd, _provider: "paystack", _reference: reference });
    if (error) { console.error("Payment webhook activation failed", error.message); return reply("activation failed", 500); }
    return reply("ok");
  } catch (error) { console.error("Paystack webhook error", error instanceof Error ? error.message : String(error)); return reply("webhook error", 500); }
});
