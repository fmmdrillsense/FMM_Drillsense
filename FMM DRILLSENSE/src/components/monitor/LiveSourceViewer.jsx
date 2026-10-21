import { useState, useRef } from "react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { ExternalLink, RefreshCw, Maximize2, Minimize2, Globe, AlertCircle } from "lucide-react";

export default function LiveSourceViewer({ connection }) {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [fullscreen, setFullscreen] = useState(false);
  const iframeRef = useRef(null);

  const handleLoad = () => { setLoading(false); setError(false); };
  const handleError = () => { setLoading(false); setError(true); };
  const handleRefresh = () => {
    setLoading(true); setError(false);
    if (iframeRef.current) iframeRef.current.setAttribute("src", iframeRef.current.getAttribute("src") || "");
  };

  const displayUrl = connection.url || connection.endpoint;

  return (
    <div className={`rounded-xl border border-border bg-card overflow-hidden flex flex-col ${fullscreen ? "fixed inset-4 z-50" : ""}`}>
      {/* Toolbar */}
      <div className="flex items-center gap-3 px-4 py-2.5 border-b border-border bg-secondary/30 flex-shrink-0">
        <div className="flex items-center gap-1.5">
          <div className="w-3 h-3 rounded-full bg-critical/70" />
          <div className="w-3 h-3 rounded-full bg-warning/70" />
          <div className="w-3 h-3 rounded-full bg-success/70" />
        </div>
        <div className="flex-1 flex items-center gap-2 bg-secondary rounded-md px-3 py-1">
          <Globe className="w-3 h-3 text-muted-foreground flex-shrink-0" />
          <span className="text-xs font-mono text-muted-foreground truncate">{displayUrl}</span>
        </div>
        <div className="flex items-center gap-1.5">
          <Badge className="bg-success/20 text-success border-success/30 text-[10px] flex-shrink-0">
            {connection.sourceName}
          </Badge>
          <Button size="icon" variant="ghost" className="h-7 w-7" onClick={handleRefresh}>
            <RefreshCw className="w-3.5 h-3.5" />
          </Button>
          <Button size="icon" variant="ghost" className="h-7 w-7"
            onClick={() => window.open(displayUrl, "_blank")}>
            <ExternalLink className="w-3.5 h-3.5" />
          </Button>
          <Button size="icon" variant="ghost" className="h-7 w-7"
            onClick={() => setFullscreen(!fullscreen)}>
            {fullscreen ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
          </Button>
        </div>
      </div>

      {/* iframe content */}
      <div className="relative flex-1" style={{ height: fullscreen ? "calc(100% - 44px)" : "480px" }}>
        {loading && (
          <div className="absolute inset-0 flex flex-col items-center justify-center bg-card z-10 gap-3">
            <div className="w-8 h-8 border-4 border-primary/20 border-t-primary rounded-full animate-spin" />
            <p className="text-xs text-muted-foreground">Loading {connection.sourceName}...</p>
          </div>
        )}
        {error && (
          <div className="absolute inset-0 flex flex-col items-center justify-center bg-card z-10 gap-3">
            <AlertCircle className="w-10 h-10 text-warning" />
            <div className="text-center">
              <p className="text-sm font-medium text-foreground">Cannot embed this source directly</p>
              <p className="text-xs text-muted-foreground mt-1">The site blocks iframe embedding (X-Frame-Options policy)</p>
              <p className="text-xs text-muted-foreground">Data is still being pulled via API. Open in new tab to view the dashboard.</p>
            </div>
            <Button size="sm" variant="outline" className="gap-1.5 text-xs mt-2"
              onClick={() => window.open(displayUrl, "_blank")}>
              <ExternalLink className="w-3.5 h-3.5" /> Open {connection.sourceName} →
            </Button>
          </div>
        )}
        {displayUrl && !error && (
          <iframe
            ref={iframeRef}
            src={displayUrl}
            className="w-full h-full border-0"
            onLoad={handleLoad}
            onError={handleError}
            title={`${connection.sourceName} Live View`}
            sandbox="allow-same-origin allow-scripts allow-forms allow-popups"
          />
        )}
        {!displayUrl && (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-2">
            <Globe className="w-8 h-8 text-muted-foreground/40" />
            <p className="text-sm text-muted-foreground">No URL configured for this source</p>
            <p className="text-xs text-muted-foreground">API data is still being processed</p>
          </div>
        )}
      </div>
    </div>
  );
}