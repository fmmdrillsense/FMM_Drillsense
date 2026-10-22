import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

/** True when the signed-in user may open the FMM DrillSense owner console. Enforced again in the database. */
export function useIsPlatformAdmin() {
  return useQuery({
    queryKey: ["is-platform-admin"],
    staleTime: 5 * 60 * 1000,
    queryFn: async () => {
      const { data, error } = await supabase.rpc("is_platform_admin");
      return error ? false : Boolean(data);
    },
  });
}

/** The signed-in user's role in their own company (owner, admin, engineer, viewer) and the company id. */
export function useOrgRole() {
  return useQuery({
    queryKey: ["org-role"],
    staleTime: 60 * 1000,
    queryFn: async () => {
      const { data: auth } = await supabase.auth.getUser();
      if (!auth?.user) return null;
      const { data: orgId } = await supabase.rpc("current_org_id");
      if (!orgId) return null;
      const { data } = await supabase.from("organization_members").select("role").eq("organization_id", orgId).eq("user_id", auth.user.id).maybeSingle();
      return { orgId, role: data?.role || null };
    },
  });
}

/** Plan, usage and read-only state of the current organization. Returns null until the entitlement RPC is deployed. */
export function useEntitlements() {
  return useQuery({
    queryKey: ["entitlements"],
    staleTime: 60 * 1000,
    queryFn: async () => {
      const { data, error } = await supabase.rpc("org_entitlements");
      return error ? null : data;
    },
  });
}

export const money = (cents, currency = "USD") =>
  new Intl.NumberFormat(undefined, { style: "currency", currency, maximumFractionDigits: 0 }).format((Number(cents) || 0) / 100);

export const shortDate = (value) => {
  if (!value) return "—";
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? "—" : d.toLocaleDateString(undefined, { year: "numeric", month: "short", day: "numeric" });
};

/** Friendly message for plan-limit errors raised by database triggers. */
export const friendlyError = (error) => {
  const message = error?.message || String(error || "");
  if (message.includes("plan_limit_wells")) return "Your plan's well limit is reached. Upgrade to add more wells.";
  if (message.includes("seat limit")) return "Your plan's user limit is reached. Upgrade to invite more people.";
  if (message.includes("row-level security")) return "You do not have permission, or your subscription is read-only.";
  return message || "Something went wrong.";
};
