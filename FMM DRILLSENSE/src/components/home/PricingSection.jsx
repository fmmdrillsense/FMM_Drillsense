import { Link } from "react-router-dom";
import { Check } from "lucide-react";
import { ANNUAL_DISCOUNT_NOTE, PLANS } from "@/lib/plans";
import { scrollToSection } from "@/components/home/useHomeMotion";

export default function PricingSection() {
  return (
    <section id="pricing" className="ds-section" tabIndex={-1} aria-labelledby="ds-pricing-title">
      <div className="ds-shell">
        <div className="ds-section__head">
          <p className="ds-eyebrow">Pricing</p>
          <h2 id="ds-pricing-title" className="ds-h2">Start on one well. Scale to the whole portfolio.</h2>
          <p className="ds-body">The Pilot plan is free, with no trial period and no card required. Paid plans unlock more wells, users and tools. {ANNUAL_DISCOUNT_NOTE}</p>
        </div>
        <div className="ds-pricing">
          {PLANS.map((plan) => (
            <article key={plan.code} className={`ds-plan${plan.highlight ? " is-featured" : ""}`}>
              {plan.highlight && <span className="ds-plan__badge">Most popular</span>}
              <h3 className="ds-plan__name">{plan.name}</h3>
              <p className="ds-plan__tag">{plan.tagline}</p>
              <p className="ds-plan__price"><span>{plan.priceLabel}</span><small>{plan.cadence}</small></p>
              <ul className="ds-plan__list">
                {plan.features.map((f) => (<li key={f}><Check aria-hidden="true" />{f}</li>))}
              </ul>
              {plan.code === "enterprise" ? (
                <a href="#contact" className="ds-btn ds-btn--ghost" onClick={(e) => scrollToSection(e, "#contact")}>{plan.cta}</a>
              ) : (
                <Link to="/register" className={`ds-btn ${plan.highlight ? "ds-btn--primary" : "ds-btn--ghost"}`}>{plan.cta}</Link>
              )}
            </article>
          ))}
        </div>
        <p className="ds-pricing__note">Prices in US dollars, excluding taxes. Volume, multi-year and service-company terms available on request.</p>
      </div>
    </section>
  );
}
