import { cn } from "@/lib/utils";

/** Consistent page heading used by every application page: light bar, large title, calm description. */
export default function PageHeader({ title, description, eyebrow, actions, children, className }) {
  return (
    <div className={cn("flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between", className)}>
      <div className="min-w-0">
        <span className="sea-bar mb-3" aria-hidden="true" />
        {eyebrow && <p className="mb-1 font-mono text-[11px] font-medium uppercase tracking-[0.18em] text-muted-foreground">{eyebrow}</p>}
        <h1 className="text-[1.75rem] font-semibold leading-tight tracking-tight text-foreground">{title}</h1>
        {description && <p className="mt-1.5 max-w-3xl text-sm leading-relaxed text-muted-foreground">{description}</p>}
        {children}
      </div>
      {actions && <div className="flex flex-shrink-0 flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}
