const configuredUrl = import.meta.env.VITE_APP_URL || import.meta.env.VITE_PUBLIC_APP_URL || "";

export function authRedirect(path = "/") {
  const base = configuredUrl || window.location.origin;
  return new URL(path, base).toString();
}
