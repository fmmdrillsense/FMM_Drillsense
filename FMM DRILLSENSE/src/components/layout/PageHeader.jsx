import { cn } from "@/lib/utils";

export default function PageHeader({ title, description, eyebrow, actions, children, className }) {
  return (
    <header className={cn("app-page-heading", className)}>
      <div className="min-w-0">
        {eyebrow && <p className="app-page-eyebrow">{eyebrow}</p>}
        <h1 className="app-page-title">{title}</h1>
        {description && <p className="app-page-description">{description}</p>}
        {children}
      </div>
      {actions && <div className="app-page-actions">{actions}</div>}
    </header>
  );
}
