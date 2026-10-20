import { Link } from "react-router-dom";
import { ArrowRight } from "lucide-react";
import DrillingSenseHeroScene from "@/components/home/DrillingSenseHeroScene";
import { scrollToSection } from "@/components/home/useHomeMotion";

export default function HomeHero() {
  return (
    <section className="ds-hero" aria-labelledby="ds-hero-title">
      <div className="ds-hero__scene">
        <DrillingSenseHeroScene />
      </div>
      <div className="ds-hero__shade" aria-hidden="true" />
      <div className="ds-shell ds-hero__content">
        <p className="ds-eyebrow">Drilling intelligence platform</p>
        <h1 id="ds-hero-title" className="ds-hero__title">
          <span>See Deeper.</span>
          <span>Drill Smarter.</span>
          <span className="is-accent">Perform Better.</span>
        </h1>
        <p className="ds-hero__lede">
          FMM DrillSense brings drilling intelligence, operational visibility, and engineering insights together to support better-informed well operations.
        </p>
        <div className="ds-hero__ctas">
          <a href="#platform" className="ds-btn ds-btn--primary ds-btn--lg" onClick={(e) => scrollToSection(e, "#platform")}>
            Explore the Platform <ArrowRight aria-hidden="true" />
          </a>
          <Link to="/login" className="ds-btn ds-btn--ghost ds-btn--lg">Sign In</Link>
        </div>
        <p className="ds-hero__signup">
          New to DrillSense? <Link to="/register">Create an account</Link>
        </p>
      </div>
    </section>
  );
}
