export const METHOD_LABEL = { access_code: "Access code", password: "Company password", google: "Google" };
export const EMAIL_LABEL = { sent: "Emailed", failed: "Email failed", skipped: "Not emailed", pending: "Sending" };

export const fmtDate = (value) => new Date(value).toLocaleDateString(undefined, { weekday: "short", year: "numeric", month: "short", day: "numeric" });
export const fmtTime = (value) => new Date(value).toLocaleTimeString(undefined, { hour: "2-digit", minute: "2-digit", second: "2-digit" });

const csvCell = (value) => `"${String(value ?? "").replace(/"/g, '""')}"`;

/** Downloads login-log rows as a CSV file. */
export function downloadLogCsv(rows, filename) {
  const header = ["Date", "Time", "Full name", "Role", "Company", "Company email", "Signed in with", "IP address", "Email alert"];
  const lines = rows.map((r) => [fmtDate(r.logged_at), fmtTime(r.logged_at), r.full_name, r.job_role, r.company_name, r.company_email, METHOD_LABEL[r.login_method] || r.login_method, r.ip_address, EMAIL_LABEL[r.email_status] || r.email_status].map(csvCell).join(","));
  const blob = new Blob([[header.map(csvCell).join(","), ...lines].join("\n")], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

/** Applies the date range ("YYYY-MM-DD" strings, inclusive) and name/role search to a Supabase query. */
export function applyLogFilters(query, { from, to, search }) {
  let q = query;
  if (from) q = q.gte("logged_at", new Date(`${from}T00:00:00`).toISOString());
  if (to) q = q.lte("logged_at", new Date(`${to}T23:59:59.999`).toISOString());
  const term = (search || "").trim().replace(/[%,()]/g, " ");
  if (term) q = q.or(`full_name.ilike.%${term}%,job_role.ilike.%${term}%`);
  return q;
}
