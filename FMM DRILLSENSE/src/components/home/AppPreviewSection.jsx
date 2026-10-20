import { useState } from "react";
import { Link } from "react-router-dom";
import { ArrowRight, MonitorDot } from "lucide-react";
import { NAV_GROUPS } from "@/components/layout/navigation";
import { BrandGlyph } from "@/components/home/BrandMark";
import "@/components/home/homeVideo.css";

// Platform image candidates in public/media/, tried in order.
// 1. Optimized WebP (~105 KB). 2. Original upload (~820 KB). If both fail, the app-shell mockup is shown.
const IMAGE_SOURCES = [
  "/media/control-room.webp",
  "/media/Screenshot_2026-10-20_150157.png_20261020132613.jpg",
];

const STATUS_STATES = [
  { dotClass: "ds-dot ds-dot--offline", label: "Offline", note: "No data source connected" },
  { dotClass: "ds-dot ds-dot--normal", label: "Normal operations", note: "Parameters in range" },
  { dotClass: "ds-dot ds-dot--caution", label: "Caution", note: "Values elevated, monitor closely" },
  { dotClass: "ds-dot ds-dot--critical", label: "Kick risk", note: "Critical readings, act now" },
];

function AppShellMockup() {
  return (
    <div className="ds-app__frame" aria-hidden="true">
      <aside className="ds-app__sidebar">
        <div className="ds-app__brand"><BrandGlyph className="ds-app__glyph" /><span>FMM DrillSense</span></div>
        {NAV_GROUPS.map((group) => (
          <div key={group.label} className="ds-app__group">
            <p>{group.label}</p>
            <ul>
              {group.items.filter(({ path }) => path !== "/admin").map(({ label, icon: ItemIcon, path }) => (
                <li key={path} className={path === "/monitor" ? "is-current" : undefined}><ItemIcon /> {label}</li>
              ))}
            </ul>
          </div>
        ))}
      </aside>
      <div className="ds-app__main">
        <div className="ds-app__topbar"><span>Operations</span><span className="ds-app__crumb">/ Live Monitor</span></div>
        <div className="ds-app__page">
          <div className="ds-app__header">
            <div>
              <p className="ds-app__title">Live Monitor</p>
              <p className="ds-app__subtitle">Real-time drilling channels with automatic kick-indicator checks</p>
            </div>
            <div className="ds-app__views"><span className="is-on">Overview</span><span>All Gauges</span><span>Trend Charts</span></div>
          </div>
          <div className="ds-app__status"><span className="ds-dot ds-dot--offline" /> OFFLINE · Connect a data source to begin</div>
          <div className="ds-app__empty">
            <MonitorDot />
            <p className="ds-app__empty-title">Connect a data source</p>
            <p>Select OpenLab, enter your API key and test the connection. Gauges and trends appear once data flows.</p>
          </div>
          <ul className="ds-app__legend">
            {STATUS_STATES.map((s) => (<li key={s.label}><span className={s.dotClass} /><strong>{s.label}</strong><span>{s.note}</span></li>))}
          </ul>
        </div>
      </div>
    </div>
  );
}

function ControlRoomImage({ src, onError }) {
  return (
    <div className="ds-video ds-video--image">
      <img
        key={src}
        src={src}
        width={1376}
        height={768}
        alt="Offshore rig and downhole drill bit linked to engineers monitoring FMM DrillSense in a control room"
        loading="lazy"
        decoding="async"
        onError={onError}
      />
    </div>
  );
}

export default function AppPreviewSection() {
  const [sourceIndex, setSourceIndex] = useState(0);
  const imageSrc = IMAGE_SOURCES[sourceIndex];
  const imageAvailable = Boolean(imageSrc);
  return (
    <section id="platform" className="ds-section ds-platform" tabIndex={-1} aria-labelledby="ds-platform-title">
      <div className="ds-shell">
        <div className="ds-section__head ds-section__head--split">
          <div>
            <p className="ds-eyebrow">Platform</p>
            <h2 id="ds-platform-title" className="ds-h2">The workspace behind the sign-in.</h2>
          </div>
          <p className="ds-body">
            Every module below is available after you sign in. Connect a data source from the Live Monitor and the rest of the platform starts working from the same stream.
          </p>
        </div>

        <figure className="ds-app">
          {imageAvailable
            ? <ControlRoomImage src={imageSrc} onError={() => setSourceIndex((i) => i + 1)} />
            : <AppShellMockup />}
          <figcaption className="ds-app__caption">
            <span>{imageAvailable ? "From rig floor to bit to control room: FMM DrillSense in use." : "Representation of the DrillSense application shell on first connection. Navigation mirrors the modules in the live app."}</span>
            <Link to="/login" className="ds-textlink">Sign in to the platform <ArrowRight aria-hidden="true" /></Link>
          </figcaption>
        </figure>
      </div>
    </section>
  );
}
