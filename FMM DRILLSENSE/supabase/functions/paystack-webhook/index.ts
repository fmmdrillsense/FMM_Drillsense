// Paystack webhook: the server-to-server confirmation that activates a plan even if the customer closes the browser.
// Configure in Paystack dashboard: Settings > API Keys & Webhooks > Webhook URL = <project>/functions/v1/paystack-webhook
// Deploy with --no-verify-jwt (Paystack does not send a Supabase JWT); authenticity comes from the HMAC signature.
import { createClient } from "npm:@supabase/supabase-js@2";

const SECRET = Deno.env.get("PAYSTACK_SECRET_KEY");
const CURRENCY = (Deno.env.get("PAYSTACK_CURRENCY") || "USD").toUpperCase();
const RATE = Number(Deno.env.get("PAYSTACK_USD_RATE") || "1");
const svc = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });
const toMinor = (usdCents: number) => Math.round(usdCents * (CURRENCY === "USD" ? 1 : RATE));

async function hmacSha512Hex(key: string, msg: string) {
  const k = await crypto.subtle.importKey("raw", new TextEncoder().encode(key), { name: "HMAC", hash: "SHA-512" }, false, ["sign"]);
  const sig = await crypto.subtle.sign("HMAC", k, new TextEncoder().encode(msg));
  return [...new Uint8Array(sig)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

Deno.serve(async (req) => {
  if (req.method !== "POST" || !SECRET) return new Response("ignored", { status: 200 });
  const raw = await req.text();
  const expected = await hmacSha512Hex(SECRET, raw);
  if (expected !== (req.headers.get("x-paystack-signature") || "")) return new Response("bad signature", { status: 401 });
  const evt = JSON.parse(raw);
  if (evt.event !== "charge.success") return new Response("ok", { status: 200 });
  const d = evt.data || {};
  const m = d.metadata || {};
  if (!m.org_id || !m.plan || !String(d.reference || "").startsWith("fmm_")) return new Response("ok", { status: 200 });
  const { data: bp } = await svc.from("billing_plans").select("monthly_price_cents,annual_price_cents").eq("code", m.plan).maybeSingle();
  const expectedUsd = m.months === 12 ? bp?.annual_price_cents : bp?.monthly_price_cents;
  if (!expectedUsd || d.amount < toMinor(expectedUsd) || String(d.currency).toUpperCase() !== CURRENCY) return new Response("amount mismatch", { status: 400 });
  const { error } = await svc.rpc("apply_payment", { _org: m.org_id, _plan: m.plan, _months: m.months, _amount_cents: m.usd_cents, _provider: "paystack", _reference: d.reference });
  return new Response(error ? "error" : "ok", { status: error ? 500 : 200 });
});
