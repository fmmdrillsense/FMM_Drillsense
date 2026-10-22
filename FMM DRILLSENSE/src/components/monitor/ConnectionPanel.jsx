import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import {
  Eye, EyeOff, Plug, Unplug, ExternalLink, CheckCircle,
  AlertCircle, Loader2, Key, Globe, Wifi, Info, AlertTriangle,
  ChevronDown, ChevronUp, Lock
} from "lucide-react";
import { cn } from "@/lib/utils";
import { testOpenLabConnection } from "@/lib/openlab";
import { testConnector } from "@/lib/connector";

// ─── Data source catalogue ────────────────────────────────────────────────────
const PRESET_SOURCES = [
  {
    id: "openlab",
    category: "Simulators",
    name: "OpenLab",
    subtitle: "live.openlab.app",
    url: "https://live.openlab.app",
    description: "NORCE OpenLab web drilling simulator. Real-time wellbore, hydraulics, and formation data from a physics-based simulator used by major operators and universities worldwide.",
    icon: "🔬",
    authType: "token",
    keyLabel: "OpenLab API Key",
    keyPlaceholder: "Paste your OpenLab API key (64-char hex)",
    requiresUsername: true,
    usernameLabel: "OpenLab Account Email",
    usernamePlaceholder: "you@company.com",
    serverRequired: false,
    badge: "Most Popular",
    badgeColor: "bg-primary/20 text-primary border-primary/30",
    steps: [
      "Sign in at live.openlab.app (Google or Microsoft)",
      "Open Profile → Generate Python Login Script — copy the apikey value (64-char hex)",
      "Enter the email tied to that OpenLab account AND the API key below",
      "Start a well configuration / simulation in OpenLab so live data is available",
      "Click Test Connection",
    ],
  },
  {
    id: "landmark_edr",
    category: "RTOC / EDR Platforms",
    name: "Halliburton Landmark EDR",
    subtitle: "Well Data Hub / EDR API",
    url: "",
    description: "Connect to Halliburton Landmark's Engineering Data Repository (EDR) for real-time drilling parameters, mud logging, and MWD/LWD data streams.",
    icon: "🏭",
    authType: "apikey",
    keyLabel: "EDR API Key",
    keyPlaceholder: "EDR API key or Bearer token",
    serverRequired: true,
    serverPlaceholder: "https://your-edr-instance.halliburton.com/api/v1",
    steps: [
      "Obtain EDR API credentials from your Halliburton account manager",
      "Enter your EDR server endpoint URL",
      "Paste your API key and test the connection",
    ],
  },
  {
    id: "schlumberger_rtoc",
    category: "RTOC / EDR Platforms",
    name: "SLB (Schlumberger) RTOC",
    subtitle: "Real-Time Operations Center API",
    url: "",
    description: "Integrate with SLB's Real-Time Operations Center platform for live drilling, completions, and production surveillance data.",
    icon: "🛢️",
    authType: "apikey",
    keyLabel: "RTOC API Key",
    keyPlaceholder: "SLB RTOC Bearer token",
    serverRequired: true,
    serverPlaceholder: "https://rtoc.slb.com/api/v2",
    steps: [
      "Request API access from your SLB account representative",
      "Enter your RTOC endpoint URL",
      "Provide your authentication token and test",
    ],
  },
  {
    id: "wft_rtds",
    category: "RTOC / EDR Platforms",
    name: "Weatherford RTDS",
    subtitle: "Real-Time Data Services",
    url: "",
    description: "Connect to Weatherford's Real-Time Data Services platform for drilling parameter telemetry, wellbore surveys, and automated anomaly flags.",
    icon: "⚡",
    authType: "apikey",
    keyLabel: "RTDS API Token",
    keyPlaceholder: "Weatherford RTDS API token",
    serverRequired: true,
    serverPlaceholder: "https://rtds.weatherford.com/api",
    steps: [
      "Get API credentials from your Weatherford data services team",
      "Enter the RTDS endpoint URL",
      "Test the connection with your token",
    ],
  },
  {
    id: "baker_inteq",
    category: "RTOC / EDR Platforms",
    name: "Baker Hughes InteQ / BEACON",
    subtitle: "BEACON Remote Operations",
    url: "",
    description: "Interface with Baker Hughes BEACON remote operations center for real-time MWD, LWD, and directional drilling telemetry.",
    icon: "📡",
    authType: "apikey",
    keyLabel: "BEACON API Key",
    keyPlaceholder: "BEACON platform API key",
    serverRequired: true,
    serverPlaceholder: "https://beacon.bhge.com/api/v1",
    steps: [
      "Contact Baker Hughes digital solutions for API access",
      "Enter your BEACON endpoint",
      "Authenticate with your API key",
    ],
  },
  {
    id: "witsml",
    category: "Open Standards",
    name: "WITSML Server",
    subtitle: "v1.4.1 / v2.0 standard",
    url: "",
    description: "Connect to any WITSML-compliant server (Wellsite Information Transfer Standard Markup Language). Supported by all major drilling software vendors — Energistics standard.",
    icon: "🔗",
    authType: "basic",
    keyLabel: "Username:Password or API Token",
    keyPlaceholder: "token or base64 Basic auth",
    serverRequired: true,
    serverPlaceholder: "https://your-witsml-server.com/WMLS",
    steps: [
      "Get your WITSML server URL from your data management team",
      "Provide Basic Auth credentials or an API token",
      "Test the WMLS endpoint — DrillSense maps WITSML objects to its parameter schema automatically",
    ],
  },
  {
    id: "osdu",
    category: "Open Standards",
    name: "OSDU Data Platform",
    subtitle: "Open Subsurface Data Universe",
    url: "",
    description: "Connect to an OSDU-compliant cloud data platform (Azure, AWS, GCP). Major operators including Shell, BP, Chevron, and Equinor use OSDU as their subsurface data backbone.",
    icon: "☁️",
    authType: "oauth",
    keyLabel: "OSDU Bearer Token",
    keyPlaceholder: "OSDU OAuth2 access token",
    serverRequired: true,
    serverPlaceholder: "https://your-tenant.energy.azure.com",
    steps: [
      "Obtain an OAuth2 access token from your OSDU tenant identity provider",
      "Enter your OSDU data platform base URL",
      "Test the connection — DrillSense uses OSDU Well Delivery & Wellbore schemas",
    ],
  },
  {
    id: "ods",
    category: "Open Standards",
    name: "ODS / POSC Caesar",
    subtitle: "Operational Data Store",
    url: "",
    description: "Connect to an ODS-compliant operational data store following the POSC Caesar Association model for drilling and production data.",
    icon: "🗄️",
    authType: "apikey",
    keyLabel: "ODS API Key",
    keyPlaceholder: "ODS authentication token",
    serverRequired: true,
    serverPlaceholder: "https://ods.yourcompany.com/api",
    steps: [
      "Contact your data management team for ODS API credentials",
      "Enter your ODS endpoint URL",
      "Provide your authentication token",
    ],
  },
  {
    id: "pason",
    category: "Mud Logging / Surface Systems",
    name: "Pason EDR",
    subtitle: "Pason Systems drilling data",
    url: "",
    description: "Connect to Pason's Electronic Drilling Recorder (EDR) data feed — the most widely deployed surface data acquisition system in North America.",
    icon: "📊",
    authType: "apikey",
    keyLabel: "Pason API Key",
    keyPlaceholder: "Pason data API key",
    serverRequired: true,
    serverPlaceholder: "https://data.pason.com/api/v1",
    steps: [
      "Log in to pason.com and navigate to API Access",
      "Generate an API key for your well/rig",
      "Enter the Pason API endpoint and your key",
    ],
  },
  {
    id: "datalink",
    category: "Mud Logging / Surface Systems",
    name: "National Oilwell Varco CTES / WellData",
    subtitle: "NOV WellData live feed",
    url: "",
    description: "Stream real-time drilling data from NOV's WellData platform, used globally for real-time torque & drag, hydraulics, and drilling performance monitoring.",
    icon: "🔧",
    authType: "apikey",
    keyLabel: "WellData API Token",
    keyPlaceholder: "NOV WellData API token",
    serverRequired: true,
    serverPlaceholder: "https://welldata.nov.com/api",
    steps: [
      "Obtain API access from your NOV account manager",
      "Enter your WellData endpoint URL",
      "Authenticate with your API token",
    ],
  },
  {
    id: "rig_connect",
    category: "Edge / IoT Gateways",
    name: "Rig Edge Gateway (OPC-UA / MQTT)",
    subtitle: "Direct rig floor connection",
    url: "",
    description: "Connect directly to a rig floor edge gateway that exposes drilling sensor data over OPC-UA or MQTT. Supports Sensia, Cortex, Pi OSIsoft, Seeq, and similar edge platforms.",
    icon: "🏗️",
    authType: "apikey",
    keyLabel: "Edge Gateway Token / Client Secret",
    keyPlaceholder: "Gateway authentication token",
    serverRequired: true,
    serverPlaceholder: "https://edge-gateway.rig.local:4840/api",
    steps: [
      "Ensure the edge gateway has a REST/HTTP bridge enabled (many use Node-RED or similar)",
      "Enter the gateway REST endpoint URL",
      "Provide the authentication token configured on the gateway",
    ],
  },
  {
    id: "osipi",
    category: "Historian / Process Data",
    name: "OSIsoft PI / AVEVA PI",
    subtitle: "PI Web API",
    url: "",
    description: "Pull live or buffered drilling tag data from an OSIsoft PI (now AVEVA PI) historian via PI Web API. The most widely used process historian in oil & gas.",
    icon: "📈",
    authType: "basic",
    keyLabel: "PI Web API Username:Password",
    keyPlaceholder: "domain\\username:password (Base64)",
    serverRequired: true,
    serverPlaceholder: "https://your-pi-server.com/piwebapi",
    steps: [
      "Enable PI Web API on your PI server and get the base URL",
      "Provide Windows credentials with Read access to drilling tags",
      "DrillSense will map PI tags to its parameter schema using tag name conventions",
    ],
  },
  {
    id: "custom",
    category: "Custom",
    name: "Custom REST API",
    subtitle: "Any JSON drilling data source",
    url: "",
    description: "Connect to any custom REST API that returns drilling parameters as JSON. DrillSense will attempt to auto-map fields using common naming conventions (rop, wob, rpm, spp, etc.).",
    icon: "⚙️",
    authType: "apikey",
    keyLabel: "API Key / Bearer Token (optional)",
    keyPlaceholder: "Bearer token or API key (leave blank if public)",
    serverRequired: true,
    serverPlaceholder: "https://your-drilling-system.com/api/live",
    steps: [
      "Enter the REST endpoint URL that returns live drilling data",
      "Optionally provide an API key or Bearer token",
      "Ensure the response JSON contains fields like: rop, wob, rpm, spp, flowIn, flowOut, gas, pitVolume, ecd, hookLoad, etc.",
      "DrillSense will auto-detect and map compatible fields",
    ],
  },
];

const CATEGORIES = [...new Set(PRESET_SOURCES.map(s => s.category))];

// How each catalogue entry sends its credential. The server-side connector builds the right header from this.
const connectorAuthType = (source) => (source?.authType === "basic" ? "basic" : source?.authType === "apikey" ? "apikey" : "bearer");

async function runConnectionTest(source, apiKey, url, username) {
  if (source.id === "openlab") {
    if (!apiKey?.trim()) return { ok: false, message: "Enter your OpenLab API key." };
    if (!username?.trim()) return { ok: false, message: "Enter your OpenLab account email. It is required to exchange your API key for an access token." };
    return await testOpenLabConnection(apiKey, username.trim(), url || "https://live.openlab.app");
  }
  if (!url?.trim()) return { ok: false, message: "Enter the server address (URL) of your data source." };
  // Tested on the server, exactly like live polling: browsers cannot call industrial servers directly (CORS), so a browser test always fails.
  return await testConnector({ sourceId: source.id, endpoint: url.trim(), apiKey: apiKey.trim(), username: username.trim(), authType: connectorAuthType(source) });
}

// ─── Connected state ──────────────────────────────────────────────────────────
function ConnectedState({ connection, onDisconnect }) {
  return (
    <div className={cn(
      "rounded-xl border p-5",
      connection.simRunning ? "border-success/30 bg-success/5" : "border-warning/30 bg-warning/5"
    )}>
      <div className="flex items-center justify-between flex-wrap gap-4">
        <div className="flex items-center gap-4">
          <div className="w-10 h-10 rounded-xl bg-secondary flex items-center justify-center text-xl">
            {connection.icon}
          </div>
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h3 className="text-sm font-bold text-foreground">{connection.sourceName}</h3>
              {connection.simRunning ? (
                <Badge className="bg-success/20 text-success border-success/30 text-[10px] flex items-center gap-1">
                  <Wifi className="w-2.5 h-2.5" /> LIVE DATA
                </Badge>
              ) : (
                <Badge className="bg-warning/20 text-warning border-warning/30 text-[10px] flex items-center gap-1">
                  <AlertTriangle className="w-2.5 h-2.5" /> CONNECTED — AWAITING DATA
                </Badge>
              )}
            </div>
            <p className="text-xs text-muted-foreground mt-0.5">{connection.url || connection.endpoint}</p>
            <p className="text-[10px] text-muted-foreground mt-0.5">
              Connected {new Date(connection.connectedAt).toLocaleTimeString()} • Key ••••{(connection.apiKey || "").slice(-4) || "—"}
            </p>
          </div>
        </div>
        <div className="flex gap-2">
          {connection.url && (
            <Button size="sm" variant="outline" className="h-8 text-xs gap-1.5"
              onClick={() => window.open(connection.url, "_blank")}>
              <ExternalLink className="w-3.5 h-3.5" /> Open Portal
            </Button>
          )}
          <Button size="sm" variant="outline"
            className="h-8 text-xs text-critical border-critical/30 hover:bg-critical/10 gap-1.5"
            onClick={onDisconnect}>
            <Unplug className="w-3.5 h-3.5" /> Disconnect
          </Button>
        </div>
      </div>
      {!connection.simRunning && (
        <div className="mt-3 p-3 rounded-lg bg-warning/10 border border-warning/20 flex items-start gap-2">
          <AlertTriangle className="w-4 h-4 text-warning flex-shrink-0 mt-0.5" />
          <p className="text-xs text-warning">
            <strong>No active data stream detected.</strong> Ensure your data source is actively publishing drilling parameters. DrillSense will begin displaying data automatically once the stream is active.
          </p>
        </div>
      )}
    </div>
  );
}

// ─── Main component ───────────────────────────────────────────────────────────
export default function ConnectionPanel({ onConnect, onDisconnect, connection }) {
  const [selectedSource, setSelectedSource] = useState("openlab");
  const [apiKey, setApiKey] = useState("");
  const [username, setUsername] = useState("");
  const [customUrl, setCustomUrl] = useState("");
  const [showKey, setShowKey] = useState(false);
  const [testing, setTesting] = useState(false);
  const [testResult, setTestResult] = useState(null);
  const [showAll, setShowAll] = useState(false);
  const [connecting, setConnecting] = useState(false);
  const [connectError, setConnectError] = useState("");

  const source = PRESET_SOURCES.find(s => s.id === selectedSource);

  const handleTest = async () => {
    setTesting(true);
    setTestResult(null);
    setConnectError("");
    const url = customUrl || source?.url || "";
    const result = await runConnectionTest(source, apiKey.trim(), url, username).catch(e => ({
      ok: false,
      message: e.message || "The connection test failed. Try again.",
    }));
    setTestResult(result);
    setTesting(false);
  };

  const handleConnect = async () => {
    if (!testResult?.ok || connecting) return;
    setConnecting(true);
    setConnectError("");
    try {
      await onConnect({
        sourceId: selectedSource,
        sourceName: source?.name || "Custom",
        apiKey: apiKey.trim(),
        username: username.trim(),
        authType: connectorAuthType(source),
        url: customUrl || source?.url || "",
        endpoint: customUrl || source?.url || "",
        icon: source?.icon || "⚙️",
        connectedAt: new Date().toISOString(),
        simRunning: testResult?.simRunning ?? true,
      });
    } catch (e) {
      // Connecting can still fail after a good test (key revoked, server went offline): show why instead of doing nothing.
      setConnectError(e?.message || "Could not connect. Run Test Connection again.");
      setTestResult(null);
    } finally {
      setConnecting(false);
    }
  };

  if (connection) return <ConnectedState connection={connection} onDisconnect={onDisconnect} />;

  // Group sources for display
  const visibleCategories = showAll ? CATEGORIES : ["Simulators"];

  return (
    <div className="rounded-xl border border-border bg-card">
      {/* Header */}
      <div className="flex items-center gap-3 px-5 py-4 border-b border-border">
        <Plug className="w-4 h-4 text-primary" />
        <div>
          <h2 className="text-sm font-bold text-foreground uppercase tracking-wider">Connect Live Data Source</h2>
          <p className="text-[11px] text-muted-foreground mt-0.5">
            Supports OpenLab, WITSML, OSDU, Pason, EDR platforms, PI Historian, OPC-UA gateways, and any REST API
          </p>
        </div>
        <Badge variant="outline" className="text-[10px] text-muted-foreground border-border ml-auto">
          OFFLINE
        </Badge>
      </div>

      <div className="p-5 space-y-5">
        {/* Source selector — grouped by category */}
        <div className="space-y-2">
          <Label className="text-xs text-muted-foreground">Data Source</Label>
          <div className="space-y-3">
            {visibleCategories.map(cat => (
              <div key={cat}>
                <p className="text-[10px] font-bold text-muted-foreground/60 uppercase tracking-widest mb-1.5">{cat}</p>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-1.5">
                  {PRESET_SOURCES.filter(s => s.category === cat).map(s => (
                    <button
                      key={s.id}
                      onClick={() => { setSelectedSource(s.id); setTestResult(null); setConnectError(""); setApiKey(""); setUsername(""); setCustomUrl(""); }}
                      className={cn(
                        "flex items-center gap-2.5 px-3 py-2.5 rounded-lg border text-left transition-all",
                        selectedSource === s.id
                          ? "border-primary/50 bg-primary/10 text-foreground"
                          : "border-border bg-secondary/30 text-muted-foreground hover:text-foreground hover:border-border/80 hover:bg-secondary/50"
                      )}
                    >
                      <span className="text-lg flex-shrink-0">{s.icon}</span>
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span className="text-xs font-semibold leading-none">{s.name}</span>
                          {s.badge && (
                            <span className={cn("text-[9px] font-bold px-1.5 py-0.5 rounded border", s.badgeColor)}>{s.badge}</span>
                          )}
                        </div>
                        <p className="text-[10px] text-muted-foreground/70 truncate mt-0.5">{s.subtitle}</p>
                      </div>
                    </button>
                  ))}
                </div>
              </div>
            ))}
          </div>
          <button
            onClick={() => setShowAll(v => !v)}
            className="flex items-center gap-1.5 text-xs text-primary hover:text-primary/80 mt-1"
          >
            {showAll ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
            {showAll ? "Show fewer sources" : `Show all ${PRESET_SOURCES.length} supported data sources`}
          </button>
        </div>

        {/* Selected source detail + auth */}
        {source && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {/* Left: description + steps */}
            <div className="space-y-3">
              <div className="p-3 rounded-lg bg-secondary/50 space-y-2">
                <div className="flex items-center gap-2">
                  <span className="text-lg">{source.icon}</span>
                  <div>
                    <p className="text-xs font-bold text-foreground">{source.name}</p>
                    <p className="text-[10px] text-muted-foreground">{source.subtitle}</p>
                  </div>
                </div>
                <p className="text-[11px] text-muted-foreground leading-relaxed">{source.description}</p>
                {source.url && (
                  <a href={source.url} target="_blank" rel="noopener noreferrer"
                    className="flex items-center gap-1 text-xs text-primary hover:underline">
                    <Globe className="w-3 h-3" />{source.url} ↗
                  </a>
                )}
              </div>
              <div className="p-3 rounded-lg bg-secondary/30 space-y-1.5 border border-border/50">
                <p className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider">Setup Steps</p>
                {source.steps.map((step, i) => (
                  <div key={i} className="flex gap-2">
                    <span className="text-[10px] font-bold text-primary/70 flex-shrink-0 w-3">{i + 1}.</span>
                    <p className="text-[10px] text-muted-foreground leading-relaxed">{step}</p>
                  </div>
                ))}
              </div>
            </div>

            {/* Right: auth fields + test */}
            <div className="space-y-4">
              {source.serverRequired && (
                <div className="space-y-1.5">
                  <Label className="text-xs text-muted-foreground flex items-center gap-1.5">
                    <Globe className="w-3 h-3" /> Server / API Endpoint URL
                  </Label>
                  <Input
                    value={customUrl}
                    onChange={e => { setCustomUrl(e.target.value); setTestResult(null); }}
                    placeholder={source.serverPlaceholder || "https://your-server.com/api"}
                    className="bg-secondary/50 font-mono text-xs"
                  />
                </div>
              )}

              {source.requiresUsername && (
                <div className="space-y-1.5">
                  <Label className="text-xs text-muted-foreground flex items-center gap-1.5">
                    <Globe className="w-3 h-3" /> {source.usernameLabel || "Account Email"}
                  </Label>
                  <Input
                    type="email"
                    value={username}
                    onChange={e => { setUsername(e.target.value); setTestResult(null); }}
                    placeholder={source.usernamePlaceholder || "you@company.com"}
                    className="bg-secondary/50 text-sm"
                  />
                </div>
              )}

              <div className="space-y-1.5">
                <Label className="text-xs text-muted-foreground flex items-center gap-1.5">
                  <Key className="w-3 h-3" /> {source.keyLabel}
                </Label>
                <div className="relative">
                  <Input
                    type={showKey ? "text" : "password"}
                    value={apiKey}
                    onChange={e => { setApiKey(e.target.value); setTestResult(null); }}
                    placeholder={source.keyPlaceholder}
                    className="bg-secondary/50 font-mono text-sm pr-10"
                  />
                  <button className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                    type="button" onClick={() => setShowKey(!showKey)}>
                    {showKey ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                  </button>
                </div>
              </div>

              <div className="flex items-start gap-2 p-3 rounded-lg bg-primary/5 border border-primary/20">
                <Lock className="w-3.5 h-3.5 text-primary flex-shrink-0 mt-0.5" />
                <p className="text-[11px] text-muted-foreground leading-relaxed">
                  <strong className="text-foreground">Credentials are never stored.</strong> Your API key is held in memory for this session only and is not persisted to any database.
                </p>
              </div>

              {connectError && (
                <div role="alert" className="flex items-start gap-2 p-3 rounded-lg bg-critical/10 border border-critical/20 text-critical">
                  <AlertCircle className="w-4 h-4 flex-shrink-0 mt-0.5" />
                  <span className="text-xs">{connectError}</span>
                </div>
              )}

              {testResult && (
                <div className={cn(
                  "flex items-start gap-2 p-3 rounded-lg",
                  testResult.ok
                    ? "bg-success/10 border border-success/20 text-success"
                    : "bg-critical/10 border border-critical/20 text-critical"
                )}>
                  {testResult.ok
                    ? <CheckCircle className="w-4 h-4 flex-shrink-0 mt-0.5" />
                    : <AlertCircle className="w-4 h-4 flex-shrink-0 mt-0.5" />}
                  <span className="text-xs">{testResult.message}</span>
                </div>
              )}

              <div className="flex gap-2">
                <Button variant="outline" className="flex-1 text-xs" onClick={handleTest}
                  disabled={testing || connecting || (source.serverRequired && !customUrl.trim() && selectedSource !== "openlab") || (selectedSource === "openlab" && (!apiKey.trim() || !username.trim()))}>
                  {testing
                    ? <><Loader2 className="w-3.5 h-3.5 mr-1.5 animate-spin" /> Testing...</>
                    : <><CheckCircle className="w-3.5 h-3.5 mr-1.5" /> Test Connection</>
                  }
                </Button>
                <Button className="flex-1 text-xs" onClick={handleConnect} disabled={!testResult?.ok || connecting}>
                  {connecting ? <><Loader2 className="w-3.5 h-3.5 mr-1.5 animate-spin" /> Connecting...</> : <><Plug className="w-3.5 h-3.5 mr-1.5" /> Connect</>}
                </Button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}