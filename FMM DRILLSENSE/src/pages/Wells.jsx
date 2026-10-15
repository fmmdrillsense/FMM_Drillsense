const db = globalThis.__B44_DB__ || { auth:{ isAuthenticated: async()=>false, me: async()=>null }, entities:new Proxy({}, { get:()=>({ filter:async()=>[], get:async()=>null, create:async()=>({}), update:async()=>({}), delete:async()=>({}) }) }), integrations:{ Core:{ UploadFile:async()=>({ file_url:'' }) } } };

import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";

import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Plus, Search, MoreVertical, Pencil, Trash2, Drill, MapPin } from "lucide-react";
import { cn } from "@/lib/utils";
import WellForm from "@/components/wells/WellForm";

const statusColors = {
  drilling: "bg-success/20 text-success",
  tripping: "bg-primary/20 text-primary",
  casing: "bg-accent/20 text-accent",
  cementing: "bg-chart-4/20 text-chart-4",
  completed: "bg-muted text-muted-foreground",
  suspended: "bg-warning/20 text-warning",
  abandoned: "bg-critical/20 text-critical",
};

const riskColors = {
  low: "text-success",
  moderate: "text-warning",
  high: "text-critical",
  critical: "text-critical font-bold",
};

export default function Wells() {
  const [showForm, setShowForm] = useState(false);
  const [editingWell, setEditingWell] = useState(null);
  const [search, setSearch] = useState("");
  const queryClient = useQueryClient();

  const { data: wells = [], isLoading } = useQuery({
    queryKey: ["wells"],
    queryFn: () => db.entities.Well.list("-created_date", 100),
    initialData: [],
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

  const filteredWells = wells.filter(w =>
    w.name?.toLowerCase().includes(search.toLowerCase()) ||
    w.field?.toLowerCase().includes(search.toLowerCase()) ||
    w.operator?.toLowerCase().includes(search.toLowerCase())
  );

  const handleSubmit = (data) => {
    if (editingWell) {
      updateMutation.mutate({ id: editingWell.id, data });
    } else {
      createMutation.mutate(data);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-foreground tracking-tight">Wells</h1>
          <p className="text-sm text-muted-foreground mt-1">Manage and monitor all wells</p>
        </div>
        <Button onClick={() => { setEditingWell(null); setShowForm(true); }}>
          <Plus className="w-4 h-4 mr-2" /> Add Well
        </Button>
      </div>

      {showForm && (
        <WellForm
          well={editingWell}
          onSubmit={handleSubmit}
          onCancel={() => { setShowForm(false); setEditingWell(null); }}
        />
      )}

      {/* Search */}
      <div className="relative w-72">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
        <Input placeholder="Search wells..." className="pl-9 bg-secondary/50" value={search} onChange={e => setSearch(e.target.value)} />
      </div>

      {/* Table */}
      <div className="rounded-xl border border-border bg-card overflow-hidden">
        <Table>
          <TableHeader>
            <TableRow className="bg-muted/50">
              <TableHead className="text-xs">Well Name</TableHead>
              <TableHead className="text-xs">Field</TableHead>
              <TableHead className="text-xs">Status</TableHead>
              <TableHead className="text-xs">Depth</TableHead>
              <TableHead className="text-xs">Mud Wt</TableHead>
              <TableHead className="text-xs">Risk</TableHead>
              <TableHead className="text-xs w-10"></TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {isLoading ? (
              <TableRow><TableCell colSpan={7} className="text-center py-12 text-muted-foreground">Loading...</TableCell></TableRow>
            ) : filteredWells.length === 0 ? (
              <TableRow>
                <TableCell colSpan={7} className="text-center py-12">
                  <Drill className="w-8 h-8 mx-auto mb-2 text-muted-foreground/40" />
                  <p className="text-sm text-muted-foreground">No wells found</p>
                </TableCell>
              </TableRow>
            ) : (
              filteredWells.map(well => (
                <TableRow key={well.id} className="hover:bg-muted/30 transition-colors">
                  <TableCell>
                    <div className="flex items-center gap-2">
                      <Drill className="w-4 h-4 text-primary/60" />
                      <div>
                        <span className="text-sm font-medium text-foreground">{well.name}</span>
                        {well.rig_name && <p className="text-[11px] text-muted-foreground">{well.rig_name}</p>}
                      </div>
                    </div>
                  </TableCell>
                  <TableCell>
                    <div className="flex items-center gap-1">
                      <MapPin className="w-3 h-3 text-muted-foreground" />
                      <span className="text-sm">{well.field}</span>
                    </div>
                  </TableCell>
                  <TableCell>
                    <Badge className={cn("text-[10px]", statusColors[well.status])}>{well.status}</Badge>
                  </TableCell>
                  <TableCell className="font-mono text-sm">
                    {well.current_depth_ft?.toLocaleString() || "—"} / {well.target_depth_ft?.toLocaleString() || "—"} ft
                  </TableCell>
                  <TableCell className="font-mono text-sm">{well.mud_weight_ppg || "—"} ppg</TableCell>
                  <TableCell>
                    <span className={cn("text-xs font-medium capitalize", riskColors[well.risk_level] || "text-muted-foreground")}>
                      {well.risk_level || "low"}
                    </span>
                  </TableCell>
                  <TableCell>
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <Button variant="ghost" size="icon" className="h-8 w-8"><MoreVertical className="w-4 h-4" /></Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end">
                        <DropdownMenuItem onClick={() => { setEditingWell(well); setShowForm(true); }}>
                          <Pencil className="w-4 h-4 mr-2" /> Edit
                        </DropdownMenuItem>
                        <DropdownMenuItem className="text-critical" onClick={() => deleteMutation.mutate(well.id)}>
                          <Trash2 className="w-4 h-4 mr-2" /> Delete
                        </DropdownMenuItem>
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}