import { Link } from "react-router-dom";
import BrandMark from "@/components/home/BrandMark";
import { SECTION_LINKS } from "@/components/home/content";
import { scrollToSection } from "@/components/home/useHomeMotion";

export default function HomeFooter() {
  return (
    <footer className="ds-footer">
      <div className="ds-shell ds-footer__grid">
        <div className="ds-footer__brand">
          <BrandMark />
          <p>Drilling engineering decision support.</p>
        </div>
        <nav aria-label="Footer">
          <p className="ds-footer__head">Explore</p>
          <ul>
            {SECTION_LINKS.map((l) => (
              <li key={l.href}><a href={l.href} onClick={(e) => scrollToSection(e, l.href)}>{l.label}</a></li>
            ))}
          </ul>
        </nav>
        <div>
          <p className="ds-footer__head">Account</p>
          <ul>
            <li><Link to="/login">Sign In</Link></li>
            <li><Link to="/register">Create Account</Link></li>
            <li><Link to="/forgot-password">Reset password</Link></li>
          </ul>
        </div>
        <div className="ds-footer__contact">
          <p className="ds-footer__head">Legal</p>
          <ul>
            <li><Link to="/legal/terms">Terms of Service</Link></li>
            <li><Link to="/legal/privacy">Privacy Policy</Link></li>
            <li><Link to="/legal/aup">Acceptable Use</Link></li>
            <li><Link to="/legal/safety">Engineering Safety Notice</Link></li>
          </ul>
        </div>
      </div>
      <div className="ds-shell ds-footer__base">
        <span>© {new Date().getFullYear()} FMM DrillSense</span>
        <span>Engineering guidance only. Not a substitute for qualified well-control personnel.</span>
      </div>
    </footer>
  );
}
