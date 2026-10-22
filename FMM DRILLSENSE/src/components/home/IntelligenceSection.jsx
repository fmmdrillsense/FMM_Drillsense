import { Activity, Compass, Gauge } from "lucide-react";

const ITEMS = [
  { icon: Activity, title: "Depth against time", text: "See where the hours went: drilling, tripping, casing and cementing, and how the well compares with its plan." },
  { icon: Compass, title: "Trajectory", text: "Follow where the bit is heading against the planned path from your surveys, in plan and vertical section." },
  { icon: Gauge, title: "Surface channels", text: "Flow, pit volume, standpipe pressure and ECD from your own data source, with automatic kick-indicator checks." },
];

export default function IntelligenceSection() {
  return (
    <section className="ds-section" aria-labelledby="ds-intel-title">
      <div className="ds-shell">
        <div className="ds-section__head">
          <p className="ds-eyebrow">Drilling intelligence</p>
          <h2 id="ds-intel-title" className="ds-h2">Read the well the way engineers do.</h2>
          <p className="ds-body">Depth, trajectory and surface channels in front of the same people, built only from your own wells and data.</p>
        </div>
        <ul className="grid gap-4 md:grid-cols-3" style={{ listStyle: "none", padding: 0, marginTop: 32 }}>
          {ITEMS.map(({ icon: Icon, title, text }) => (
            <li key={title} className="rounded-xl border border-white/10 bg-white/5 p-5">
              <Icon aria-hidden="true" className="mb-3 h-6 w-6" style={{ color: "#2BD4F5" }} />
              <h3 className="ds-h3" style={{ marginBottom: 6 }}>{title}</h3>
              <p className="ds-body">{text}</p>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
