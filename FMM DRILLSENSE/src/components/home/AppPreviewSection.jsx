import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowRight, MonitorDot, Pause, Play } from "lucide-react";
import { NAV_GROUPS } from "@/components/layout/navigation";
import { BrandGlyph } from "@/components/home/BrandMark";
import "@/components/home/homeVideo.css";

// Drop the control-room clip at public/media/control-room.mp4 (H.264, muted, 10–20 s, under 10 MB).
// Until that file exists, the original application-shell mockup is shown instead, so the section never breaks.
const VIDEO_SRC = "/media/control-room.mp4";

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

function ControlRoomVideo({ onUnavailable }) {
  const ref = useRef(null);
  const [playing, setPlaying] = useState(false);
  useEffect(() => {
    const video = ref.current;
    if (!video) return;
    const reduce = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    if (!reduce) video.play().then(() => setPlaying(true)).catch(() => setPlaying(false));
  }, []);
  const toggle = () => {
    const video = ref.current;
    if (!video) return;
    if (video.paused) video.play().then(() => setPlaying(true)).catch(() => {});
    else { video.pause(); setPlaying(false); }
  };
  return (
    <div className="ds-video">
      <video ref={ref} src={VIDEO_SRC} muted loop playsInline preload="metadata" onError={onUnavailable} aria-label="Drilling engineers using FMM DrillSense in a control room" />
      <button type="button" className="ds-video__toggle" onClick={toggle} aria-label={playing ? "Pause video" : "Play video"}>
        {playing ? <Pause aria-hidden="true" /> : <Play aria-hidden="true" />} {playing ? "Pause" : "Play"}
      </button>
    </div>
  );
}

export default function AppPreviewSection() {
  const [videoAvailable, setVideoAvailable] = useState(true);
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
          {videoAvailable ? <ControlRoomVideo onUnavailable={() => setVideoAvailable(false)} /> : <AppShellMockup />}
          <figcaption className="ds-app__caption">
            <span>{videoAvailable ? "FMM DrillSense in use in a drilling control room." : "Representation of the DrillSense application shell on first connection. Navigation mirrors the modules in the live app."}</span>
            <Link to="/login" className="ds-textlink">Sign in to the platform <ArrowRight aria-hidden="true" /></Link>
          </figcaption>
        </figure>
      </div>
    </section>
  );
}
