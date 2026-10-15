const db = globalThis.__B44_DB__ || { auth:{ isAuthenticated: async()=>false, me: async()=>null }, entities:new Proxy({}, { get:()=>({ filter:async()=>[], get:async()=>null, create:async()=>({}), update:async()=>({}), delete:async()=>({}) }) }), integrations:{ Core:{ UploadFile:async()=>({ file_url:'' }) } } };

import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";

import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import {
  AlertTriangle, AlertOctagon, Info, ShieldAlert,
  CheckCircle, Eye, Clock, XCircle
} from "lucide-react";
import { cn } from "@/lib/utils";
import { format } from "date-fns";

const severityConfig = {
  info: { icon: Info, color: "text-primary", bg: "bg-primary/10", border: "border-primary/20" },
  warning: { icon: AlertTriangle, color: "text-warning", bg: "bg-warning/10", border: "border-warning/20" },
  critical: { icon: AlertOctagon, color: "text-critical", bg: "bg-critical/10", border: "border-critical/20" },
  emergency: { icon: ShieldAlert, color: "text-critical", bg: "bg-critical/20", border: "border-critical/40" },
};

const statusIcons = {
  active: Clock,
  acknowledged: Eye,
  investigating: AlertTriangle,
  resolved: CheckCircle,
  false_alarm: XCircle,
};

export default function Alerts() {
  const [statusFilter, setStatusFilter] = useState("active");
  const [severityFilter, setSeverityFilter] = useState("all");
  const queryClient = useQueryClient();

  const { data: alerts = [], isLoading } = useQuery({
    queryKey: ["alerts", statusFilter],
    queryFn: () => statusFilter === "all"
      ? db.entities.Alert.list("-created_date", 100)
      : db.entities.Alert.filter({ status: statusFilter }, "-created_date", 100),
    initialData: [],
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, data }) => db.entities.Alert.update(id, data),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["alerts"] }),
  });

  const filtered = severityFilter === "all"
    ? alerts
    : alerts.filter(a => a.severity === severityFilter);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-foreground tracking-tight">Alerts & Kick Detection</h1>
        <p className="text-sm text-muted-foreground mt-1">Monitor drilling alerts and AI-detected anomalies</p>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-center gap-4">
        <Tabs value={statusFilter} onValueChange={setStatusFilter}>
          <TabsList className="bg-secondary">
            <TabsTrigger value="active">Active</TabsTrigger>
            <TabsTrigger value="acknowledged">Acknowledged</TabsTrigger>
            <TabsTrigger value="investigating">Investigating</TabsTrigger>
            <TabsTrigger value="resolved">Resolved</TabsTrigger>
            <TabsTrigger value="all">All</TabsTrigger>
          </TabsList>
        </Tabs>
        <Select value={severityFilter} onValueChange={setSeverityFilter}>
          <SelectTrigger className="w-36 bg-secondary/50">
            <SelectValue placeholder="Severity" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Severity</SelectItem>
            <SelectItem value="emergency">Emergency</SelectItem>
            <SelectItem value="critical">Critical</SelectItem>
            <SelectItem value="warning">Warning</SelectItem>
            <SelectItem value="info">Info</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {/* Alert list */}
      <div className="space-y-3">
        {isLoading ? (
          <div className="text-center py-16 text-muted-foreground">Loading alerts...</div>
        ) : filtered.length === 0 ? (
          <div className="text-center py-16">
            <ShieldAlert className="w-10 h-10 mx-auto mb-3 text-muted-foreground/40" />
            <p className="text-sm text-muted-foreground">No alerts matching filters</p>
          </div>
        ) : (
          filtered.map(alert => {
            const config = severityConfig[alert.severity] || severityConfig.info;
            const Icon = config.icon;
            const StatusIcon = statusIcons[alert.status] || Clock;
            return (
              <div
                key={alert.id}
                className={cn(
                  "rounded-xl border p-5 transition-all",
                  config.bg, config.border,
                  alert.severity === "emergency" && "ring-1 ring-critical/30"
                )}
              >
                <div className="flex items-start gap-4">
                  <div className={cn("w-10 h-10 rounded-lg flex items-center justify-center flex-shrink-0", config.bg)}>
                    <Icon className={cn("w-5 h-5", config.color)} />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <h3 className="text-sm font-semibold text-foreground">{alert.title}</h3>
                        <p className="text-xs text-muted-foreground mt-0.5">{alert.well_name} — {alert.type?.replace(/_/g, " ")}</p>
                      </div>
                      <div className="flex items-center gap-2 flex-shrink-0">
                        <Badge variant="outline" className={cn("text-[10px]", config.color)}>{alert.severity}</Badge>
                        <Badge variant="secondary" className="text-[10px] flex items-center gap-1">
                          <StatusIcon className="w-3 h-3" />
                          {alert.status}
                        </Badge>
                      </div>
                    </div>

                    {alert.description && (
                      <p className="text-sm text-muted-foreground mt-2">{alert.description}</p>
                    )}

                    <div className="flex flex-wrap items-center gap-4 mt-3">
                      {alert.parameter && (
                        <span className="text-xs text-muted-foreground">
                          <strong>Parameter:</strong> {alert.parameter}
                        </span>
                      )}
                      {alert.actual_value != null && (
                        <span className="text-xs font-mono text-foreground">
                          Actual: {alert.actual_value} {alert.threshold_value != null && `/ Threshold: ${alert.threshold_value}`}
                        </span>
                      )}
                      {alert.ai_confidence && (
                        <span className="text-xs font-mono text-primary">AI Confidence: {alert.ai_confidence}%</span>
                      )}
                      {alert.created_date && (
                        <span className="text-xs text-muted-foreground">
                          {format(new Date(alert.created_date), "MMM d, HH:mm")}
                        </span>
                      )}
                    </div>

                    {alert.recommended_action && (
                      <div className="mt-3 p-2.5 rounded-lg bg-secondary/50 border border-border">
                        <span className="text-[10px] text-muted-foreground uppercase tracking-wider">Recommended Action</span>
                        <p className="text-xs text-foreground mt-0.5">{alert.recommended_action}</p>
                      </div>
                    )}

                    {/* Action buttons */}
                    {alert.status === "active" && (
                      <div className="flex gap-2 mt-3">
                        <Button size="sm" variant="outline" className="h-7 text-xs"
                          onClick={() => updateMutation.mutate({ id: alert.id, data: { status: "acknowledged" } })}>
                          Acknowledge
                        </Button>
                        <Button size="sm" variant="outline" className="h-7 text-xs"
                          onClick={() => updateMutation.mutate({ id: alert.id, data: { status: "investigating" } })}>
                          Investigate
                        </Button>
                        <Button size="sm" variant="outline" className="h-7 text-xs text-muted-foreground"
                          onClick={() => updateMutation.mutate({ id: alert.id, data: { status: "false_alarm" } })}>
                          False Alarm
                        </Button>
                      </div>
                    )}
                    {alert.status === "investigating" && (
                      <div className="flex gap-2 mt-3">
                        <Button size="sm" className="h-7 text-xs"
                          onClick={() => updateMutation.mutate({ id: alert.id, data: { status: "resolved", resolved_at: new Date().toISOString() } })}>
                          <CheckCircle className="w-3 h-3 mr-1" /> Resolve
                        </Button>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}