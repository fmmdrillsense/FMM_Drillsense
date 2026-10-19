import db from "@/lib/db";
import { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Plus, Search, MoreVertical, Pencil, Trash2, Drill } from "lucide-react";
import { cn } from "@/lib/utils";
import WellForm from "@/components/wells/WellForm";
import PageHeader from "@/components/layout/PageHeader";
import { WELL_STATUS, RISK_STYLE } from "@/lib/operationalStatus";

const toNumber = (value) => (value === null || value === undefined || value === "" || !Number.isFinite(Number(value)) ? null : Number(value));

export default function Wells() {
  const [showForm, setShowForm] = useState(false);
  const [editingWell, setEditingWell] = useState(null);
  const [search, setSearch] = useState("");
  const [searchParams] = useSearchParams();
  const highlightedId = searchParams.get("id");
  const queryClient = useQueryClient();

  const { data: wells = [], isLoading, isError, error } = useQuery({
    queryKey: ["wells"],
    queryFn: () => db.entities.Well.list("-created_date", 100),
  });

  const createMutation = useMutation({
    mutationFn: (data) => db.entities.Well.create(data),
    onSuccess: () => { queryClient.invalidateQueries({ queryKey: ["wells"] }); setShowForm(false); },
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, data }) => db.entities.Well.update(id, data),
    onSuccess: () => { queryClient.invalidateQueries({ queryKey: ["wells"] }); setEditingWell(null); setShowForm(false); },
  });

  const deleteMutation = useMutation({
    mutationFn: (id) => db.entities.Well.delete(id),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["wells"] }),
  });

  useEffect(() => {
    if (!highlightedId || isLoading) return;
    document.getElementById(`well-${highlightedId}`)?.scrollIntoView({ block: "center" });
  }, [highlightedId, isLoading]);

  const term = search.toLowerCase();
  const filteredWells = wells.filter((w) =>
    w.name?.toLowerCase().includes(term) ||
    w.field?.toLowerCase().includes(term) ||
    w.operator?.toLowerCase().includes(term)
  );

  const handleSubmit = (data) => {
    if (editingWell) updateMutation.mutate({ id: editingWell.id, data });
    else createMutation.mutate(data);
  };

  const confirmDelete = (well) => {
    if (window.confirm(`Delete well "${well.name}"? This removes the well record for your organization.`)) deleteMutation.mutate(well.id);
  };

  const mutationError = createMutation.error || updateMutation.error || deleteMutation.error;

  return (
    <div className="mx-auto w-full max-w-[1600px] space-y-6">
      <PageHeader
        title="Wells"
        description="Well records for your organization: status, depth, mud weight and assessed risk."
        actions={
          <Button onClick={() => { setEditingWell(null); setShowForm(true); }}>
            <Plus className="h-4 w-4" /> Add well
          </Button>
        }
      />

      {showForm && (
        <WellForm
          well={editingWell}
          onSubmit={handleSubmit}
          onCancel={() => { setShowForm(false); setEditingWell(null); }}
        />
      )}

      {mutationError && (
        <div role="alert" className="rounded-md border border-critical/30 bg-critical/5 px-4 py-3 text-sm text-critical">
          {mutationError.message || "The change could not be saved."}
        </div>
      )}

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative w-full sm:w-80">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
          <Input aria-label="Search wells" placeholder="Search by name, field or operator" className="pl-9" value={search} onChange={(e) => setSearch(e.target.value)} />
        </div>
        {!isLoading && !isError && <p className="text-sm text-muted-foreground">{filteredWells.length} of {wells.length} wells</p>}
      </div>

      <div className="overflow-hidden rounded-lg border border-border bg-card">
        <div className="overflow-x-auto">
          <Table className="min-w-[760px]">
            <TableHeader>
              <TableRow className="bg-secondary hover:bg-secondary">
                <TableHead className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Well</TableHead>
                <TableHead className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Field</TableHead>
                <TableHead className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Status</TableHead>
                <TableHead className="text-right text-xs font-semibold uppercase tracking-wide text-muted-foreground">Current / target depth</TableHead>
                <TableHead className="text-right text-xs font-semibold uppercase tracking-wide text-muted-foreground">Mud weight</TableHead>
                <TableHead className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Risk</TableHead>
                <TableHead className="w-12"><span className="sr-only">Actions</span></TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {isLoading ? (
                <TableRow><TableCell colSpan={7} className="py-12 text-center text-sm text-muted-foreground">Loading wells…</TableCell></TableRow>
              ) : isError ? (
                <TableRow><TableCell colSpan={7} className="py-12 text-center text-sm text-critical">Wells could not be loaded: {error?.message || "unknown error"}</TableCell></TableRow>
              ) : filteredWells.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={7} className="py-12 text-center">
                    <Drill className="mx-auto mb-2 h-6 w-6 text-gray-400" aria-hidden="true" />
                    <p className="text-sm font-medium text-foreground">{wells.length ? "No wells match your search" : "No wells on record"}</p>
                    {!wells.length && <p className="mt-1 text-sm text-muted-foreground">Use “Add well” to create the first record.</p>}
                  </TableCell>
                </TableRow>
              ) : (
                filteredWells.map((well) => {
                  const status = WELL_STATUS[well.status] || { label: well.status || "Unknown", dot: "bg-gray-400" };
                  const current = toNumber(well.current_depth_ft);
                  const target = toNumber(well.target_depth_ft);
                  const mudWeight = toNumber(well.mud_weight_ppg);
                  return (
                    <TableRow key={well.id} id={`well-${well.id}`} className={cn(highlightedId === String(well.id) && "bg-accent hover:bg-accent")}>
                      <TableCell>
                        <p className="text-sm font-medium text-foreground">{well.name}</p>
                        {(well.rig_name || well.operator) && <p className="text-xs text-muted-foreground">{[well.rig_name, well.operator].filter(Boolean).join(" · ")}</p>}
                      </TableCell>
                      <TableCell className="text-sm text-foreground">{well.field || <span className="text-muted-foreground">—</span>}</TableCell>
                      <TableCell>
                        <span className="inline-flex items-center gap-1.5 text-sm text-foreground">
                          <span className={cn("h-1.5 w-1.5 rounded-full", status.dot)} aria-hidden="true" /> {status.label}
                        </span>
                      </TableCell>
                      <TableCell className="text-right font-mono text-sm">
                        {current != null ? current.toLocaleString() : <span className="text-muted-foreground">—</span>}
                        <span className="text-muted-foreground"> / </span>
                        {target != null ? target.toLocaleString() : <span className="text-muted-foreground">—</span>}
                        <span className="ml-1 text-xs text-muted-foreground">ft</span>
                      </TableCell>
                      <TableCell className="text-right font-mono text-sm">
                        {mudWeight != null ? <>{mudWeight}<span className="ml-1 text-xs text-muted-foreground">ppg</span></> : <span className="text-muted-foreground">Not set</span>}
                      </TableCell>
                      <TableCell>
                        {well.risk_level ? (
                          <span className={cn("rounded-md border px-2 py-0.5 text-xs font-medium capitalize", RISK_STYLE[well.risk_level] || "border-border")}>{well.risk_level}</span>
                        ) : (
                          <span className="text-xs text-muted-foreground">Not assessed</span>
                        )}
                      </TableCell>
                      <TableCell>
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <Button variant="ghost" size="icon" className="h-8 w-8" aria-label={`Actions for ${well.name}`}><MoreVertical className="h-4 w-4" /></Button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end">
                            <DropdownMenuItem onClick={() => { setEditingWell(well); setShowForm(true); }}>
                              <Pencil className="mr-2 h-4 w-4" /> Edit
                            </DropdownMenuItem>
                            <DropdownMenuItem className="text-critical" onClick={() => confirmDelete(well)}>
                              <Trash2 className="mr-2 h-4 w-4" /> Delete
                            </DropdownMenuItem>
                          </DropdownMenuContent>
                        </DropdownMenu>
                      </TableCell>
                    </TableRow>
                  );
                })
              )}
            </TableBody>
          </Table>
        </div>
      </div>
    </div>
  );
}
