// Original FMM DrillSense mark: a derrick silhouette over a deviated well path.
export function BrandGlyph({ className = "" }) {
  return (
    <svg className={className} viewBox="0 0 32 32" aria-hidden="true" focusable="false">
      <rect x="0.75" y="0.75" width="30.5" height="30.5" rx="3" fill="none" stroke="currentColor" strokeOpacity="0.35" />
      <path d="M11 17 L16 4 L21 17" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" />
      <path d="M12.6 12.8 H19.4 M13.9 9 H18.1" stroke="currentColor" strokeWidth="1.2" />
      <path d="M8 17 H24" stroke="currentColor" strokeWidth="1.6" />
      <path d="M16 17 V22 C16 25.5 18.5 27 23 27" fill="none" stroke="var(--ds-cyan)" strokeWidth="1.8" strokeLinecap="round" />
      <circle cx="23.4" cy="27" r="1.6" fill="var(--ds-cyan)" />
    </svg>
  );
}

export default function BrandMark() {
  return (
    <span className="ds-brand">
      <BrandGlyph className="ds-brand__glyph" />
      <span className="ds-brand__text">
        <span className="ds-brand__fmm">FMM</span>
        <span className="ds-brand__name">DrillSense</span>
      </span>
    </span>
  );
}
