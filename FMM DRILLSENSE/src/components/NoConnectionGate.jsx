import { WifiOff, Plug } from "lucide-react";
import { Link } from "react-router-dom";
import { useLiveData } from "@/lib/LiveDataContext";

export default function NoConnectionGate({ children }) {
  const { isConnected, isLive } = useLiveData();

  if (!isConnected || !isLive) {
    return (
      <div className="mx-auto flex min-h-[60vh] max-w-lg flex-col items-center justify-center px-4 text-center">
        <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-md border border-border bg-secondary">
          <WifiOff className="h-5 w-5 text-gray-500" aria-hidden="true" />
        </div>
        <h2 className="text-lg font-semibold text-foreground">{isConnected ? "Source connected, no live measurements" : "No live data source"}</h2>
        <p className="mt-2 text-sm text-muted-foreground">
          {isConnected
            ? "The connected source is not returning measurements. Start or select an active simulation in Live Monitor."
            : "This page works from live measurements. Connect a drilling data source to continue."}
        </p>
        <Link
          to="/monitor"
          className="mt-6 inline-flex h-9 items-center gap-2 rounded-md bg-primary px-4 text-sm font-medium text-primary-foreground hover:bg-primary-hover"
        >
          <Plug className="h-4 w-4" aria-hidden="true" />
          {isConnected ? "Go to Live Monitor" : "Connect data source"}
        </Link>
      </div>
    );
  }

  return children;
}
