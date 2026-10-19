import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { Menu, X } from "lucide-react";
import BrandMark from "@/components/home/BrandMark";
import { SECTION_LINKS } from "@/components/home/content";
import { scrollToSection } from "@/components/home/useHomeMotion";

export default function HomeNav() {
  const [scrolled, setScrolled] = useState(false);
  const [open, setOpen] = useState(false);
  const toggleRef = useRef(null);

  // A sentinel at the top of the page tells us when content has scrolled under the bar,
  // independent of which element is the scroll container.
  useEffect(() => {
    const sentinel = document.getElementById("ds-top-sentinel");
    if (!sentinel || typeof IntersectionObserver === "undefined") return undefined;
    const observer = new IntersectionObserver(([entry]) => setScrolled(!entry.isIntersecting));
    observer.observe(sentinel);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e) => { if (e.key === "Escape") { setOpen(false); toggleRef.current?.focus(); } };
    const onResize = () => { if (window.innerWidth >= 960) setOpen(false); };
    window.addEventListener("keydown", onKey);
    window.addEventListener("resize", onResize);
    return () => { window.removeEventListener("keydown", onKey); window.removeEventListener("resize", onResize); };
  }, [open]);

  const go = (e, href) => { setOpen(false); scrollToSection(e, href); };

  return (
    <header className={`ds-nav${scrolled || open ? " is-solid" : ""}`}>
      <nav className="ds-nav__inner" aria-label="Primary">
        <a href="#top" className="ds-nav__brand" onClick={(e) => go(e, "#top")} aria-label="FMM DrillSense home">
          <BrandMark />
        </a>

        <ul className="ds-nav__links">
          <li><a href="#top" onClick={(e) => go(e, "#top")}>Home</a></li>
          {SECTION_LINKS.map((l) => (
            <li key={l.href}><a href={l.href} onClick={(e) => go(e, l.href)}>{l.label}</a></li>
          ))}
        </ul>

        <div className="ds-nav__actions">
          <Link to="/login" className="ds-btn ds-btn--ghost ds-btn--sm">Sign In</Link>
          <Link to="/register" className="ds-btn ds-btn--primary ds-btn--sm">Create Account</Link>
        </div>

        <button
          ref={toggleRef}
          type="button"
          className="ds-nav__toggle"
          aria-expanded={open}
          aria-controls="ds-mobile-menu"
          aria-label={open ? "Close menu" : "Open menu"}
          onClick={() => setOpen((v) => !v)}
        >
          {open ? <X aria-hidden="true" /> : <Menu aria-hidden="true" />}
        </button>
      </nav>

      <div id="ds-mobile-menu" className="ds-nav__mobile" hidden={!open}>
        <ul>
          <li><a href="#top" onClick={(e) => go(e, "#top")}>Home</a></li>
          {SECTION_LINKS.map((l) => (
            <li key={l.href}><a href={l.href} onClick={(e) => go(e, l.href)}>{l.label}</a></li>
          ))}
        </ul>
        <div className="ds-nav__mobile-actions">
          <Link to="/login" className="ds-btn ds-btn--ghost">Sign In</Link>
          <Link to="/register" className="ds-btn ds-btn--primary">Create Account</Link>
        </div>
      </div>
    </header>
  );
}
