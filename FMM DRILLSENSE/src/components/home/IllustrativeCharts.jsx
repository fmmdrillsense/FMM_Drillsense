// Illustrative drilling visuals for the public homepage.
// Values are invented for explanation only and are always labelled as such.

const DVT = { x0: 64, x1: 548, y0: 28, y1: 300, days: 12, depth: 3200 };
const dx = (d) => DVT.x0 + (d / DVT.days) * (DVT.x1 - DVT.x0);
const dy = (m) => DVT.y0 + (m / DVT.depth) * (DVT.y1 - DVT.y0);
const toPath = (pts) => pts.map(([d, m], i) => `${i ? "L" : "M"}${dx(d).toFixed(1)} ${dy(m).toFixed(1)}`).join(" ");

const PLANNED = [[0, 0], [1.1, 450], [1.8, 450], [3.1, 1250], [4.0, 1250], [5.6, 2050], [6.5, 2050], [8.2, 2750], [8.8, 2750], [10.0, 3050], [12, 3050]];
const ACTUAL = [[0, 0], [1.2, 450], [2.0, 450], [3.4, 1250], [4.6, 1250], [6.2, 2050], [7.3, 2050], [9.0, 2750], [9.6, 2750], [10.8, 3050], [12, 3050]];
const FLATS = [[1.2, 2.0, 450], [3.4, 4.6, 1250], [6.2, 7.3, 2050], [9.0, 9.6, 2750]];

export function DepthTimeChart({ animate }) {
  return (
    <svg className="ds-chart" viewBox="0 0 580 350" role="img" aria-labelledby="ds-dvt-title ds-dvt-desc">
      <title id="ds-dvt-title">Illustrative depth versus time curve</title>
      <desc id="ds-dvt-desc">A planned and an example actual drilling curve. Flat sections mark casing and cementing time. Values are illustrative.</desc>
      <g className="ds-chart__grid">
        {[0, 800, 1600, 2400, 3200].map((m) => <path key={m} d={`M${DVT.x0} ${dy(m)} H${DVT.x1}`} />)}
        {[0, 3, 6, 9, 12].map((d) => <path key={d} d={`M${dx(d)} ${DVT.y0} V${DVT.y1}`} />)}
      </g>
      <g className="ds-chart__ticks">
        {[0, 800, 1600, 2400, 3200].map((m) => <text key={m} x={DVT.x0 - 10} y={dy(m) + 4} textAnchor="end">{m}</text>)}
        {[0, 3, 6, 9, 12].map((d) => <text key={d} x={dx(d)} y={DVT.y1 + 20} textAnchor="middle">{d}</text>)}
        <text x={DVT.x1} y={DVT.y1 + 40} textAnchor="end">Elapsed days</text>
        <text x="14" y={DVT.y0 + 4} transform={`rotate(-90 14 ${DVT.y0 + 4})`} textAnchor="end">Measured depth, m</text>
      </g>
      {FLATS.map(([a, b, m]) => (
        <rect key={a} className="ds-chart__flat" x={dx(a)} y={dy(m) - 7} width={dx(b) - dx(a)} height="14" />
      ))}
      <path className="ds-chart__planned" d={toPath(PLANNED)} />
      <path className={`ds-chart__actual${animate ? " is-drawn" : ""}`} d={toPath(ACTUAL)} pathLength="1" />
      <g className="ds-chart__legend">
        <path d="M362 46 h22" className="ds-chart__planned" /><text x="390" y="50">Plan</text>
        <path d="M362 66 h22" className="ds-chart__actual is-static" /><text x="390" y="70">Example actual</text>
      </g>
      <text className="ds-chart__note" x={dx(4.6) + 8} y={dy(1250) + 4}>Casing &amp; cementing</text>
    </svg>
  );
}

export function TrajectoryChart() {
  // Vertical section: KOP at 1,200 m TVD, build to 45°, hold to target.
  return (
    <svg className="ds-chart" viewBox="0 0 280 350" role="img" aria-labelledby="ds-traj-title">
      <title id="ds-traj-title">Illustrative well trajectory in vertical section with kick-off point, end of build and target</title>
      <g className="ds-chart__grid">
        {[28, 96, 164, 232, 300].map((y) => <path key={y} d={`M44 ${y} H264`} />)}
        {[44, 99, 154, 209, 264].map((x) => <path key={x} d={`M${x} 28 V300`} />)}
      </g>
      <g className="ds-chart__ticks">
        {["0", "750", "1500", "2250", "3000"].map((t, i) => <text key={t} x="36" y={32 + i * 68} textAnchor="end">{t}</text>)}
        <text x="264" y="322" textAnchor="end">Vertical section →</text>
        <text x="10" y="32" transform="rotate(-90 10 32)" textAnchor="end">TVD, m</text>
      </g>
      <path className="ds-chart__actual is-static" d="M56 28 V137 C56 190 92 230 150 258 L224 290" />
      <rect className="ds-chart__target" x="212" y="278" width="34" height="22" />
      <g className="ds-chart__marks">
        <circle cx="56" cy="137" r="3.5" /><text x="66" y="141">KOP</text>
        <circle cx="150" cy="258" r="3.5" /><text x="160" y="250">EOB 45°</text>
        <text x="246" y="272" textAnchor="end">Target</text>
      </g>
    </svg>
  );
}

function spark(seed, n = 28, w = 120, h = 26, drift = 0) {
  const pts = [];
  for (let i = 0; i < n; i += 1) {
    const v = Math.sin(i * 0.55 + seed) * 0.32 + Math.sin(i * 1.7 + seed * 2) * 0.14 + (drift * i) / n;
    pts.push(`${i ? "L" : "M"}${((i / (n - 1)) * w).toFixed(1)} ${(h / 2 - v * (h / 2)).toFixed(1)}`);
  }
  return pts.join(" ");
}

const CHANNELS = [
  { label: "Flow difference", unit: "gpm", value: "+2.1", seed: 0.4 },
  { label: "Pit volume", unit: "bbl", value: "412", seed: 1.3 },
  { label: "Standpipe", unit: "psi", value: "2,980", seed: 2.2 },
  { label: "ECD", unit: "ppg", value: "11.6", seed: 3.1 },
];

export function ChannelStrip() {
  return (
    <ul className="ds-channels" aria-label="Illustrative channel readouts">
      {CHANNELS.map((c) => (
        <li key={c.label}>
          <span className="ds-channels__label">{c.label}<em>{c.unit}</em></span>
          <svg viewBox="0 0 120 26" aria-hidden="true" preserveAspectRatio="none"><path d={spark(c.seed)} /></svg>
          <span className="ds-channels__value">{c.value}</span>
        </li>
      ))}
    </ul>
  );
}
