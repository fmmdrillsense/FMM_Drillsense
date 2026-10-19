import { Link } from "react-router-dom";
import { ArrowLeft } from "lucide-react";
import "@/components/home/home.css";
import "@/components/auth.css";
import OffshoreRigElevation from "@/components/home/OffshoreRigElevation";
import DrillRigIcon from "@/components/DrillRigIcon";

// Shared shell for login, registration and password recovery.
// Dark night-sea background with the faded rig schematic; the form card stays white.
// Pages may still pass an `icon` prop; it is ignored because every screen now carries the rig mark.
export default function AuthLayout({ title, subtitle, footer, children }) {
  const BrandTag = title ? "p" : "h1";
  return (
    <div className="ds-auth">
      <div className="ds-auth__scene" aria-hidden="true">
        <OffshoreRigElevation backdrop />
      </div>
      <div className="ds-auth__shade" aria-hidden="true" />

      <header className="flex h-14 items-center px-4 sm:px-6">
        <Link to="/" className="ds-auth__back">
          <ArrowLeft aria-hidden="true" />
          Back to home
        </Link>
      </header>

      <main className="flex flex-1 items-center justify-center px-4 pb-14 pt-4">
        <div className="w-full max-w-md">
          <div className="ds-auth__card rounded-xl bg-white p-6 text-foreground sm:p-8">
            <div className="mb-7 flex flex-col items-center text-center">
              <div className="ds-auth__mark flex h-16 w-16 items-center justify-center rounded-xl">
                <DrillRigIcon className="h-12 w-12" />
              </div>
              <BrandTag className="mt-3 text-lg font-semibold tracking-tight text-foreground">FMM DrillSense</BrandTag>
              {title && <h1 className="mt-5 text-xl font-semibold tracking-tight text-foreground">{title}</h1>}
              {subtitle && <p className="mt-1 text-sm text-muted-foreground">{subtitle}</p>}
            </div>
            {children}
          </div>
          {footer && <p className="ds-auth__footer mt-6 text-center text-sm">{footer}</p>}
        </div>
      </main>
    </div>
  );
}
