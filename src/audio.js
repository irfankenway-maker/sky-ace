// All sound is synthesised, so the game stays small and works offline.
let ac, master, sfx, mus, noise, eng = null, step = 0, nextT = 0, intensity = 0, timer = 0;
export const prefs = { sound: true, music: true };
const now = () => ac.currentTime;

export function startAudio() {
  if (ac) { ac.resume(); return; }
  const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
  ac = new AC();
  master = ac.createDynamicsCompressor(); master.threshold.value = -14; master.ratio.value = 5; master.connect(ac.destination);
  sfx = ac.createGain(); mus = ac.createGain(); sfx.connect(master); mus.connect(master); applyPrefs();
  noise = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate); const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  // engine: filtered roar plus a turbine whine
  const n = ac.createBufferSource(); n.buffer = noise; n.loop = true; const f = ac.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 300; f.Q.value = 1.2;
  const g = ac.createGain(); g.gain.value = 0; const o = ac.createOscillator(); o.type = 'sawtooth'; o.frequency.value = 70; const og = ac.createGain(); og.gain.value = .12; const w = ac.createOscillator(); w.frequency.value = 900; const wg = ac.createGain(); wg.gain.value = .018;
  n.connect(f); o.connect(og).connect(f); f.connect(g); w.connect(wg).connect(g); g.connect(sfx); n.start(); o.start(); w.start();
  eng = { f, g, o, w };
  nextT = now() + .1; timer = setInterval(sched, 60);
}
export function applyPrefs() { if (ac) { sfx.gain.value = prefs.sound ? .9 : 0; mus.gain.value = prefs.music ? .34 : 0; } }
export function suspend() { ac?.suspend(); }
export function resume() { ac?.resume(); }
export function engine(on, boost, turn) { if (!eng) return; const t = now(); eng.g.gain.setTargetAtTime(on ? .16 + boost * .15 : 0, t, .15); eng.f.frequency.setTargetAtTime(260 + boost * 700 + turn * 130, t, .2); eng.o.frequency.setTargetAtTime(66 + boost * 34, t, .2); eng.w.frequency.setTargetAtTime(840 + boost * 520 + turn * 90, t, .25); }

function nz(t, dur, type, f0, f1, vol, q = 1, out = sfx) {
  const s = ac.createBufferSource(); s.buffer = noise; s.loop = true; const f = ac.createBiquadFilter(); f.type = type; f.Q.value = q; f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(f1, t + dur);
  const g = ac.createGain(); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.0008, t + dur); s.connect(f).connect(g).connect(out); s.start(t, Math.random()); s.stop(t + dur + .02);
}
function tone(t, dur, type, f0, f1, vol, out = sfx) {
  const o = ac.createOscillator(); o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + dur);
  const g = ac.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + .006); g.gain.exponentialRampToValueAtTime(.0008, t + dur); o.connect(g).connect(out); o.start(t); o.stop(t + dur + .02);
}
const bank = {
  gun: (t) => { nz(t, .07, 'bandpass', 1900, 700, .34, .8); tone(t, .06, 'square', 210, 80, .13); },
  hit: (t) => tone(t, .05, 'triangle', 1500, 900, .16),
  boom: (t, v) => { nz(t, 1.1, 'lowpass', 1500, 60, .95 * v); tone(t, .7, 'sine', 120, 28, .8 * v); nz(t, .12, 'highpass', 2500, 900, .3 * v); },
  missile: (t) => { nz(t, .9, 'bandpass', 500, 2600, .5, 1.4); tone(t, .3, 'sawtooth', 160, 60, .2); },
  tick: (t) => tone(t, .045, 'square', 1150, 1150, .07),
  lock: (t) => { tone(t, .09, 'square', 1650, 1650, .1); tone(t + .1, .16, 'square', 2200, 2200, .1); },
  warn: (t) => { tone(t, .1, 'sawtooth', 880, 880, .12); tone(t + .12, .1, 'sawtooth', 660, 660, .12); },
  hurt: (t) => { nz(t, .25, 'lowpass', 900, 120, .7); tone(t, .2, 'square', 140, 50, .25); },
  arch: (t) => [784, 988, 1175].forEach((f, i) => tone(t + i * .07, .22, 'triangle', f, f, .16)),
  wave: (t) => [392, 392, 587].forEach((f, i) => tone(t + i * .14, .3, 'sawtooth', f, f, .1)),
  win: (t) => [523, 659, 784, 1047].forEach((f, i) => { tone(t + i * .13, .7, 'triangle', f, f, .2); tone(t + i * .13, .7, 'sawtooth', f / 2, f / 2, .05); }),
  lose: (t) => [392, 349, 311, 233].forEach((f, i) => tone(t + i * .2, .6, 'triangle', f, f, .2)),
  tap: (t) => tone(t, .06, 'triangle', 620, 420, .16),
};
export function play(name, vol = 1) { if (ac && ac.state === 'running' && prefs.sound) bank[name](now(), vol); }

// ---- music: a synthwave loop that adds layers as the fight heats up
export function setIntensity(v) { intensity = v; }
const CH = [[45, 57, 60, 64], [41, 53, 57, 60], [48, 60, 64, 67], [43, 55, 59, 62]], hz = (m) => 440 * 2 ** ((m - 69) / 12);
const LEAD = [76, 0, 0, 74, 0, 72, 0, 0, 69, 0, 0, 72, 0, 74, 0, 0, 79, 0, 0, 76, 0, 74, 0, 72, 74, 0, 0, 71, 0, 67, 0, 0];
function sched() {
  if (ac.state !== 'running') { nextT = now() + .1; return; }
  if (nextT < now()) nextT = now() + .05;
  const S = 60 / 116 / 4;
  while (nextT < now() + .2) {
    if (prefs.music) {
      const t = nextT, i = step % 16, bar = (step >> 4) % 4, c = CH[bar];
      if (i === 0) for (const m of c.slice(1)) { const o = ac.createOscillator(), o2 = ac.createOscillator(), f = ac.createBiquadFilter(), g = ac.createGain(); o.type = o2.type = 'sawtooth'; o.frequency.value = hz(m); o2.frequency.value = hz(m) * 1.007; f.type = 'lowpass'; f.frequency.value = 700 + intensity * 600; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.055, t + .3); g.gain.linearRampToValueAtTime(0, t + S * 16.5); o.connect(f); o2.connect(f); f.connect(g).connect(mus); o.start(t); o2.start(t); o.stop(t + S * 17); o2.stop(t + S * 17); }
      if (intensity > 0) {
        if (i % 2 === 0) tone(t, S * 1.7, 'sawtooth', hz(c[0] - (i % 8 === 6 ? 0 : 12)), hz(c[0] - 12), .24, mus);
        if (i % 4 === 0) { tone(t, .22, 'sine', 150, 42, .85, mus); }
        if (i % 8 === 4) { nz(t, .18, 'bandpass', 1900, 1200, .42, .7, mus); }
        if (i % 2) nz(t, .04, 'highpass', 8000, 7000, .13, 1, mus);
      }
      if (intensity !== 1 || i % 2 === 0) tone(t, S * 1.4, 'square', hz(c[1 + (step * 3) % 3] + (i % 8 > 4 ? 24 : 12)), hz(c[1 + (step * 3) % 3] + 12), .035, mus);
      const l = LEAD[step % 32]; if (l && (step >> 5) % 2 && intensity !== 1) tone(t, S * 3, 'triangle', hz(l), hz(l), .13, mus);
    }
    nextT += S; step++;
  }
}
