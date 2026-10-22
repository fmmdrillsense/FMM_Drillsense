import { Link } from "react-router-dom";
import { ArrowRight } from "lucide-react";

export default function ClosingCta() {
  return (
    <section className="ds-cta" aria-labelledby="ds-cta-title">
      <svg className="ds-cta__trace" viewBox="0 0 1200 240" preserveAspectRatio="none" aria-hidden="true">
        <path d="M-10 30 H560 C700 30 760 80 860 150 S1060 230 1210 230" />
      </svg>
      <div className="ds-shell ds-cta__inner">
        <h2 id="ds-cta-title" className="ds-cta__title">Bring Your Drilling Intelligence Together.</h2>
        <p className="ds-body">Create a private company workspace in minutes. The free plan stays free, with no trial period and no card required.</p>
        <div className="ds-hero__ctas">
          <Link to="/register" className="ds-btn ds-btn--primary ds-btn--lg">Start Free <ArrowRight aria-hidden="true" /></Link>
          <Link to="/login" className="ds-btn ds-btn--ghost ds-btn--lg">Sign In</Link>
        </div>
      </div>
    </section>
  );
}
