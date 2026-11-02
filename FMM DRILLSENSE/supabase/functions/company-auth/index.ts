import { createClient } from "npm:@supabase/supabase-js@2";
const allowedOrigins = new Set(["https://fmmdrillsense.vercel.app", "http://localhost:3000"]);
const vercelPreviewOrigin = /^https:\/\/fmmdrillsense-[a-z0-9-]+-fmmdrillsense\.vercel\.app$/;
const isAllowedOrigin = (origin: string | null) => !!origin && (allowedOrigins.has(origin) || vercelPreviewOrigin.test(origin));
const headersFor = (origin: string | null) => ({ ...(isAllowedOrigin(origin) ? { "Access-Control-Allow-Origin": origin!, "Vary": "Origin" } : {}), "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type", "Access-Control-Allow-Methods": "POST, OPTIONS", "Access-Control-Max-Age": "86400" });
const json = (data: unknown, status = 200, origin: string | null = null) => new Response(JSON.stringify(data), { status, headers: { ...headersFor(origin), "Content-Type": "application/json" } });
const url = Deno.env.get("SUPABASE_URL")!, anon = Deno.env.get("SUPABASE_ANON_KEY")!, service = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const authOpts = { auth: { persistSession: false, autoRefreshToken: false } };
const admin = createClient(url, service, authOpts);
const anonClient = () => createClient(url, anon, authOpts);
const MAX_FAILS_PER_KEY = 5, MAX_FAILS_PER_COMPANY = 20, WINDOW_MS = 15 * 60_000;
const compact = (v: unknown, max: number) => String(v ?? "").trim().split(" ").filter(Boolean).join(" ").slice(0, max);
const normalize = (v: string) => compact(v, 200).toLowerCase();
const hasWhitespace = (v: string) => [...v].some((c) => c === " " || c === String.fromCharCode(9) || c === String.fromCharCode(10) || c === String.fromCharCode(13));
const escapeHtml = (value: string) => value.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;").replaceAll("'", "&#39;");
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
async function sha256(value: string) { const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value)); return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, "0")).join(""); }
function jwtClaims(token: string): Record<string, unknown> { try { const part = token.split(".")[1].replaceAll("-", "+").replaceAll("_", "/"); return JSON.parse(atob(part.padEnd(Math.ceil(part.length / 4) * 4, "="))); } catch { return {}; } }
function requestInfo(req: Request) { return { ip: (req.headers.get("cf-connecting-ip") || req.headers.get("x-forwarded-for") || "").split(",")[0].trim() || null, userAgent: (req.headers.get("user-agent") || "").slice(0, 300) || null }; }
type Org = { id: string; name: string; billing_email: string | null; billing_status: string };
type Method = "password" | "google" | "access_code";
async function sendLoginEmail(org: Org, entry: { fullName: string; jobRole: string; method: Method; ip: string | null; at: Date }) {
  const key = Deno.env.get("RESEND_API_KEY"), from = Deno.env.get("RESEND_FROM");
  if (!key || !from || !org.billing_email) { if (!key || !from) console.error("Resend skipped: RESEND_API_KEY and RESEND_FROM must both be configured"); return "skipped"; }
  const methodLabel = entry.method === "access_code" ? "company access code" : entry.method === "google" ? "Google" : "company password";
  const html = `<div style="font-family:Arial,sans-serif;max-width:520px;margin:auto;color:#0b2540"><h2>New sign-in to ${escapeHtml(org.name)}</h2><p>Someone just entered your company's FMM DrillSense workspace.</p><table style="border-collapse:collapse;width:100%;font-size:14px"><tr><td>Name</td><td><b>${escapeHtml(entry.fullName)}</b></td></tr><tr><td>Role</td><td>${escapeHtml(entry.jobRole)}</td></tr><tr><td>Signed in with</td><td>${escapeHtml(methodLabel)}</td></tr><tr><td>Time (UTC)</td><td>${escapeHtml(entry.at.toUTCString())}</td></tr>${entry.ip ? `<tr><td>IP</td><td>${escapeHtml(entry.ip)}</td></tr>` : ""}</table><p>If this was not someone from your company, change the company access code and password under Access Log.</p></div>`;
  const controller = new AbortController(), timer = setTimeout(() => controller.abort(), 8000);
  try { const res = await fetch("https://api.resend.com/emails", { method: "POST", headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" }, body: JSON.stringify({ from, to: [org.billing_email], subject: `New sign-in to ${org.name}: ${entry.fullName} (${entry.jobRole})`, html }), signal: controller.signal }); if (!res.ok) console.error("Resend rejected email", res.status, (await res.text()).slice(0, 300)); return res.ok ? "sent" : "failed"; }
  catch (error) { console.error("Resend request failed", String(error)); return "failed"; } finally { clearTimeout(timer); }
}
async function logLogin(org: Org, row: { userId: string; sessionId: string | null; fullName: string; jobRole: string; method: Method; ip: string | null; userAgent: string | null }) {
  const { data, error } = await admin.from("company_login_log").insert({ organization_id: org.id, user_id: row.userId, session_id: row.sessionId, full_name: row.fullName, job_role: row.jobRole, company_name: org.name, company_email: org.billing_email, login_method: row.method, ip_address: row.ip, user_agent: row.userAgent }).select("id, logged_at").single();
  if (error) { if (error.code === "23505") return false; console.error("login log insert failed", error.message); return false; }
  const emailStatus = await sendLoginEmail(org, { fullName: row.fullName, jobRole: row.jobRole, method: row.method, ip: row.ip, at: new Date(data.logged_at) }); await admin.from("company_login_log").update({ email_status: emailStatus }).eq("id", data.id); return true;
}
async function isCompanyPassword(org: Org, password: string) {
  if (!org.billing_email || password.length < 6) return false;
  const { data, error } = await anonClient().auth.signInWithPassword({ email: org.billing_email, password }); if (error || !data?.session || !data.user) return false;
  try { await admin.auth.admin.signOut(data.session.access_token, "local"); } catch { /* best effort */ }
  const { data: membership } = await admin.from("organization_members").select("role").eq("organization_id", org.id).eq("user_id", data.user.id).maybeSingle(); return membership?.role === "owner" || membership?.role === "admin";
}
async function workerLogin(req: Request, body: Record<string, unknown>) {
  const origin = req.headers.get("origin"), companyName = compact(body.company_name, 160), companyEmail = String(body.company_email ?? "").trim().toLowerCase(), fullName = compact(body.full_name, 120), jobRole = compact(body.job_role, 120), secret = String(body.secret ?? body.code ?? "").trim().slice(0, 128);
  if (!companyName || !companyEmail || !fullName || !jobRole || !secret) return json({ error: "All fields are required." }, 400, origin);
  const emailParts = companyEmail.split("@"); if (emailParts.length !== 2 || !emailParts[0] || !emailParts[1].includes(".") || hasWhitespace(companyEmail)) return json({ error: "Enter the company email address." }, 400, origin);
  if (fullName.length < 3 || !fullName.includes(" ")) return json({ error: "Enter your full name (first and last name)." }, 400, origin);
  const { ip, userAgent } = requestInfo(req), since = new Date(Date.now() - WINDOW_MS).toISOString(), attemptKey = `${companyEmail}|${ip ?? "unknown"}`;
  const [{ count: keyFails }, { count: companyFails }] = await Promise.all([admin.from("login_attempts").select("id", { count: "exact", head: true }).eq("attempt_key", attemptKey).eq("ok", false).gt("attempted_at", since), admin.from("login_attempts").select("id", { count: "exact", head: true }).like("attempt_key", `${companyEmail}|%`).eq("ok", false).gt("attempted_at", since)]);
  if ((keyFails ?? 0) >= MAX_FAILS_PER_KEY || (companyFails ?? 0) >= MAX_FAILS_PER_COMPANY) return json({ error: "Too many failed attempts. Try again in 15 minutes." }, 429, origin);
  const fail = async () => { await admin.from("login_attempts").insert({ attempt_key: attemptKey, ip, ok: false }); await sleep(400); return json({ error: "Company details, password or access code are not correct." }, 401, origin); };
  const { data: found } = await admin.rpc("find_company_for_login", { _name: companyName, _email: companyEmail }), org: Org | undefined = Array.isArray(found) ? found[0] : found;
  if (!org) return fail();
  let method: Method | null = null; const { data: codeOk } = await admin.rpc("verify_company_access", { _org: org.id, _code: secret }); if (codeOk === true) method = "access_code"; else if (await isCompanyPassword(org, secret)) method = "password";
  if (!method) return fail(); if (["paused", "cancelled"].includes(org.billing_status)) return json({ error: "This company's access is suspended. Please contact FMM DrillSense." }, 403, origin);
  const identity = (await sha256(`${org.id}|${normalize(fullName)}|${normalize(jobRole)}`)).slice(0, 32), syntheticEmail = `staff-${identity}@staff.drillsense.invalid`;
  const created = await admin.auth.admin.createUser({ email: syntheticEmail, email_confirm: true, user_metadata: { full_name: fullName, job_role: jobRole }, app_metadata: { worker_org: org.id } });
  if (created.error && !["already", "exists", "registered"].some((part) => created.error!.message.toLowerCase().includes(part))) return json({ error: "Could not start your session. Please try again." }, 500, origin);
  const link = await admin.auth.admin.generateLink({ type: "magiclink", email: syntheticEmail }), tokenHash = link.data?.properties?.hashed_token; if (link.error || !tokenHash) return json({ error: "Could not start your session. Please try again." }, 500, origin);
  const verified = await anonClient().auth.verifyOtp({ token_hash: tokenHash, type: "magiclink" }), session = verified.data?.session, user = verified.data?.user; if (verified.error || !session || !user) return json({ error: "Could not start your session. Please try again." }, 500, origin);
  await admin.from("login_attempts").insert({ attempt_key: attemptKey, ip, ok: true }); await logLogin(org, { userId: user.id, sessionId: jwtClaims(session.access_token).session_id as string || null, fullName, jobRole, method, ip, userAgent });
  return json({ company: { name: org.name }, session: { access_token: session.access_token, refresh_token: session.refresh_token } }, 200, origin);
}
async function recordLogin(req: Request) {
  const origin = req.headers.get("origin"), authHeader = req.headers.get("authorization") || "", token = authHeader.startsWith("Bearer ") ? authHeader.slice(7) : ""; if (!token) return json({ error: "Not signed in." }, 401, origin);
  const { data: auth, error } = await admin.auth.getUser(token); if (error || !auth.user) return json({ error: "Not signed in." }, 401, origin);
  const user = auth.user; if (user.app_metadata?.worker_org) return json({ logged: false, reason: "staff" }, 200, origin);
  const { data: platformAdmin } = await admin.from("platform_admins").select("user_id").eq("user_id", user.id).maybeSingle(); if (platformAdmin) return json({ logged: false, reason: "platform_admin" }, 200, origin);
  const { data: profile } = await admin.from("profiles").select("full_name, default_org_id").eq("id", user.id).maybeSingle(), { data: memberships } = await admin.from("organization_members").select("organization_id, role").eq("user_id", user.id).order("created_date");
  const orgId = profile?.default_org_id || memberships?.[0]?.organization_id; if (!orgId) return json({ logged: false, reason: "no_company" }, 200, origin);
  const role = memberships?.find((m) => m.organization_id === orgId)?.role || "member", { data: org } = await admin.from("organizations").select("id,name,billing_email,billing_status").eq("id", orgId).maybeSingle(); if (!org) return json({ logged: false, reason: "no_company" }, 200, origin);
  const labels: Record<string, string> = { owner: "Company account owner", admin: "Administrator", engineer: "Engineer", viewer: "Viewer" }, { ip, userAgent } = requestInfo(req);
  return json({ logged: await logLogin(org as Org, { userId: user.id, sessionId: jwtClaims(token).session_id as string || null, fullName: profile?.full_name || user.email || "Unknown", jobRole: labels[role] || role, method: user.app_metadata?.provider === "google" ? "google" : "password", ip, userAgent }) }, 200, origin);
}
Deno.serve(async (req) => {
  const origin = req.headers.get("origin");
  if (origin && !isAllowedOrigin(origin)) return json({ error: "Origin not allowed." }, 403, null);
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: headersFor(origin) });
  if (req.method !== "POST") return json({ error: "Method not allowed." }, 405, origin);
  const length = Number(req.headers.get("content-length") || 0); if (length > 16000) return json({ error: "Request too large." }, 413, origin);
  let body: Record<string, unknown>; try { const parsed = await req.json(); if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) throw new Error(); body = parsed as Record<string, unknown>; } catch { return json({ error: "Invalid request." }, 400, origin); }
  try { if (body.action === "worker_login") return await workerLogin(req, body); if (body.action === "record_login") return await recordLogin(req); return json({ error: "Unknown action." }, 400, origin); }
  catch (error) { console.error("company-auth error", error instanceof Error ? error.message : String(error)); return json({ error: "Something went wrong. Please try again." }, 500, origin); }
});