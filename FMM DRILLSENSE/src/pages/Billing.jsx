import { useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { Check, Clock } from "lucide-react";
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

  const request = useMutation({
    mutationFn: async (plan) => {
      const { data: auth } = await supabase.auth.getUser();
      const email = auth?.user?.email || "";
      const name = auth?.user?.user_metadata?.full_name || email;
      const { data: ok, error } = await supabase.rpc("submit_lead", {
        _full_name: name, _email: email, _company: ent?.organization_name || "", _role_title: "", _interest: plan.code === "enterprise" ? "enterprise" : "pricing",
        _message: `Upgrade request from ${ent?.organization_name || "an organization"}: ${plan.name} plan.`,
      });
      if (error) throw error;
      if (ok === false) throw new Error("You have already sent several requests recently. We will be in touch.");
      return plan.code;
    },
    onSuccess: (code) => { setRequested(code); toast({ title: "Request sent", description: "Our team will contact you shortly with an order form and invoice." }); },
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
              {ent.status === "trial" && (
                <p className="mt-1 flex items-center gap-1.5 text-sm text-muted-foreground"><Clock className="h-4 w-4" aria-hidden="true" />
                  {status === "trial_expired" ? "Your trial has ended. Your data is safe and remains readable." : `${ent.trial_days_left} day${ent.trial_days_left === 1 ? "" : "s"} left · ends ${shortDate(ent.trial_ends_at)}`}</p>
              )}
              {ent.read_only && <p className="mt-3 rounded-md border border-warning/40 bg-warning/5 px-3 py-2 text-sm text-warning">Your workspace is read-only until a plan is activated.</p>}
            </div>
            <div className="space-y-4">
              <Meter label="Wells" used={ent.usage?.wells ?? 0} limit={ent.limits?.wells} />
              <Meter label="Users" used={ent.usage?.seats ?? 0} limit={ent.limits?.seats} />
            </div>
          </div>
        )}
      </section>

      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        {PLANS.map((plan) => {
          const current = ent?.plan === plan.code;
          return (
            <section key={plan.code} className={cn("flex flex-col rounded-lg border bg-card p-4", plan.highlight ? "border-primary shadow-sm" : "border-border")}>
              <h3 className="text-base font-semibold">{plan.name}</h3>
              <p className="mt-2"><span className="text-2xl font-semibold">{plan.priceLabel}</span> <span className="text-xs text-muted-foreground">{plan.cadence}</span></p>
              <ul className="mt-4 flex-1 space-y-2 text-sm">
                {plan.features.map((f) => <li key={f} className="flex gap-2"><Check className="mt-0.5 h-4 w-4 flex-shrink-0 text-success" aria-hidden="true" />{f}</li>)}
              </ul>
              <Button className="mt-5" variant={current ? "outline" : "default"} disabled={current || request.isPending || requested === plan.code || plan.code === "pilot"} onClick={() => request.mutate(plan)}>
                {current ? "Current plan" : requested === plan.code ? "Request sent" : plan.code === "enterprise" ? "Talk to sales" : "Request upgrade"}
              </Button>
            </section>
          );
        })}
      </div>
      <p className="text-xs text-muted-foreground">{ANNUAL_DISCOUNT_NOTE} Plans are invoiced by FMM DrillSense after you confirm an order form; your workspace upgrades as soon as payment is confirmed. Prices exclude taxes.</p>
    </div>
  );
}
