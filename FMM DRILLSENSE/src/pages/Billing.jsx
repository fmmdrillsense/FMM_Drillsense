import { useEffect, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Check } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import PageHeader from "@/components/layout/PageHeader";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { useToast } from "@/components/ui/use-toast";
import { ANNUAL_DISCOUNT_NOTE, PLANS } from "@/lib/plans";
import { shortDate, useEntitlements } from "@/lib/platform";
import { cn } from "@/lib/utils";

function Meter({ label, used, limit }) {
  const pct = limit ? Math.min(100, Math.round((used / limit) * 100)) : 0;
  return (
    <div>
      <div className="mb-1.5 flex items-baseline justify-between text-sm"><span className="font-medium">{label}</span><span className="font-mono text-muted-foreground">{used} / {limit ?? "unlimited"}</span></div>
      <Progress value={limit ? pct : 0} className={cn(pct >= 90 && "bg-critical/20")} />
    </div>
  );
}

export default function Billing() {
  const { toast } = useToast();
  const { data: ent, isLoading } = useEntitlements();
  const [requested, setRequested] = useState(null);

  const queryClient = useQueryClient();
  const [billing, setBilling] = useState("monthly");

  // Returning from Paystack: confirm the charge with the server and activate the plan.
  useEffect(() => {
    const ref = new URLSearchParams(window.location.search).get("reference") || new URLSearchParams(window.location.search).get("trxref");
    if (!ref) return;
    window.history.replaceState({}, "", window.location.pathname);
    supabase.functions.invoke("paystack-checkout", { body: { action: "verify", reference: ref } }).then(({ data, error }) => {
      if (!error && data?.ok) { toast({ title: "Payment confirmed", description: "Your plan is active." }); queryClient.invalidateQueries({ queryKey: ["entitlements"] }); }
      else toast({ title: "Payment not confirmed yet", description: "If you were charged, your plan activates automatically within a few minutes.", variant: "destructive" });
    });
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const pay = useMutation({
    mutationFn: async (plan) => {
      const { data, error } = await supabase.functions.invoke("paystack-checkout", { body: { action: "init", plan: plan.code, billing, return_url: `${window.location.origin}/billing` } });
      if (error) { let m = error.message; try { m = (await error.context?.json?.())?.error || m; } catch { /* keep */ } throw new Error(m); }
      if (data?.error) throw new Error(data.error);
      window.location.href = data.url;
    },
    onError: (e) => toast({ title: "Could not start payment", description: e.message, variant: "destructive" }),
  });

  const contact = useMutation({
    mutationFn: async () => {
      const { data: auth } = await supabase.auth.getUser();
      const email = auth?.user?.email || "";
      const { error } = await supabase.rpc("submit_lead", { _full_name: auth?.user?.user_metadata?.full_name || email, _email: email, _company: ent?.organization_name || "", _role_title: "", _interest: "enterprise", _message: `Enterprise enquiry from ${ent?.organization_name || "a company"}.` });
      if (error) throw error;
      setRequested("enterprise");
    },
    onSuccess: () => toast({ title: "Request sent", description: "Our team will contact you shortly." }),
    onError: (e) => toast({ title: "Could not send request", description: e.message, variant: "destructive" }),
  });

  const status = ent?.effective_status;
  return (
    <div className="mx-auto w-full max-w-5xl space-y-6">
      <PageHeader title="Plan and billing" description="Your subscription, usage against plan limits, and available upgrades." />

      <section className="panel">
        <header className="panel-header">
          <h2 className="panel-title">Current plan</h2>
          {status && <Badge variant="outline" className="capitalize">{String(status).replace("_", " ")}</Badge>}
        </header>
        {isLoading ? <p className="empty-state">Loading…</p> : !ent ? (
          <p className="empty-state">Plan details are not available yet.</p>
        ) : (
          <div className="grid gap-6 p-4 md:grid-cols-2">
            <div>
              <p className="text-2xl font-semibold">{ent.plan_name || "—"}</p>
              {ent.plan === "pilot" && <p className="mt-1 text-sm text-muted-foreground">Free plan, no time limit.</p>}
              {ent.paid_until && ent.plan !== "enterprise" && <p className="mt-1 text-sm text-muted-foreground">Paid until {shortDate(ent.paid_until)}</p>}
              {ent.read_only && <p className="mt-3 rounded-md border border-warning/40 bg-warning/5 px-3 py-2 text-sm text-warning">Your paid plan has lapsed, so the workspace is read-only until it is renewed.</p>}
            </div>
            <div className="space-y-4">
              <Meter label="Wells" used={ent.usage?.wells ?? 0} limit={ent.limits?.wells} />
              <Meter label="Users" used={ent.usage?.seats ?? 0} limit={ent.limits?.seats} />
            </div>
          </div>
        )}
      </section>

      <div className="flex items-center gap-2 text-sm" role="group" aria-label="Billing period">
        {["monthly", "annual"].map((b) => (
          <button key={b} type="button" onClick={() => setBilling(b)} aria-pressed={billing === b} className={cn("rounded-full border px-4 py-1.5 capitalize", billing === b ? "border-primary bg-primary text-primary-foreground" : "border-border")}>{b}{b === "annual" ? " · 2 months free" : ""}</button>
        ))}
      </div>
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        {PLANS.map((plan) => {
          const current = ent?.plan === plan.code;
          return (
            <section key={plan.code} className={cn("flex flex-col rounded-lg border bg-card p-4", plan.highlight ? "border-primary shadow-sm" : "border-border")}>
              <h3 className="text-base font-semibold">{plan.name}</h3>
              <p className="mt-2"><span className="text-2xl font-semibold">{plan.price && billing === "annual" ? `$${(plan.price * 10).toLocaleString()}` : plan.priceLabel}</span> <span className="text-xs text-muted-foreground">{plan.price && billing === "annual" ? "per year" : plan.cadence}</span></p>
              <ul className="mt-4 flex-1 space-y-2 text-sm">
                {plan.features.map((f) => <li key={f} className="flex gap-2"><Check className="mt-0.5 h-4 w-4 flex-shrink-0 text-success" aria-hidden="true" />{f}</li>)}
              </ul>
              {plan.code === "pilot" ? (
                <Button className="mt-5" variant="outline" disabled>{current ? "Current plan" : "Free plan"}</Button>
              ) : plan.code === "enterprise" ? (
                <Button className="mt-5" variant={current ? "outline" : "default"} disabled={current || contact.isPending || requested === "enterprise"} onClick={() => contact.mutate()}>{current ? "Current plan" : requested === "enterprise" ? "Request sent" : "Talk to sales"}</Button>
              ) : (
                <Button className="mt-5" disabled={pay.isPending || (current && !ent?.paid_until)} onClick={() => pay.mutate(plan)}>
                  {pay.isPending ? "Opening checkout…" : current ? "Renew" : `Pay ${billing === "annual" ? "annually" : "monthly"}`}
                </Button>
              )}
            </section>
          );
        })}
      </div>
      <p className="text-xs text-muted-foreground">{ANNUAL_DISCOUNT_NOTE} Payments are processed securely by Paystack (cards and mobile money). Your plan activates as soon as the payment is confirmed. Prices exclude taxes.</p>
    </div>
  );
}
