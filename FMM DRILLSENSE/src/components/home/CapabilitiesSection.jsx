import { useRef, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowRight } from "lucide-react";
import { CAPABILITIES } from "@/components/home/content";

export default function CapabilitiesSection() {
  const [active, setActive] = useState(0);
  const tabs = useRef([]);
  const current = CAPABILITIES[active];
  const Icon = current.icon;

  const onKeyDown = (e) => {
    const last = CAPABILITIES.length - 1;
    let next = null;
    if (e.key === "ArrowDown" || e.key === "ArrowRight") next = active === last ? 0 : active + 1;
    if (e.key === "ArrowUp" || e.key === "ArrowLeft") next = active === 0 ? last : active - 1;
    if (e.key === "Home") next = 0;
    if (e.key === "End") next = last;
    if (next === null) return;
    e.preventDefault();
    setActive(next);
    tabs.current[next]?.focus();
  };

  return (
    <section id="capabilities" className="ds-section ds-caps" tabIndex={-1} aria-labelledby="ds-caps-title">
      <div className="ds-shell">
        <div className="ds-section__head">
          <p className="ds-eyebrow">Capabilities</p>
          <h2 id="ds-caps-title" className="ds-h2">What DrillSense covers today.</h2>
        </div>

        <div className="ds-caps__layout">
          <div className="ds-caps__list" role="tablist" aria-orientation="vertical" aria-label="Platform capabilities" onKeyDown={onKeyDown}>
            {CAPABILITIES.map((cap, i) => {
              const TabIcon = cap.icon;
              const selected = i === active;
              return (
                <button
                  key={cap.id}
                  ref={(el) => { tabs.current[i] = el; }}
                  type="button"
                  role="tab"
                  id={`ds-cap-tab-${cap.id}`}
                  aria-selected={selected}
                  aria-controls="ds-cap-panel"
                  tabIndex={selected ? 0 : -1}
                  className={`ds-caps__tab${selected ? " is-active" : ""}`}
                  onClick={() => setActive(i)}
                >
                  <TabIcon aria-hidden="true" />
                  <span>{cap.name}</span>
                </button>
              );
            })}
          </div>

          <div id="ds-cap-panel" className="ds-caps__panel" role="tabpanel" aria-labelledby={`ds-cap-tab-${current.id}`} key={current.id}>
            {current.id === "monitoring" ? (
              <div className="ds-caps__monitor-visual">
                <img
                  src="/media/Ghanaian%20Engineer%20in%20Control%20Room.png"
                  alt="Ghanaian drilling engineer monitoring operations in a control room"
                  className="ds-caps__monitor-image"
                  loading="lazy"
                />
                <a
                  href="https://fmmdrillsense-ipdg6zdmn-fmmdrillsense.vercel.app/login"
                  className="ds-textlink"
                >
                  Sign in to open Live Monitor <ArrowRight aria-hidden="true" />
                </a>
              </div>
            ) : (
              <>
                <div className="ds-caps__module">
                  <Icon aria-hidden="true" />
                  <span>In the app: {current.module}</span>
                </div>
                <p className="ds-caps__summary">{current.summary}</p>
                <ul className="ds-caps__points">
                  {current.points.map((p) => <li key={p}>{p}</li>)}
                </ul>
                <Link to="/login" className="ds-textlink">Sign in to open {current.module.split(" · ")[0]} <ArrowRight aria-hidden="true" /></Link>
              </>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
