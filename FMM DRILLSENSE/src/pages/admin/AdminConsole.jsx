import PageHeader from "@/components/layout/PageHeader";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import OverviewTab from "@/components/admin/OverviewTab";
import OrganizationsTab from "@/components/admin/OrganizationsTab";
import AccessLogTab from "@/components/admin/AccessLogTab";
import PaymentsTab from "@/components/admin/PaymentsTab";
import UsersTab from "@/components/admin/UsersTab";
import LeadsTab from "@/components/admin/LeadsTab";
import AuditTab from "@/components/admin/AuditTab";
import AccessLogTab from "@/components/admin/AccessLogTab";

/** FMM DrillSense admin platform: companies, payments, sign-ins, users, leads and the audit trail across every tenant. */
export default function AdminConsole() {
  return (
    <div className="page">
      <PageHeader title="Admin dashboard" description="Every company using FMM DrillSense, their payments, plans and sign-ins. Only the platform administrator can open this site." />
      <Tabs defaultValue="overview" className="space-y-4">
        <TabsList className="flex h-auto flex-wrap justify-start">
          <TabsTrigger value="overview">Overview</TabsTrigger>
          <TabsTrigger value="companies">Companies</TabsTrigger>
          <TabsTrigger value="payments">Payments</TabsTrigger>
          <TabsTrigger value="access">Sign-ins</TabsTrigger>
          <TabsTrigger value="users">Users</TabsTrigger>
          <TabsTrigger value="leads">Leads</TabsTrigger>
          <TabsTrigger value="access">Access log</TabsTrigger>
          <TabsTrigger value="audit">Audit</TabsTrigger>
        </TabsList>
        <TabsContent value="overview"><OverviewTab /></TabsContent>
        <TabsContent value="companies"><OrganizationsTab /></TabsContent>
        <TabsContent value="payments"><PaymentsTab /></TabsContent>
        <TabsContent value="access"><AccessLogTab /></TabsContent>
        <TabsContent value="users"><UsersTab /></TabsContent>
        <TabsContent value="leads"><LeadsTab /></TabsContent>
        <TabsContent value="access"><AccessLogTab /></TabsContent>
        <TabsContent value="audit"><AuditTab /></TabsContent>
      </Tabs>
    </div>
  );
}
