// FMM DrillSense rig mark: land-style derrick with crown block, travelling block,
// drill floor and substructure, with the drill string turning into a deviated well.
export default function DrillRigIcon({ className = "", wellColor = "#2bd4f5" }) {
  return (
    <svg className={className} viewBox="0 0 48 48" fill="none" aria-hidden="true" focusable="false">
      <g stroke="currentColor" strokeLinecap="round" strokeLinejoin="round">
        <rect x="20.5" y="3.5" width="7" height="3" rx="0.5" strokeWidth="1.5" />
        <path d="M22 6.5 L15.5 31 M26 6.5 L32.5 31" strokeWidth="1.8" />
        <path d="M17 25.5 H31 M18.4 20 H29.6 M19.8 14.5 H28.2 M21.2 9.5 H26.8" strokeWidth="1.1" />
        <path d="M17 25.5 L29.6 20 M18.4 20 L28.2 14.5 M19.8 14.5 L26.8 9.5" strokeWidth="0.9" strokeOpacity="0.75" />
        <path d="M24 6.5 V15" strokeWidth="1" />
        <rect x="22.4" y="15" width="3.2" height="4" rx="0.6" strokeWidth="1.3" />
        <path d="M9 31 H39" strokeWidth="2.2" />
        <path d="M12.5 31 V37.5 M35.5 31 V37.5 M12.5 37.5 L18.5 31 M35.5 37.5 L29.5 31" strokeWidth="1.3" />
        <path d="M6 37.5 H42" strokeWidth="1.2" strokeOpacity="0.55" />
      </g>
      <path d="M24 19 V40 C24 43.2 26.2 45 30.5 45" stroke={wellColor} strokeWidth="2" strokeLinecap="round" />
      <circle cx="31.2" cy="45" r="1.7" fill={wellColor} />
    </svg>
  );
}
