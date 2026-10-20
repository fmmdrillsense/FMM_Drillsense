import { ShieldCheck } from "lucide-react";
import PageHeader from "@/components/layout/PageHeader";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import OverviewTab from "@/components/admin/OverviewTab";
import OrganizationsTab from "@/components/admin/OrganizationsTab";
import UsersTab from "@/components/admin/UsersTab";
import LeadsTab from "@/components/admin/LeadsTab";
import AuditTab from "@/components/admin/AuditTab";

/** FMM DrillSense owner console: revenue, customers, users, leads and audit trail across every tenant. */
export default function AdminConsole() {
  return (
    <div className="page">
      <PageHeader
        title="Platform administration"
        description="Revenue, customers and sales pipeline across every organization. Visible only to FMM DrillSense platform administrators."
        actions={<span className="inline-flex items-center gap-1.5 rounded-md border border-border bg-secondary px-2.5 py-1 text-xs font-medium"><ShieldCheck className="h-3.5 w-3.5 text-primary" aria-hidden="true" /> Owner access</span>}
      />
      <Tabs defaultValue="overview" className="space-y-4">
        <TabsList>
          <TabsTrigger value="overview">Overview</TabsTrigger>
          <TabsTrigger value="organizations">Organizations</TabsTrigger>
          <TabsTrigger value="users">Users</TabsTrigger>
          <TabsTrigger value="leads">Leads</TabsTrigger>
          <TabsTrigger value="audit">Audit</TabsTrigger>
        </TabsList>
        <TabsContent value="overview"><OverviewTab /></TabsContent>
        <TabsContent value="organizations"><OrganizationsTab /></TabsContent>
        <TabsContent value="users"><UsersTab /></TabsContent>
        <TabsContent value="leads"><LeadsTab /></TabsContent>
        <TabsContent value="audit"><AuditTab /></TabsContent>
      </Tabs>
    </div>
  );
}
