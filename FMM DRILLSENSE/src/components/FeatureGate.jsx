import { Link } from "react-router-dom";
import { Lock } from "lucide-react";
import { useEntitlements } from "@/lib/platform";
import PageHeader from "@/components/layout/PageHeader";

const FEATURE_PLAN = { ai_assistant: "Professional", historical: "Professional", export: "Professional", simulator: "Team", api_access: "Team" };

/** Shows the page only when the company's plan includes the feature. Administrators always pass (decided by the database). */
export default function FeatureGate({ feature, title, children }) {
  const { data: ent, isLoading } = useEntitlements();
  if (isLoading) return <div className="h-40" aria-busy="true" />;
  if (!ent || ent.features?.[feature]) return children;
  return (
    <div className="mx-auto w-full max-w-3xl space-y-6">
      <PageHeader title={title} description="This tool is part of a paid plan." />
      <section className="panel flex flex-col items-center gap-3 p-10 text-center">
        <Lock className="h-8 w-8 text-muted-foreground" aria-hidden="true" />
        <p className="text-lg font-semibold">Included from the {FEATURE_PLAN[feature] || "Professional"} plan</p>
        <p className="max-w-md text-sm text-muted-foreground">Your current plan is {ent.plan_name}. Upgrade to unlock {title}. Your wells and data stay exactly as they are.</p>
        <Link to="/billing" className="mt-2 inline-flex h-10 items-center rounded-lg bg-primary px-5 text-sm font-medium text-primary-foreground">View plans</Link>
      </section>
    </div>
  );
}
