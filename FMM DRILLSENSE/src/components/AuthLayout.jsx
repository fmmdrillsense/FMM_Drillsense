import { Activity } from "lucide-react";

export default function AuthLayout({ icon: Icon, title, subtitle, footer, children }) {
  return (
    <div className="flex min-h-screen flex-col bg-secondary/60">
      <header className="flex h-14 items-center border-b border-border bg-white px-4 sm:px-6">
        <div className="flex items-center gap-2.5">
          <div className="flex h-8 w-8 items-center justify-center rounded-md bg-primary text-primary-foreground">
            <Activity className="h-4 w-4" aria-hidden="true" />
          </div>
          <div className="leading-tight">
            <p className="text-sm font-semibold text-foreground">FMM DrillSense</p>
            <p className="text-xs text-muted-foreground">Drilling operations platform</p>
          </div>
        </div>
      </header>
      <main className="flex flex-1 items-center justify-center px-4 py-10">
        <div className="w-full max-w-md">
          <div className="rounded-lg border border-border bg-white p-6 sm:p-8">
            <div className="mb-6">
              {Icon && (
                <div className="mb-4 flex h-10 w-10 items-center justify-center rounded-md border border-border bg-secondary">
                  <Icon className="h-5 w-5 text-foreground" aria-hidden="true" />
                </div>
              )}
              <h1 className="text-2xl font-semibold tracking-tight text-foreground">{title}</h1>
              {subtitle && <p className="mt-1 text-sm text-muted-foreground">{subtitle}</p>}
            </div>
            {children}
          </div>
          {footer && <p className="mt-6 text-center text-sm text-muted-foreground">{footer}</p>}
        </div>
      </main>
    </div>
  );
}
