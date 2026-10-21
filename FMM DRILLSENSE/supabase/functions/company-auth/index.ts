// FMM DrillSense company sign-in service.
// - worker_login: a company worker enters full name, job role, company name, company email and EITHER the company
//   access code OR the company account password. Each worker gets their own session, so the same company can be
//   open on many computers at once, and every entry is written to the permanent company_login_log.
// - record_login: called by the web app after a company account (owner) signs in with email/password or Google.
// Every logged entry emails the company address through Resend (RESEND_API_KEY secret).
import { createClient } from "npm:@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...corsHeaders, "Content-Type": "application/json" } });

const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const ANON_KEY = Deno.env.get("SUPABASE_ANON_KEY")!;
const SERVICE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;

const noPersist = { auth: { persistSession: false, autoRefreshToken: false } };
const admin = createClient(SUPABASE_URL, SERVICE_KEY, noPersist);
// A fresh anon client per sign-in keeps concurrent requests from sharing auth state.
const anonClient = () => createClient(SUPABASE_URL, ANON_KEY, noPersist);

const WINDOW_MINUTES = 15;
const MAX_FAILS_PER_KEY = 5;
const MAX_FAILS_PER_COMPANY = 20;

const clean = (v: unknown, max: number) => String(v ?? "").replace(/\s+/g, " ").trim().slice(0, max);
const normalize = (v: string) => v.toLowerCase().replace(/\s+/g, " ").trim();
const escapeHtml = (v: string) => v.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]!));
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function sha256Hex(value: string) {
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value));
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

function jwtClaims(token: string): Record<string, unknown> {
  try {
    const payload = token.split(".")[1].replace(/-/g, "+").replace(/_/g, "/");
    return JSON.parse(atob(payload.padEnd(Math.ceil(payload.length / 4) * 4, "=")));
  } catch {
    return {};
  }
}

function clientInfo(req: Request) {
  const ip = (req.headers.get("cf-connecting-ip") || req.headers.get("x-forwarded-for") || "").split(",")[0].trim() || null;
  const userAgent = (req.headers.get("user-agent") || "").slice(0, 300) || null;
  return { ip, userAgent };
}

type Org = { id: string; name: string; billing_email: string | null; billing_status: string };
type Method = "password" | "google" | "access_code";

async function sendLoginEmail(org: Org, entry: { fullName: string; jobRole: string; method: Method; ip: string | null; at: Date }) {
  const key = Deno.env.get("RESEND_API_KEY");
  if (!key || !org.billing_email) return "skipped";
  const methodLabel = entry.method === "access_code" ? "company access code" : entry.method === "google" ? "Google" : "company password";
  const when = entry.at.toUTCString();
  const html = `<div style="font-family:Arial,sans-serif;max-width:520px;margin:auto;color:#0b2540">
    <h2 style="margin:0 0 12px">New sign-in to ${escapeHtml(org.name)}</h2>
    <p style="margin:0 0 16px">Someone just entered your company's FMM DrillSense workspace.</p>
    <table style="border-collapse:collapse;width:100%;font-size:14px">
      <tr><td style="padding:6px 0;color:#58708a">Name</td><td style="padding:6px 0"><b>${escapeHtml(entry.fullName)}</b></td></tr>
      <tr><td style="padding:6px 0;color:#58708a">Role</td><td style="padding:6px 0">${escapeHtml(entry.jobRole)}</td></tr>
      <tr><td style="padding:6px 0;color:#58708a">Signed in with</td><td style="padding:6px 0">${escapeHtml(methodLabel)}</td></tr>
      <tr><td style="padding:6px 0;color:#58708a">Time (UTC)</td><td style="padding:6px 0">${escapeHtml(when)}</td></tr>
      ${entry.ip ? `<tr><td style="padding:6px 0;color:#58708a">IP address</td><td style="padding:6px 0">${escapeHtml(entry.ip)}</td></tr>` : ""}
    </table>
    <p style="margin:16px 0 0;font-size:13px;color:#58708a">If this was not someone from your company, change your company access code and password in the workspace under Access Log.</p>
  </div>`;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 8000);
  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        from: Deno.env.get("RESEND_FROM") || "FMM DrillSense <onboarding@resend.dev>",
        to: [org.billing_email],
        subject: `New sign-in to ${org.name}: ${entry.fullName} (${entry.jobRole})`,
        html,
      }),
      signal: controller.signal,
    });
    if (!res.ok) console.error("Resend rejected the email", res.status, (await res.text()).slice(0, 300));
    return res.ok ? "sent" : "failed";
  } catch (err) {
    console.error("Resend request failed", String(err));
    return "failed";
  } finally {
    clearTimeout(timer);
  }
}

async function logLogin(org: Org, row: { userId: string; sessionId: string | null; fullName: string; jobRole: string; method: Method; ip: string | null; userAgent: string | null }) {
  const { data, error } = await admin
    .from("company_login_log")
    .insert({
      organization_id: org.id, user_id: row.userId, session_id: row.sessionId, full_name: row.fullName, job_role: row.jobRole,
      company_name: org.name, company_email: org.billing_email, login_method: row.method, ip_address: row.ip, user_agent: row.userAgent,
    })
    .select("id, logged_at")
    .single();
  if (error) {
    if (error.code === "23505") return false; // this session is already logged
    console.error("login log insert failed", error.message);
    return false;
  }
  const status = await sendLoginEmail(org, { fullName: row.fullName, jobRole: row.jobRole, method: row.method, ip: row.ip, at: new Date(data.logged_at) });
  await admin.from("company_login_log").update({ email_status: status }).eq("id", data.id);
  return true;
}

/** True when `password` is the company account password (the owner account registered with the company email). */
async function isCompanyPassword(org: Org, password: string) {
  if (!org.billing_email || password.length < 6) return false;
  const client = anonClient();
  const { data, error } = await client.auth.signInWithPassword({ email: org.billing_email, password });
  if (error || !data?.session || !data.user) return false;
  // The check created a throwaway owner session: revoke it straight away.
  try { await admin.auth.admin.signOut(data.session.access_token, "local"); } catch { /* best effort */ }
  const { data: member } = await admin
    .from("organization_members").select("role")
    .eq("organization_id", org.id).eq("user_id", data.user.id).maybeSingle();
  return member?.role === "owner" || member?.role === "admin";
}

async function workerLogin(req: Request, body: Record<string, unknown>) {
  const companyName = clean(body.company_name, 160);
  const companyEmail = clean(body.company_email, 200).toLowerCase();
  const fullName = clean(body.full_name, 120);
  const jobRole = clean(body.job_role, 120);
  const secret = String(body.secret ?? body.code ?? "").trim().slice(0, 128);
  if (!companyName || !companyEmail || !fullName || !jobRole || !secret) return json({ error: "All fields are required." }, 400);
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(companyEmail)) return json({ error: "Enter the company email address." }, 400);
  if (fullName.length < 3 || !/\s/.test(fullName)) return json({ error: "Enter your full name (first and last name)." }, 400);

  const { ip, userAgent } = clientInfo(req);
  const since = new Date(Date.now() - WINDOW_MINUTES * 60_000).toISOString();
  const key = `${companyEmail}|${ip ?? "unknown"}`;
  const [{ count: keyFails }, { count: companyFails }] = await Promise.all([
    admin.from("login_attempts").select("id", { count: "exact", head: true }).eq("attempt_key", key).eq("ok", false).gt("attempted_at", since),
    admin.from("login_attempts").select("id", { count: "exact", head: true }).like("attempt_key", `${companyEmail}|%`).eq("ok", false).gt("attempted_at", since),
  ]);
  if ((keyFails ?? 0) >= MAX_FAILS_PER_KEY || (companyFails ?? 0) >= MAX_FAILS_PER_COMPANY) {
    return json({ error: `Too many failed attempts. Try again in ${WINDOW_MINUTES} minutes.` }, 429);
  }

  const fail = async () => {
    await admin.from("login_attempts").insert({ attempt_key: key, ip, ok: false });
    await sleep(400);
    return json({ error: "Company details, password or access code are not correct." }, 401);
  };

  const { data: found } = await admin.rpc("find_company_for_login", { _name: companyName, _email: companyEmail });
  const org: Org | undefined = Array.isArray(found) ? found[0] : found;
  if (!org) return fail();

  let method: Method | null = null;
  const { data: okCode } = await admin.rpc("verify_company_access", { _org: org.id, _code: secret });
  if (okCode === true) method = "access_code";
  else if (await isCompanyPassword(org, secret)) method = "password";
  if (!method) return fail();

  if (["paused", "cancelled"].includes(org.billing_status)) {
    return json({ error: "This company's access is suspended. Please contact FMM DrillSense." }, 403);
  }

  // One stable identity per company + person + role, with its own sessions on every computer.
  const identity = (await sha256Hex(`${org.id}|${normalize(fullName)}|${normalize(jobRole)}`)).slice(0, 32);
  const email = `staff-${identity}@staff.drillsense.invalid`;
  const created = await admin.auth.admin.createUser({
    email,
    email_confirm: true,
    user_metadata: { full_name: fullName, job_role: jobRole },
    app_metadata: { worker_org: org.id },
  });
  if (created.error && !/already|exists|registered/i.test(created.error.message)) {
    console.error("createUser failed", created.error.message);
    return json({ error: "Could not start your session. Please try again." }, 500);
  }

  const link = await admin.auth.admin.generateLink({ type: "magiclink", email });
  const tokenHash = link.data?.properties?.hashed_token;
  if (link.error || !tokenHash) {
    console.error("generateLink failed", link.error?.message);
    return json({ error: "Could not start your session. Please try again." }, 500);
  }
  const verified = await anonClient().auth.verifyOtp({ token_hash: tokenHash, type: "magiclink" });
  const session = verified.data?.session;
  const user = verified.data?.user;
  if (verified.error || !session || !user) {
    console.error("verifyOtp failed", verified.error?.message);
    return json({ error: "Could not start your session. Please try again." }, 500);
  }

  await admin.from("login_attempts").insert({ attempt_key: key, ip, ok: true });
  await logLogin(org, {
    userId: user.id, sessionId: (jwtClaims(session.access_token).session_id as string) || null,
    fullName, jobRole, method, ip, userAgent,
  });

  return json({
    company: { name: org.name },
    session: { access_token: session.access_token, refresh_token: session.refresh_token },
  });
}

async function recordLogin(req: Request) {
  const token = (req.headers.get("authorization") || "").replace(/^Bearer\s+/i, "");
  if (!token) return json({ error: "Not signed in." }, 401);
  const { data: auth, error } = await admin.auth.getUser(token);
  if (error || !auth.user) return json({ error: "Not signed in." }, 401);
  const user = auth.user;

  if (user.app_metadata?.worker_org) return json({ logged: false, reason: "staff" });
  const { data: owner } = await admin.from("platform_admins").select("user_id").eq("user_id", user.id).maybeSingle();
  if (owner) return json({ logged: false, reason: "platform_admin" });

  const { data: profile } = await admin.from("profiles").select("full_name, default_org_id").eq("id", user.id).maybeSingle();
  const { data: memberships } = await admin.from("organization_members").select("organization_id, role").eq("user_id", user.id).order("created_date");
  const orgId = profile?.default_org_id || memberships?.[0]?.organization_id;
  if (!orgId) return json({ logged: false, reason: "no_company" });
  const memberRole = memberships?.find((m) => m.organization_id === orgId)?.role || "member";
  const { data: org } = await admin.from("organizations").select("id, name, billing_email, billing_status").eq("id", orgId).maybeSingle();
  if (!org) return json({ logged: false, reason: "no_company" });

  const roleLabel: Record<string, string> = { owner: "Company account owner", admin: "Administrator", engineer: "Engineer", viewer: "Viewer" };
  const provider = String(user.app_metadata?.provider || "email");
  const { ip, userAgent } = clientInfo(req);
  const logged = await logLogin(org as Org, {
    userId: user.id, sessionId: (jwtClaims(token).session_id as string) || null,
    fullName: profile?.full_name || user.email || "Unknown", jobRole: roleLabel[memberRole] || memberRole,
    method: provider === "google" ? "google" : "password", ip, userAgent,
  });
  return json({ logged });
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);
  let body: Record<string, unknown> = {};
  try {
    body = await req.json();
  } catch {
    return json({ error: "Invalid request." }, 400);
  }
  try {
    if (body.action === "worker_login") return await workerLogin(req, body);
    if (body.action === "record_login") return await recordLogin(req);
    return json({ error: "Unknown action." }, 400);
  } catch (err) {
    console.error("company-auth error", String(err));
    return json({ error: "Something went wrong. Please try again." }, 500);
  }
});
