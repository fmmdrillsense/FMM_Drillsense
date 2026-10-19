import { ShieldCheck } from "lucide-react";
import { VALUE_POINTS } from "@/components/home/content";

export default function AboutSection() {
  return (
    <section id="about" className="ds-section" tabIndex={-1} aria-labelledby="ds-about-title">
      <div className="ds-shell ds-about__layout">
        <div className="ds-about__intro">
          <p className="ds-eyebrow">Why FMM DrillSense</p>
          <h2 id="ds-about-title" className="ds-h2">Evidence first. People decide.</h2>
          <p className="ds-body">
            DrillSense is a drilling-focused engineering decision-support application. It is built around a replayable, evidence-backed workflow: anomaly triage, human-reviewed recommendations and verified outcomes.
          </p>
        </div>
        <dl className="ds-about__points">
          {VALUE_POINTS.map((v) => (
            <div key={v.title} className="ds-about__point">
              <dt>{v.title}</dt>
              <dd>{v.body}</dd>
            </div>
          ))}
        </dl>
        <p className="ds-about__safety" role="note">
          <ShieldCheck aria-hidden="true" />
          <span>Risk scores and alerts are investigation aids, not certified well-control limits or autonomous control. Qualified personnel verify the evidence and approve consequential actions.</span>
        </p>
      </div>
    </section>
  );
}
