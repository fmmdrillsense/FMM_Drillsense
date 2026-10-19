import db from "@/lib/db";
import { useState } from "react";
import { useSearchParams } from "react-router-dom";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { AlertTriangle, AlertOctagon, Info, ShieldAlert, ShieldCheck, CheckCircle, Eye, Clock, XCircle, Search, X } from "lucide-react";
import { cn } from "@/lib/utils";
import { format } from "date-fns";
import PageHeader from "@/components/layout/PageHeader";
import { prioritizeAlerts } from "@/lib/operationalStatus";

const severityConfig = {
  info: { icon: Info, label: "Info", text: "text-gray-600", rail: "bg-gray-300", border: "border-border" },
  warning: { icon: AlertTriangle, label: "Warning", text: "text-warning", rail: "bg-warning", border: "border-warning/30" },
  critical: { icon: AlertOctagon, label: "Critical", text: "text-critical", rail: "bg-critical", border: "border-critical/30" },
  emergency: { icon: ShieldAlert, label: "Emergency", text: "text-critical", rail: "bg-critical", border: "border-critical/50" },
};

const statusConfig = {
  active: { icon: Clock, label: "Active" },
  acknowledged: { icon: Eye, label: "Acknowledged" },
  investigating: { icon: AlertTriangle, label: "Investigating" },
  resolved: { icon: CheckCircle, label: "Resolved" },
  false_alarm: { icon: XCircle, label: "False alarm" },
};

export default function Alerts() {
  const [searchParams, setSearchParams] = useSearchParams();
  const [statusFilter, setStatusFilter] = useState("active");
  const [severityFilter, setSeverityFilter] = useState("all");
  const query = searchParams.get("q") || "";
  const queryClient = useQueryClient();

  const { data: alerts = [], isLoading, isError, error } = useQuery({
    queryKey: ["alerts", statusFilter],
    queryFn: () => statusFilter === "all"
      ? db.entities.Alert.list("-created_date", 100)
      : db.entities.Alert.filter({ status: statusFilter }, "-created_date", 100),
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, data }) => db.entities.Alert.update(id, data),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["alerts"] }),
  });

  const setQuery = (value) => {
    const next = new URLSearchParams(searchParams);
    if (value) next.set("q", value);
    else next.delete("q");
    setSearchParams(next, { replace: true });
  };

  const term = query.trim().toLowerCase();
  const filtered = prioritizeAlerts(
    alerts.filter((a) => (severityFilter === "all" || a.severity === severityFilter) && (!term || [a.title, a.description, a.well_name, a.parameter, a.type].some((v) => String(v || "").toLowerCase().includes(term))))
  );
  const counts = alerts.reduce((acc, a) => ({ ...acc, [a.severity]: (acc[a.severity] || 0) + 1 }), {});

  return (
    <div className="mx-auto w-full max-w-[1600px] space-y-6">
      <PageHeader
        title="Alerts"
        description="Threshold and kick-detection alerts recorded for your organization. Alerts are detections for engineer review; suggested actions are not approved decisions."
      />

      <div className="flex flex-col gap-3 xl:flex-row xl:items-center xl:justify-between">
        <Tabs value={statusFilter} onValueChange={setStatusFilter}>
          <TabsList>
            <TabsTrigger value="active">Active</TabsTrigger>
            <TabsTrigger value="acknowledged">Acknowledged</TabsTrigger>
            <TabsTrigger value="investigating">Investigating</TabsTrigger>
            <TabsTrigger value="resolved">Resolved</TabsTrigger>
            <TabsTrigger value="false_alarm">False alarm</TabsTrigger>
            <TabsTrigger value="all">All</TabsTrigger>
          </TabsList>
        </Tabs>
        <div className="flex flex-col gap-2 sm:flex-row">
          <div className="relative sm:w-72">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
            <Input aria-label="Search alerts" placeholder="Search title, well or parameter" className="pl-9 pr-8" value={query} onChange={(e) => setQuery(e.target.value)} />
            {query && (
              <button type="button" onClick={() => setQuery("")} className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-1 text-muted-foreground hover:text-foreground" aria-label="Clear search">
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
          <Select value={severityFilter} onValueChange={setSeverityFilter}>
            <SelectTrigger className="sm:w-44" aria-label="Filter by severity">
              <SelectValue placeholder="Severity" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All severities</SelectItem>
              <SelectItem value="emergency">Emergency{counts.emergency ? ` (${counts.emergency})` : ""}</SelectItem>
              <SelectItem value="critical">Critical{counts.critical ? ` (${counts.critical})` : ""}</SelectItem>
              <SelectItem value="warning">Warning{counts.warning ? ` (${counts.warning})` : ""}</SelectItem>
              <SelectItem value="info">Info{counts.info ? ` (${counts.info})` : ""}</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>

      {updateMutation.isError && (
        <div role="alert" className="rounded-md border border-critical/30 bg-critical/5 px-4 py-3 text-sm text-critical">
          The alert could not be updated: {updateMutation.error?.message || "unknown error"}
        </div>
      )}

      <div className="space-y-3">
        {isLoading ? (
          <div className="rounded-lg border border-border bg-card py-16 text-center text-sm text-muted-foreground">Loading alerts…</div>
        ) : isError ? (
          <div className="rounded-lg border border-critical/30 bg-critical/5 py-16 text-center text-sm text-critical">Alerts could not be loaded: {error?.message || "unknown error"}</div>
        ) : filtered.length === 0 ? (
          <div className="rounded-lg border border-border bg-card py-16 text-center">
            <ShieldCheck className="mx-auto mb-3 h-6 w-6 text-gray-400" aria-hidden="true" />
            <p className="text-sm font-medium text-foreground">No alerts match these filters</p>
            <p className="mt-1 text-sm text-muted-foreground">Change the status tab, severity or search term.</p>
          </div>
        ) : (
          <>
            <p className="text-xs text-muted-foreground">{filtered.length} alerts · sorted by severity, then most recent</p>
            {filtered.map((alert) => {
              const config = severityConfig[alert.severity] || severityConfig.info;
              const Icon = config.icon;
              const status = statusConfig[alert.status] || { icon: Clock, label: alert.status || "Unknown" };
              const StatusIcon = status.icon;
              const pending = updateMutation.isPending && updateMutation.variables?.id === alert.id;
              return (
                <article key={alert.id} className={cn("relative overflow-hidden rounded-lg border bg-card p-4 pl-5 sm:p-5 sm:pl-6", config.border)}>
                  <span className={cn("absolute inset-y-0 left-0 w-1", config.rail)} aria-hidden="true" />
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                    <div className="flex min-w-0 items-start gap-3">
                      <Icon className={cn("mt-0.5 h-5 w-5 flex-shrink-0", config.text)} aria-hidden="true" />
                      <div className="min-w-0">
                        <h3 className="text-sm font-semibold text-foreground">{alert.title || "Untitled alert"}</h3>
                        <p className="mt-0.5 text-xs text-muted-foreground">
                          {alert.well_name || "Unassigned well"}
                          {alert.type ? ` · ${alert.type.replace(/_/g, " ")}` : ""}
                          {alert.created_date ? ` · ${format(new Date(alert.created_date), "MMM d, yyyy HH:mm")}` : ""}
                        </p>
                      </div>
                    </div>
                    <div className="flex flex-shrink-0 items-center gap-2 pl-8 sm:pl-0">
                      <span className={cn("rounded-md border px-2 py-0.5 text-xs font-semibold uppercase tracking-wide", config.text, config.border)}>{config.label}</span>
                      <span className="inline-flex items-center gap-1 rounded-md border border-border bg-secondary px-2 py-0.5 text-xs font-medium text-foreground">
                        <StatusIcon className="h-3 w-3" aria-hidden="true" /> {status.label}
                      </span>
                    </div>
                  </div>

                  <div className="pl-8">
                    {alert.description && <p className="mt-2 text-sm text-gray-700">{alert.description}</p>}

                    {(alert.parameter || alert.actual_value != null || alert.ai_confidence != null) && (
                      <dl className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-3">
                        {alert.parameter && (
                          <div className="rounded-md bg-secondary px-3 py-2">
                            <dt className="text-xs text-muted-foreground">Parameter</dt>
                            <dd className="text-sm font-medium text-foreground">{alert.parameter}</dd>
                          </div>
                        )}
                        {alert.actual_value != null && (
                          <div className="rounded-md bg-secondary px-3 py-2">
                            <dt className="text-xs text-muted-foreground">Measured / threshold</dt>
                            <dd className="font-mono text-sm font-medium text-foreground">
                              {alert.actual_value}
                              {alert.threshold_value != null && <span className="text-muted-foreground"> / {alert.threshold_value}</span>}
                            </dd>
                          </div>
                        )}
                        {alert.ai_confidence != null && alert.ai_confidence !== "" && (
                          <div className="rounded-md bg-secondary px-3 py-2">
                            <dt className="text-xs text-muted-foreground">Model confidence (estimate)</dt>
                            <dd className="font-mono text-sm font-medium text-foreground">{alert.ai_confidence}%</dd>
                          </div>
                        )}
                      </dl>
                    )}

                    {alert.recommended_action && (
                      <div className="mt-3 rounded-md border border-dashed border-gray-300 px-3 py-2">
                        <p className="text-xs font-medium text-muted-foreground">Suggested action · requires engineer review</p>
                        <p className="mt-0.5 text-sm text-foreground">{alert.recommended_action}</p>
                      </div>
                    )}

                    {alert.status === "active" && (
                      <div className="mt-4 flex flex-wrap gap-2">
                        <Button size="sm" variant="outline" disabled={pending} onClick={() => updateMutation.mutate({ id: alert.id, data: { status: "acknowledged" } })}>
                          Acknowledge
                        </Button>
                        <Button size="sm" variant="outline" disabled={pending} onClick={() => updateMutation.mutate({ id: alert.id, data: { status: "investigating" } })}>
                          Investigate
                        </Button>
                        <Button size="sm" variant="ghost" className="text-muted-foreground" disabled={pending} onClick={() => updateMutation.mutate({ id: alert.id, data: { status: "false_alarm" } })}>
                          Mark false alarm
                        </Button>
                      </div>
                    )}
                    {alert.status === "investigating" && (
                      <div className="mt-4 flex gap-2">
                        <Button size="sm" disabled={pending} onClick={() => updateMutation.mutate({ id: alert.id, data: { status: "resolved", resolved_at: new Date().toISOString() } })}>
                          <CheckCircle className="h-3.5 w-3.5" /> Resolve
                        </Button>
                      </div>
                    )}
                  </div>
                </article>
              );
            })}
          </>
        )}
      </div>
    </div>
  );
}
