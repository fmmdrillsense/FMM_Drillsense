import { useMemo } from "react";
import { useMediaQuery } from "@/components/home/useHomeMotion";

// Original schematic elevation of a moored semi-submersible drilling rig,
// marine riser, BOP stack and a deviated well below the mudline.
// Purely illustrative: it does not represent a specific asset or live data.
// `backdrop` renders it as a decorative, full-bleed background (used on the auth screens).

function wavePath(y, amp, half, from = -1400, to = 1700) {
  let d = `M${from} ${y} q${half / 2} ${-amp} ${half} 0`;
  for (let x = from + half; x < to; x += half) d += ` t${half} 0`;
  return d;
}

function derrickLattice() {
  const base = { y: 258, l: 268, r: 332 };
  const top = { y: 70, l: 291, r: 309 };
  const levels = 8;
  const at = (t) => ({
    y: base.y + (top.y - base.y) * t,
    l: base.l + (top.l - base.l) * t,
    r: base.r + (top.r - base.r) * t,
  });
  const girts = [];
  const braces = [];
  for (let i = 1; i <= levels; i += 1) {
    const a = at((i - 1) / levels);
    const b = at(i / levels);
    girts.push(`M${b.l} ${b.y} H${b.r}`);
    braces.push(i % 2 ? `M${a.l} ${a.y} L${b.r} ${b.y}` : `M${a.r} ${a.y} L${b.l} ${b.y}`);
  }
  return { legs: `M${base.l} ${base.y} L${top.l} ${top.y} M${base.r} ${base.y} L${top.r} ${top.y}`, girts: girts.join(" "), braces: braces.join(" ") };
}

const WELL_PATH = "M300 606 L300 650 C300 700 330 750 440 786";
const DECK_LIGHTS = Array.from({ length: 13 }, (_, i) => 150 + i * 25);
const RAIL_TICKS = Array.from({ length: 24 }, (_, i) => 372 + i * 18);

export default function OffshoreRigElevation({ backdrop = false }) {
  const compact = useMediaQuery("(max-width: 959px)");
  const lattice = useMemo(derrickLattice, []);
  const waves = useMemo(() => [wavePath(470, 2.6, 20), wavePath(479, 1.6, 26)], []);

  let viewBox = compact ? "395 120 635 790" : "0 0 1000 900";
  let aspect = compact ? "xMidYMid meet" : "xMaxYMid meet";
  if (backdrop) { viewBox = "100 20 1200 880"; aspect = "xMidYMid slice"; }
  const a11y = backdrop ? { "aria-hidden": true, focusable: "false" } : { role: "img", "aria-labelledby": "ds-rig-title" };

  return (
    <svg
      className="ds-rig"
      viewBox={viewBox}
      preserveAspectRatio={aspect}
      {...a11y}
    >
      {!backdrop && <title id="ds-rig-title">Schematic elevation of a semi-submersible drilling rig, marine riser, blowout preventer and a deviated well path below the seabed</title>}
      <defs>
        <linearGradient id="ds-horizon" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#2BD4F5" stopOpacity="0" />
          <stop offset="1" stopColor="#2BD4F5" stopOpacity="0.09" />
        </linearGradient>
        <linearGradient id="ds-water" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#0E2A44" stopOpacity="0.95" />
          <stop offset="1" stopColor="#071526" stopOpacity="0.95" />
        </linearGradient>
        <linearGradient id="ds-ground" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#0B1A2B" />
          <stop offset="1" stopColor="#050D18" />
        </linearGradient>
        <radialGradient id="ds-glow" cx="0.5" cy="0.5" r="0.5">
          <stop offset="0" stopColor="#F2A93B" stopOpacity="0.28" />
          <stop offset="1" stopColor="#F2A93B" stopOpacity="0" />
        </radialGradient>
      </defs>

      {/* Sky, sea and ground bands extend past the left edge of the drawing */}
      <rect x="-3000" y="300" width="4400" height="170" fill="url(#ds-horizon)" />
      <rect x="-3000" y="470" width="4400" height="228" fill="url(#ds-water)" />
      <rect x="-3000" y="698" width="4400" height="260" fill="url(#ds-ground)" />
      <g className="ds-rig__strata">
        <path d="M-3000 698 H1400" />
        <path d="M-3000 742 H0 C180 734 360 752 560 740 S880 730 1400 744" />
        <path d="M-3000 790 H0 C220 798 420 780 640 792 S900 800 1400 786" />
        <path d="M-3000 846 H0 C200 838 460 856 700 842 S940 836 1400 850" />
      </g>
      <g>
        <path className="ds-wave ds-wave--a" d={waves[0]} />
        <path className="ds-wave ds-wave--b" d={waves[1]} />
      </g>

      <g transform="translate(400 98)">
        {/* Mooring lines */}
        <g className="ds-rig__mooring">
          <path d="M170 410 C110 460 40 560 -80 602" />
          <path d="M430 410 C490 460 560 560 680 602" />
        </g>

        {/* Marine riser and subsea stack (heave-compensated: does not move with the hull) */}
        <g className="ds-rig__riser">
          <path d="M297 302 V572 M303 302 V572" />
          <rect x="286" y="572" width="28" height="28" />
          <path d="M286 581 H314 M286 590 H314" />
          <rect x="293" y="600" width="14" height="6" />
        </g>

        {/* Hull, deck and derrick heave gently with the sea */}
        <g className="ds-rig__hull">
          <ellipse cx="300" cy="250" rx="190" ry="90" fill="url(#ds-glow)" />
          <rect className="is-submerged" x="140" y="410" width="320" height="22" />
          <rect className="is-back" x="222" y="300" width="26" height="110" />
          <rect className="is-back" x="352" y="300" width="26" height="110" />
          <path className="is-back" d="M206 396 H394 M206 326 L300 396 L394 326" />
          <rect x="168" y="300" width="38" height="110" />
          <rect x="394" y="300" width="38" height="110" />
          <rect x="136" y="282" width="328" height="20" />
          <path d="M136 292 H464" className="is-detail" />

          <rect x="150" y="236" width="92" height="46" />
          {[244, 256, 268].map((y) => (
            <g key={y} className="ds-rig__windows">
              {[158, 170, 182, 194, 206, 218, 230].map((x) => <rect key={x} x={x} y={y} width="6" height="3" />)}
            </g>
          ))}
          <rect x="112" y="228" width="102" height="4" />
          <path d="M122 232 L150 254 M204 232 V236" className="is-detail" />

          <rect x="356" y="250" width="96" height="32" />
          <path d="M368 250 V282 M392 250 V282 M416 250 V282 M440 250 V282" className="is-detail" />
          <rect x="444" y="220" width="10" height="30" />
          <path d="M449 224 L560 132 M560 132 V194" />
          <path d="M556 194 h8 l-4 6 z" />

          <rect x="262" y="258" width="76" height="24" />
          <path d="M262 258 L338 282 M338 258 L262 282" className="is-detail" />
          <path d={lattice.legs} className="ds-rig__derrick" />
          <path d={lattice.girts} className="ds-rig__derrick is-detail" />
          <path d={lattice.braces} className="ds-rig__derrick is-detail" />
          <rect x="284" y="60" width="32" height="10" />
          <path d="M300 70 V150 M300 180 V258" className="is-detail" />
          <rect x="294" y="150" width="12" height="14" />
          <rect x="295" y="164" width="10" height="16" />
          <path d="M338 196 V258 M342 192 V258 M346 198 V258" className="is-detail" />

          <g className="ds-rig__lights">
            {DECK_LIGHTS.map((x) => <circle key={x} cx={x} cy="297" r="1.6" />)}
            <circle cx="281" cy="200" r="1.8" />
            <circle cx="319" cy="200" r="1.8" />
            <circle cx="286" cy="130" r="1.6" />
            <circle cx="314" cy="130" r="1.6" />
          </g>
          <circle className="ds-rig__beacon" cx="300" cy="53" r="2.6" />
        </g>

        {/* Light reflections on the sea surface */}
        <g className="ds-rig__reflections">
          {[176, 214, 262, 300, 338, 386, 424].map((x, i) => (
            <path key={x} d={`M${x} ${378 + (i % 3) * 3} v${10 + (i % 2) * 8}`} style={{ animationDelay: `${i * 0.6}s` }} />
          ))}
        </g>

        {/* Wellbore, casing and planned target */}
        <g className="ds-rig__well">
          <path d="M294 600 V630 M306 600 V630" />
          <path d="M296 606 V668 M304 606 V668" className="is-detail" />
          <path d="M290 630 h4 v-5 z M310 630 h-4 v-5 z M292 668 h4 v-5 z M308 668 h-4 v-5 z" className="is-shoe" />
          <path d={WELL_PATH} className="ds-rig__wellpath" />
          <path d={WELL_PATH} className="ds-rig__progress" pathLength="1" />
          <rect x="424" y="774" width="40" height="22" className="ds-rig__target" />
        </g>

        {/* Engineering annotations (left out of the decorative backdrop so they never collide with UI text) */}
        {!backdrop && <>
        <g className="ds-rig__rail">
          <path d="M70 372 V786" />
          {RAIL_TICKS.map((y, i) => <path key={y} d={`M${i % 5 === 0 ? 62 : 66} ${y} H70`} />)}
        </g>
        <g className="ds-rig__labels">
          <text x="56" y="375" textAnchor="end">MSL</text>
          <text x="56" y="603" textAnchor="end">MUDLINE</text>
          <text x="56" y="653" textAnchor="end">KOP</text>
          <text x="56" y="789" textAnchor="end">TD</text>

          <path d="M316 96 H372" className="ds-rig__leader" /><text x="378" y="99">DERRICK</text>
          <path d="M306 470 H372" className="ds-rig__leader" /><text x="378" y="473">MARINE RISER</text>
          <path d="M318 586 H372" className="ds-rig__leader" /><text x="378" y="589">BOP STACK</text>
          <path d="M470 786 H500" className="ds-rig__leader" /><text x="506" y="789">TARGET</text>
          <path d="M156 228 V206 H130" className="ds-rig__leader" /><text x="124" y="209" textAnchor="end">HELIDECK</text>
        </g>
        </>}
      </g>

      {!backdrop && <text className="ds-rig__caption" x={compact ? 405 : 990} y={compact ? 140 : 24} textAnchor={compact ? "start" : "end"}>SCHEMATIC ELEVATION · NOT TO SCALE</text>}
    </svg>
  );
}
