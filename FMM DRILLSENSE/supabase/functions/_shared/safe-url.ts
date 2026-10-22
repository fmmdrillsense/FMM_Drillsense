// Guards for edge functions that call a URL supplied by a user (OpenLab base URL, custom data connectors).
// Without these a caller could make the server fetch internal addresses (cloud metadata, private networks).
// The synchronous checks are plain TypeScript so they can be unit tested; the DNS check needs Deno.

export function isPrivateIPv4(ip: string): boolean {
  const parts = ip.split(".").map(Number);
  if (parts.length !== 4 || parts.some((n) => !Number.isInteger(n) || n < 0 || n > 255)) return false;
  const [a, b, c] = parts;
  return (
    a === 0 || a === 10 || a === 127 ||
    (a === 100 && b >= 64 && b <= 127) || // carrier-grade NAT
    (a === 169 && b === 254) || // link-local, cloud metadata
    (a === 172 && b >= 16 && b <= 31) ||
    (a === 192 && b === 0 && c === 0) ||
    (a === 192 && b === 168) ||
    (a === 198 && (b === 18 || b === 19)) ||
    a >= 224 // multicast and reserved
  );
}

export function isPrivateIPv6(ip: string): boolean {
  const v = ip.toLowerCase().replace(/^\[|\]$/g, "");
  if (v === "::" || v === "::1") return true;
  const mapped = v.match(/^::ffff:(\d+\.\d+\.\d+\.\d+)$/);
  if (mapped) return isPrivateIPv4(mapped[1]);
  if (/^::ffff:[0-9a-f]{1,4}:[0-9a-f]{1,4}$/.test(v)) return true; // hex-form IPv4-mapped, treat as unsafe
  return /^f[cd]/.test(v) || /^fe[89ab]/.test(v) || /^ff/.test(v);
}

/** Returns a reason when the hostname is obviously internal, otherwise null. */
export function blockedHostReason(hostname: string): string | null {
  const host = hostname.toLowerCase().replace(/\.$/, "");
  if (!host) return "The address has no host name.";
  if (host === "localhost" || host.endsWith(".localhost") || host.endsWith(".local") || host.endsWith(".internal") || host.endsWith(".lan") || host.endsWith(".home.arpa")) {
    return "This address is on a private network. DrillSense runs in the cloud and can only reach public servers. Expose the source through a public HTTPS gateway.";
  }
  if (/^\d+\.\d+\.\d+\.\d+$/.test(host) && isPrivateIPv4(host)) return "Private and internal IP addresses are not allowed.";
  if (host.includes(":") && isPrivateIPv6(host)) return "Private and internal IP addresses are not allowed.";
  return null;
}

/** Parses a user supplied URL and rejects anything that is not a public http(s) address. Throws an Error with a user-readable message. */
export function parsePublicUrl(raw: string, opts: { requireHttps?: boolean } = {}): URL {
  let url: URL;
  try {
    url = new URL(String(raw ?? "").trim());
  } catch {
    throw new Error("The server address is not a valid URL. Include https:// at the start.");
  }
  if (url.protocol !== "https:" && url.protocol !== "http:") throw new Error("Only http and https addresses are supported.");
  if (opts.requireHttps && url.protocol !== "https:") throw new Error("Use an https:// address so your credentials are encrypted in transit.");
  if (url.username || url.password) throw new Error("Do not put a user name or password inside the URL. Use the credential field.");
  const reason = blockedHostReason(url.hostname);
  if (reason) throw new Error(reason);
  return url;
}

/** Resolves the host and rejects it if any address is private (defends against names that point at internal IPs). */
export async function assertPublicHost(url: URL): Promise<void> {
  const host = url.hostname.replace(/^\[|\]$/g, "");
  if (/^[\d.]+$/.test(host) || host.includes(":")) return; // literal IPs were already checked
  // deno-lint-ignore no-explicit-any
  const deno = (globalThis as any).Deno;
  if (!deno?.resolveDns) return;
  const addresses: string[] = [];
  for (const type of ["A", "AAAA"]) {
    try {
      addresses.push(...(await deno.resolveDns(host, type)));
    } catch {
      /* no record of this type */
    }
  }
  if (addresses.length === 0) throw new Error(`Could not find the server "${host}". Check the address for typing mistakes.`);
  if (addresses.some((ip) => (ip.includes(":") ? isPrivateIPv6(ip) : isPrivateIPv4(ip)))) {
    throw new Error("This address points to a private network, which is not allowed.");
  }
}

/** fetch() for user-supplied URLs: public hosts only, timeout, and redirects are re-validated hop by hop. */
export async function safeFetch(rawUrl: string, init: RequestInit = {}, opts: { timeoutMs?: number; maxRedirects?: number; requireHttps?: boolean } = {}): Promise<Response> {
  const timeoutMs = opts.timeoutMs ?? 15000;
  let url = parsePublicUrl(rawUrl, { requireHttps: opts.requireHttps });
  for (let hop = 0; hop <= (opts.maxRedirects ?? 3); hop++) {
    await assertPublicHost(url);
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      const response = await fetch(url.toString(), { ...init, redirect: "manual", signal: controller.signal });
      const location = response.headers.get("location");
      if (response.status >= 300 && response.status < 400 && location) {
        await response.body?.cancel();
        url = parsePublicUrl(new URL(location, url).toString(), { requireHttps: opts.requireHttps });
        continue;
      }
      return response;
    } finally {
      clearTimeout(timer);
    }
  }
  throw new Error("The server redirected too many times.");
}

/** Maps a thrown error to a short message suitable for the screen. */
export function friendlyNetworkError(err: unknown): string {
  const e = err as { name?: string; message?: string };
  if (e?.name === "AbortError") return "The server did not answer in time. Check the address and that the server is online.";
  const message = String(e?.message ?? err);
  if (/dns|resolve|lookup|not known|ENOTFOUND/i.test(message)) return "Could not find that server. Check the address for typing mistakes.";
  if (/certificate|tls|ssl/i.test(message)) return "The server's security certificate was not accepted. Check that the address is correct and the certificate is valid.";
  return message;
}
