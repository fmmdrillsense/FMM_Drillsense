import db from "@/lib/db";
import { useEffect, useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Activity, AlertTriangle, CheckCircle, Clock, ShieldAlert } from "lucide-react";
import { format } from "date-fns";
import NoConnectionGate from "@/components/NoConnectionGate";
import PageHeader from "@/components/layout/PageHeader";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import { cn } from "@/lib/utils";
import { useLiveData } from "@/lib/LiveDataContext";

const STEPS = [
  ["Alert drilling supervisor and company man", true], ["Stop rotary and pick up off bottom", true],
  ["Perform flow check for at least 3 minutes", true], ["If flow is confirmed, shut in the well", true],
  ["Close annular preventer or pipe rams", true], ["Shut in pumps and record SIDPP and SICP", true],
  ["Record shut-in time, bit depth, and hole depth", false], ["Record mud weight in/out and pit gain", false],
  ["Notify company representative and well-control supervisor", false], ["Complete the well-control report", false],
];

function Stat({ label, value, unit }) { return <div className="rounded-lg border border-border bg-secondary/20 p-3"><p className="text-[10px] uppercase tracking-wider text-muted-foreground">{label}</p><p className="mt-1 font-mono text-xl font-bold">{value == null ? "—" : Number(value).toFixed(1)} <span className="text-xs font-normal text-muted-foreground">{unit}</span></p></div>; }
function safeDate(value) { const date = value ? new Date(value) : null; return date && Number.isFinite(date.getTime()) ? date : null; }

export default function WellControl() {
  const { liveData, connection, isLive } = useLiveData();
  const [done, setDone] = useState({});
  const [startedAt] = useState(() => Date.now());
  const [now, setNow] = useState(() => Date.now());
  const { data: alerts = [] } = useQuery({ queryKey: ["alerts-active-well-control"], queryFn: () => db.entities.Alert.filter({ status: "active" }, "-created_date", 20), refetchInterval: 5000, initialData: [] });
  useEffect(() => { const id = setInterval(() => setNow(Date.now()), 1000); return () => clearInterval(id); }, []);
  const elapsed = Math.floor((now - startedAt) / 1000);
  const completed = Object.values(done).filter(Boolean).length;
  const critical = alerts.filter((a) => ["critical", "emergency"].includes(a.severity));
  const p = liveData || {};
  const progress = Math.round((completed / STEPS.length) * 100);
  const timer = useMemo(() => `${String(Math.floor(elapsed / 60)).padStart(2, "0")}:${String(elapsed % 60).padStart(2, "0")}`, [elapsed]);

  return <NoConnectionGate><div className="mx-auto w-full max-w-7xl space-y-6">
    <PageHeader title="Well Control Center" description="Connected operational context for qualified personnel. DrillSense is advisory only and does not replace approved well-control procedures." />
    <div className="rounded-xl border border-critical/30 bg-critical/5 p-5"><div className="flex flex-wrap items-center justify-between gap-4"><div className="flex items-center gap-3"><ShieldAlert className="h-7 w-7 text-critical" /><div><p className="font-semibold text-critical">Human approval required</p><p className="text-xs text-muted-foreground">{isLive ? `Live from ${connection?.sourceName || "connected source"}` : "No live source connected"}</p></div></div><div className="flex items-center gap-5 text-right"><div><p className="font-mono text-2xl font-bold text-critical">{timer}</p><p className="text-[10px] uppercase tracking-wider text-muted-foreground">Session</p></div><div><p className="font-mono text-2xl font-bold">{progress}%</p><p className="text-[10px] uppercase tracking-wider text-muted-foreground">Checklist</p></div></div></div></div>
    <section className="rounded-xl border border-border bg-card p-5"><div className="mb-4 flex items-center gap-2"><Activity className="h-4 w-4 text-primary" /><h2 className="font-semibold">Live well parameters</h2><Badge className="ml-auto" variant={isLive ? "default" : "outline"}>{isLive ? "LIVE" : "WAITING"}</Badge></div><div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6"><Stat label="Flow in" value={p.flowIn} unit="L/min" /><Stat label="Flow out" value={p.flowOut} unit="L/min" /><Stat label="SPP" value={p.spp} unit="bar" /><Stat label="ECD" value={p.ecd} unit="SG" /><Stat label="WOB" value={p.wob} unit="kN" /><Stat label="Torque" value={p.torque} unit="kN·m" /></div>{liveData && <p className="mt-4 border-t border-border pt-3 text-xs text-muted-foreground">Bit depth {Number.isFinite(p.bitDepth) ? p.bitDepth.toFixed(0) : "—"} m · Hole depth {Number.isFinite(p.holeDepth) ? p.holeDepth.toFixed(0) : "—"} m · Mud weight {Number.isFinite(p.mudWeightIn) ? p.mudWeightIn.toFixed(2) : "—"} SG · Updated {liveData.time || "—"}</p>}</section>
    <div className="grid gap-6 lg:grid-cols-[1.4fr_0.8fr]"><section className="rounded-xl border border-border bg-card"><div className="border-b border-border px-5 py-4"><h2 className="font-semibold">Emergency checklist</h2><p className="text-xs text-muted-foreground">Session-only checklist, not saved as an audit record. Follow the approved rig procedure.</p></div><div className="space-y-2 p-5">{STEPS.map(([text, required], i) => <label key={text} className={cn("flex cursor-pointer items-start gap-3 rounded-lg border p-3", done[i] ? "border-success/30 bg-success/5" : "border-border hover:bg-secondary/30")}><Checkbox checked={!!done[i]} onCheckedChange={(value) => setDone((prev) => ({ ...prev, [i]: !!value }))} /><span className={cn("text-sm", done[i] && "text-muted-foreground line-through")}>{text}{required && <Badge variant="outline" className="ml-2 text-[10px] text-critical">CRITICAL</Badge>}</span></label>)}</div></section><aside className="space-y-6"><section className="rounded-xl border border-border bg-card p-5"><div className="flex items-center gap-2"><AlertTriangle className="h-4 w-4 text-critical" /><h2 className="font-semibold">Active alerts</h2></div><p className="mt-2 text-3xl font-bold text-critical">{critical.length}</p><p className="text-xs text-muted-foreground">Critical or emergency alerts from the tenant-scoped system.</p>{critical.slice(0, 4).map((alert) => { const date = safeDate(alert.created_date); return <div key={alert.id} className="mt-3 rounded-lg border border-critical/20 bg-critical/5 p-3"><p className="text-sm font-medium">{alert.title}</p><p className="mt-1 text-xs text-muted-foreground">{alert.description || "No description"}</p>{date && <p className="mt-1 text-[10px] text-muted-foreground">{format(date, "MMM d, HH:mm:ss")}</p>}</div>; })}</section><section className="rounded-xl border border-border bg-card p-5"><div className="flex items-center gap-2"><Clock className="h-4 w-4 text-primary" /><h2 className="font-semibold">Decision record</h2></div><p className="mt-2 text-xs leading-relaxed text-muted-foreground">Persistence of this checklist, evidence, approvals, and outcome is not implemented yet.</p><div className="mt-4 flex items-center gap-2 text-sm font-medium"><CheckCircle className="h-4 w-4 text-success" /> {completed} of {STEPS.length} checked this session</div></section></aside></div>
  </div></NoConnectionGate>;
}
