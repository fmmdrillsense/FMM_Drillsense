import { useMemo } from "react";
import "./drillingSenseHeroScene.css";

const WAVE_LINES = Array.from({ length: 7 }, (_, index) => 18 + index * 17);
const DATA_POINTS = Array.from({ length: 11 }, (_, index) => index);

export default function DrillingSenseHeroScene() {
  const wavePoints = useMemo(() => WAVE_LINES.map((y, row) => ({ y, row })), []);

  return (
    <div className="ds-cinema" role="img" aria-label="Animated offshore drilling scene with live well data flowing into the DrillSense dashboard">
      <svg className="ds-cinema__art" viewBox="0 0 1440 760" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
        <defs>
          <linearGradient id="cinema-sky" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#071321" />
            <stop offset="0.55" stopColor="#0b2940" />
            <stop offset="1" stopColor="#153d54" />
          </linearGradient>
          <linearGradient id="cinema-sea" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#0e5270" />
            <stop offset="1" stopColor="#061b2c" />
          </linearGradient>
          <linearGradient id="cinema-ground" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#192f3b" />
            <stop offset="1" stopColor="#06101b" />
          </linearGradient>
          <linearGradient id="screen-glow" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#25d7ed" stopOpacity="0.9" />
            <stop offset="1" stopColor="#1766a6" stopOpacity="0.9" />
          </linearGradient>
          <filter id="soft-glow"><feGaussianBlur stdDeviation="14" /></filter>
          <filter id="screen-shadow" x="-30%" y="-30%" width="160%" height="160%"><feDropShadow dx="0" dy="16" stdDeviation="18" floodColor="#020810" floodOpacity="0.65" /></filter>
        </defs>

        <rect width="1440" height="760" fill="url(#cinema-sky)" />
        <circle className="ds-cinema__sun" cx="1135" cy="145" r="96" fill="#f2b35d" opacity="0.16" filter="url(#soft-glow)" />
        <path d="M0 344 Q190 315 360 344 T720 342 T1080 340 T1440 345 V510 H0Z" fill="url(#cinema-sea)" />
        <path d="M0 510 Q220 478 420 510 T840 506 T1260 508 T1440 502 V760 H0Z" fill="url(#cinema-ground)" />

        <g className="ds-cinema__waves">
          {wavePoints.map(({ y, row }) => <path key={y} d={`M0 ${y + 345} Q100 ${y + 330} 200 ${y + 345} T400 ${y + 345} T600 ${y + 345} T800 ${y + 345} T1000 ${y + 345} T1200 ${y + 345} T1440 ${y + 345}`} style={{ animationDelay: `${row * 0.34}s` }} />)}
        </g>

        <g className="ds-cinema__rig" transform="translate(130 70)">
          <path d="M210 265 L210 480 M226 265 L226 480" className="ds-cinema__riser" />
          <path d="M60 280 H380 L330 330 H110Z" className="ds-cinema__deck" />
          <path d="M116 278 L160 88 H278 L322 278" className="ds-cinema__derrick" />
          <path d="M135 235 H304 M145 195 H294 M155 155 H284 M165 115 H274" className="ds-cinema__derrick-detail" />
          <path d="M160 88 H278 M185 55 H252 M218 55 V278" className="ds-cinema__derrick-detail" />
          <path d="M55 330 Q220 372 385 330" className="ds-cinema__hull" />
          <path d="M80 351 Q220 405 360 351" className="ds-cinema__hull ds-cinema__hull--back" />
          <path d="M82 346 L30 390 M358 346 L410 390" className="ds-cinema__mooring" />
          <circle cx="219" cy="48" r="5" className="ds-cinema__beacon" />
          <circle cx="138" cy="269" r="4" className="ds-cinema__light" /><circle cx="300" cy="269" r="4" className="ds-cinema__light" />
        </g>

        <path d="M350 410 V560 Q350 620 438 656 T640 684" className="ds-cinema__well" />
        <path d="M357 410 V558 Q357 614 445 650 T640 677" className="ds-cinema__well ds-cinema__well--signal" />
        <g className="ds-cinema__data-stream">
          {DATA_POINTS.map((point) => <circle key={point} cx={365 + point * 30} cy={414 + point * 26} r="4" style={{ animationDelay: `${point * 0.18}s` }} />)}
        </g>
        <g className="ds-cinema__formation"><path d="M0 574 Q180 550 330 578 T680 574 T1040 584 T1440 568" /><path d="M0 644 Q190 626 340 650 T680 644 T1060 655 T1440 640" /><path d="M0 711 Q200 696 380 716 T760 708 T1120 718 T1440 700" /></g>

        <g className="ds-cinema__crew" transform="translate(720 410)">
          <g className="ds-cinema__person ds-cinema__person--one"><circle cx="74" cy="-68" r="25" /><path d="M35 0 Q74 -48 113 0 V115 H35Z" /><path d="M55 115 V180 M94 115 V180" /><path d="M40 -84 Q74 -112 108 -84" /></g>
          <g className="ds-cinema__person ds-cinema__person--two" transform="translate(128 32)"><circle cx="74" cy="-68" r="25" /><path d="M35 0 Q74 -48 113 0 V115 H35Z" /><path d="M55 115 V180 M94 115 V180" /><path d="M40 -84 Q74 -112 108 -84" /></g>
          <path d="M22 50 Q74 13 126 50" className="ds-cinema__arm" /><path d="M148 76 Q198 38 260 55" className="ds-cinema__arm" />
        </g>

        <g className="ds-cinema__laptop" transform="translate(855 500)" filter="url(#screen-shadow)">
          <path d="M0 0 H385 L360 196 H26Z" fill="#07111c" stroke="#b5d4de" strokeOpacity="0.38" strokeWidth="4" />
          <path d="M18 17 H367 L347 174 H38Z" fill="url(#screen-glow)" />
          <path d="M-34 202 H420 L382 222 H7Z" fill="#8aa9b2" />
          <path d="M64 45 H160 M64 63 H126 M64 81 H210" stroke="#d9fbff" strokeOpacity="0.72" strokeWidth="8" strokeLinecap="round" />
          <path d="M62 143 Q112 104 158 126 T256 98 T345 116" fill="none" stroke="#f3ba60" strokeWidth="5" />
          <path d="M62 147 Q112 118 158 138 T256 120 T345 134" fill="none" stroke="#dffcff" strokeWidth="3" />
          <circle cx="303" cy="59" r="9" fill="#8df0b2" /><circle cx="330" cy="59" r="9" fill="#f3ba60" />
        </g>
      </svg>
      <div className="ds-cinema__caption"><span className="ds-cinema__live-dot" /> LIVE WELL SIGNAL · WAVES TO INSIGHT</div>
    </div>
  );
}
