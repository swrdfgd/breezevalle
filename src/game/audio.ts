/* Breezevale — tiny WebAudio synth for every sound in the game (no audio files needed). */
let ctx: AudioContext | null = null;
let master: GainNode | null = null;
let muted = false;
let musicTimer: number | null = null;
let ambTimer: number | null = null;
function ac(): AudioContext | null {
  if (typeof window === "undefined") return null;
  if (!ctx) {
    const AC = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
    master = ctx.createGain(); master.gain.value = 0.5; master.connect(ctx.destination);
  }
  if (ctx.state === "suspended") void ctx.resume();
  return ctx;
}
export function unlockAudio() { ac(); }
export function isMuted() { return muted; }
export function setMuted(m: boolean) { muted = m; if (master && ctx) master.gain.setTargetAtTime(m ? 0 : 0.5, ctx.currentTime, 0.02); }
type Wave = OscillatorType;
function tone(freq: number, dur: number, opts: { type?: Wave; gain?: number; at?: number; slideTo?: number; attack?: number } = {}) {
  const c = ac(); if (!c || !master) return;
  const t0 = c.currentTime + (opts.at ?? 0), o = c.createOscillator(), g = c.createGain();
  o.type = opts.type ?? "sine"; o.frequency.setValueAtTime(freq, t0);
  if (opts.slideTo) o.frequency.exponentialRampToValueAtTime(Math.max(20, opts.slideTo), t0 + dur);
  const peak = opts.gain ?? 0.18, atk = opts.attack ?? 0.008;
  g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(peak, t0 + atk); g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  o.connect(g); g.connect(master); o.start(t0); o.stop(t0 + dur + 0.02);
}
function noise(dur: number, opts: { gain?: number; at?: number; freq?: number; q?: number; type?: BiquadFilterType } = {}) {
  const c = ac(); if (!c || !master) return;
  const t0 = c.currentTime + (opts.at ?? 0), len = Math.max(1, Math.floor(c.sampleRate * dur));
  const buf = c.createBuffer(1, len, c.sampleRate), d = buf.getChannelData(0);
  for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = c.createBufferSource(); src.buffer = buf;
  const f = c.createBiquadFilter(); f.type = opts.type ?? "bandpass"; f.frequency.value = opts.freq ?? 1200; f.Q.value = opts.q ?? 0.9;
  const g = c.createGain(); g.gain.value = opts.gain ?? 0.12;
  src.connect(f); f.connect(g); g.connect(master); src.start(t0);
}
const PENTA = [523.25, 587.33, 659.25, 783.99, 880, 1046.5, 1174.66, 1318.51];
export function playSound(name: string) {
  if (muted || !ac()) return;
  switch (name) {
    case "draft": tone(659, 0.12, { type: "triangle" }); tone(880, 0.16, { type: "triangle", at: 0.09 }); break;
    case "open": tone(520, 0.08, { type: "sine", gain: 0.12 }); tone(700, 0.08, { type: "sine", gain: 0.1, at: 0.05 }); break;
    case "pick": [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.18, { type: "triangle", at: i * 0.06, gain: 0.15 })); break;
    case "find": [784, 988, 1175, 1568].forEach((f, i) => tone(f, 0.25, { type: "sine", at: i * 0.08, gain: 0.14 })); break;
    case "plop": tone(420, 0.12, { slideTo: 120, type: "sine", gain: 0.2 }); noise(0.06, { freq: 700, gain: 0.06 }); break;
    case "splash": noise(0.3, { freq: 1400, gain: 0.14, q: 0.5 }); noise(0.22, { freq: 600, gain: 0.1, at: 0.04 }); tone(300, 0.18, { slideTo: 520, type: "sine", gain: 0.06 }); break;
    case "plunge": noise(0.4, { freq: 900, gain: 0.16, q: 0.4 }); tone(220, 0.3, { slideTo: 80, type: "sine", gain: 0.16 }); break;
    case "paddle": noise(0.14, { freq: 500, gain: 0.05, q: 0.6 }); break;
    case "water": noise(0.25, { freq: 1000, gain: 0.05, q: 0.4 }); break;
    case "drop": tone(330, 0.1, { type: "triangle", gain: 0.14, slideTo: 220 }); break;
    case "chop": noise(0.07, { freq: 1800, gain: 0.2, q: 2 }); tone(160, 0.09, { type: "square", gain: 0.06, slideTo: 90 }); break;
    case "hammer": tone(900, 0.05, { type: "square", gain: 0.06 }); noise(0.05, { freq: 2400, gain: 0.14, q: 3 }); break;
    case "built": [392, 523, 659, 784].forEach((f, i) => tone(f, 0.3, { type: "triangle", at: i * 0.1, gain: 0.16 })); noise(0.2, { freq: 3000, gain: 0.05, at: 0.05 }); break;
    case "net": noise(0.12, { freq: 2600, gain: 0.07, q: 1.4 }); break;
    case "pluck": tone(660, 0.12, { type: "triangle", gain: 0.12, slideTo: 880 }); break;
    case "lute": { const f = PENTA[Math.floor(Math.random() * 5)]; tone(f, 0.35, { type: "triangle", gain: 0.1 }); tone(f * 2, 0.2, { type: "sine", gain: 0.04, at: 0.01 }); break; }
    case "greet": tone(620, 0.09, { type: "sine", gain: 0.1 }); tone(780, 0.12, { type: "sine", gain: 0.1, at: 0.07 }); break;
    case "chime": tone(1046, 0.2, { type: "sine", gain: 0.1 }); tone(1318, 0.25, { type: "sine", gain: 0.08, at: 0.06 }); break;
    case "season": [523, 587, 659, 784, 880, 1046].forEach((f, i) => tone(f, 0.35, { type: "sine", at: i * 0.09, gain: 0.1 })); break;
    case "eat": noise(0.08, { freq: 900, gain: 0.08, q: 1 }); tone(500, 0.08, { type: "sine", gain: 0.08, at: 0.07, slideTo: 700 }); break;
    case "cast": noise(0.18, { freq: 2200, gain: 0.05, q: 0.8 }); tone(880, 0.12, { type: "sine", gain: 0.05, slideTo: 1500 }); break;
    case "catch": tone(523, 0.12, { type: "triangle", gain: 0.15 }); tone(784, 0.2, { type: "triangle", gain: 0.15, at: 0.08 }); break;
    case "bell": [880, 1100, 1320].forEach((f, i) => tone(f, 0.6, { type: "sine", at: i * 0.12, gain: 0.07 })); break;
    case "mill": tone(140, 0.5, { type: "sawtooth", gain: 0.03, slideTo: 120 }); noise(0.4, { freq: 400, gain: 0.03, q: 0.5 }); break;
    case "cook": noise(0.3, { freq: 3200, gain: 0.05, q: 0.6 }); tone(780, 0.1, { type: "sine", gain: 0.06, at: 0.05 }); break;
    case "whittle": noise(0.06, { freq: 3600, gain: 0.07, q: 2.2 }); break;
    case "thunder": noise(0.9, { freq: 180, gain: 0.22, q: 0.3, type: "lowpass" }); tone(60, 0.8, { type: "sine", gain: 0.16, slideTo: 35 }); break;
    default: tone(660, 0.1, { type: "sine", gain: 0.08 });
  }
}
/* gentle pentatonic lute ocarina-ish motif that plays every so often when unmuted */
export function startAmbience() {
  ac();
  if (musicTimer !== null || typeof window === "undefined") return;
  let step = 0;
  musicTimer = window.setInterval(() => {
    if (muted || !ctx) return;
    const pickIdx = Math.floor(Math.random() * PENTA.length);
    if (step % 8 === 0 || Math.random() < 0.3) tone(PENTA[pickIdx], 0.9, { type: "sine", gain: 0.035, attack: 0.05 });
    if (Math.random() < 0.25) tone(PENTA[Math.max(0, pickIdx - 2)] / 2, 1.2, { type: "triangle", gain: 0.025, attack: 0.05 });
    step++;
  }, 1600);
  ambTimer = window.setInterval(() => {
    if (muted || !ctx) return;
    noise(0.6, { freq: 300 + Math.random() * 500, gain: 0.018, q: 0.4 }); // soft breeze
  }, 5200);
  void ambTimer;
}
export function stopAmbience() {
  if (musicTimer !== null) window.clearInterval(musicTimer); musicTimer = null;
  if (ambTimer !== null) window.clearInterval(ambTimer); ambTimer = null;
}