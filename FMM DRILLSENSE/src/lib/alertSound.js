// Generate a short attention-grabbing alarm beep via Web Audio (no asset needed).
let ctx = null;

function getCtx() {
  if (typeof window === "undefined") return null;
  if (!ctx) {
    try {
      ctx = new (window.AudioContext || window.webkitAudioContext)();
    } catch {
      return null;
    }
  }
  if (ctx.state === "suspended") ctx.resume().catch(() => {});
  return ctx;
}

export function playAlarm(severity = "warning") {
  const c = getCtx();
  if (!c) return;
  const now = c.currentTime;
  const isCritical = severity === "critical" || severity === "emergency";
  const beeps = isCritical ? 3 : 1;
  const freq = isCritical ? 1100 : 720;
  for (let i = 0; i < beeps; i++) {
    const t = now + i * 0.25;
    const osc = c.createOscillator();
    const gain = c.createGain();
    osc.type = "square";
    osc.frequency.value = freq;
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.exponentialRampToValueAtTime(0.18, t + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.18);
    osc.connect(gain).connect(c.destination);
    osc.start(t);
    osc.stop(t + 0.2);
  }
}
