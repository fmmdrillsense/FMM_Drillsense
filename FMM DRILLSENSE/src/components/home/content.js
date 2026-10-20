import { MonitorDot, ShieldAlert, ShieldCheck, BarChart3, GitBranch, Bot } from "lucide-react";

// Capability copy is derived from the modules that exist in the application
// (see components/layout/navigation.js and pages/PlatformGuide.jsx).
// Keep it in sync with the product; do not describe features that are not built.
export const CAPABILITIES = [
  {
    id: "monitoring",
    name: "Drilling operations monitoring",
    module: "Live Monitor",
    icon: MonitorDot,
    summary: "Stream drilling channels from a connected OpenLab simulation and follow them as gauges and trend charts.",
    points: [
      "Overview, All Gauges and Trend Charts views",
      "Status bar from Offline through Normal, Caution and Kick Risk",
      "Flow difference, pit gain and gas watched as kick indicators",
    ],
  },
  {
    id: "risk",
    name: "Operational risk awareness",
    module: "Alerts · AI Risk Center",
    icon: ShieldAlert,
    summary: "Risk scoring across six drilling hazard categories, with alerts raised for engineering review.",
    points: [
      "Kick, lost circulation, stuck pipe, hole instability, pressure imbalance, bit dysfunction",
      "Overall health score with a plain-language analysis",
      "Scores are investigation aids, not certified limits",
    ],
  },
  {
    id: "well-control",
    name: "Well control reference",
    module: "Well Control",
    icon: ShieldCheck,
    summary: "Procedures and current well context side by side when an influx is suspected.",
    points: [
      "Emergency checklist with a session timer",
      "Driller's, Engineer's and Volumetric kill method reference",
      "Setpoint controls for WOB, RPM, flow rate and mud weight",
    ],
  },
  {
    id: "analytics",
    name: "Drilling performance analytics",
    module: "Analytics · Historical Analysis",
    icon: BarChart3,
    summary: "Review how detection is performing and how wells have drilled over time.",
    points: [
      "Anomalies detected, false-alarm rate and confidence",
      "Non-productive time analysis and ROP trends",
      "Well-to-well performance comparison",
    ],
  },
  {
    id: "decisions",
    name: "Engineering decision support",
    module: "Optimization · Decision Simulator",
    icon: GitBranch,
    summary: "Parameter recommendations that carry their reasoning and stay under human review.",
    points: [
      "Each recommendation states what to change and why",
      "Risk level and model confidence shown alongside",
      "Pending, approved, applied and rejected states",
    ],
  },
  {
    id: "copilot",
    name: "Drilling engineering copilot",
    module: "AI Copilot",
    icon: Bot,
    summary: "Ask drilling and well-control questions in plain language.",
    points: [
      "ECD, flow difference, kill mud weight and similar questions",
      "Answers framed as engineering guidance",
      "Does not replace a qualified well control specialist",
    ],
  },
];

export const VALUE_POINTS = [
  { title: "Visibility into drilling information", body: "Live channels, gauges and trends gathered into one operational view." },
  { title: "Structured access to engineering data", body: "Wells, alerts, history and thresholds kept tenant-scoped and never exposed to anonymous users." },
  { title: "Clearer interpretation", body: "Every channel explained in plain language, with kick indicators and thresholds stated openly." },
  { title: "Support for informed decisions", body: "Recommendations show their reasoning, risk and confidence, then wait for approval." },
];

export const SECTION_LINKS = [
  { label: "Platform", href: "#platform" },
  { label: "Capabilities", href: "#capabilities" },
  { label: "About", href: "#about" },
  { label: "Pricing", href: "#pricing" },
  { label: "Contact", href: "#contact" },
];
