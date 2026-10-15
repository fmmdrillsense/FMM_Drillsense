import { WifiOff, Link2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Link } from "react-router-dom";
import { useLiveData } from "@/lib/LiveDataContext";

export default function NoConnectionGate({ children }) {
  const { isConnected, isLive } = useLiveData();

  if (!isConnected || !isLive) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[60vh] space-y-6">
        <div className="w-20 h-20 rounded-full bg-secondary flex items-center justify-center">
          <WifiOff className="w-9 h-9 text-muted-foreground" />
        </div>
        <div className="text-center space-y-2">
          <h2 className="text-xl font-bold text-foreground">No Live Data Connected</h2>
          <p className="text-sm text-muted-foreground max-w-sm">
            {isConnected && !isLive
              ? "A source is connected but no simulation is currently running. Start a simulation to populate this page."
              : "This page requires a live well API connection. Connect a data source to begin."}
          </p>
        </div>
        <Link to="/monitor">
          <Button className="gap-2">
            <Link2 className="w-4 h-4" />
            {isConnected ? "Go to Live Monitor" : "Connect Data Source"}
          </Button>
        </Link>
      </div>
    );
  }

  return children;
}