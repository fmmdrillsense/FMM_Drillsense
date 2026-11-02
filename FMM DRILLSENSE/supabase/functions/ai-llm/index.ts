import { requireUser } from "../_shared/require-user.ts";

const ALLOWED_ORIGINS = new Set([
  "https://fmmdrillsense.vercel.app",
  "http://localhost:3000",
]);
const MODEL = "google/gemini-3-flash-preview";
const MAX_TOTAL_CHARS = 30_000;
const MAX_MESSAGES = 40;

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
        method: "POST",
        headers: { "Content-Type": "application/json", "Lovable-API-Key": apiKey },
        body: JSON.stringify({ model: MODEL, messages }),
        signal: controller.signal,
      });
    } finally {
      clearTimeout(timeout);
    }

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
    return json({ error: error instanceof Error && error.name === "AbortError" ? "AI request timed out. Try again." : "AI request failed. Try again." }, 502, origin);
  }
});
