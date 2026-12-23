// Sound effects are synthesised. The orchestra and the radio voices are short Opus files made by tools/music.py and tools/voices.py.
import { lineKey } from './campaign.js';
let ac, master, sfx, mus, vox, noise, eng = null, want = null; const bufs = new Map();
export const prefs = { sound: true, music: true, voice: true };
export let track = null;
const now = () => ac.currentTime;

export function startAudio() {
  if (ac) { resume(); return; }
  const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
  ac = new AC();
  master = ac.createDynamicsCompressor(); master.threshold.value = -12; master.ratio.value = 5; master.connect(ac.destination);
  sfx = ac.createGain(); mus = ac.createGain(); vox = ac.createGain(); sfx.connect(master); mus.connect(master); vox.connect(master); applyPrefs();
  noise = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate); const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  const n = ac.createBufferSource(); n.buffer = noise; n.loop = true; const f = ac.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 300; f.Q.value = 1.2;
  const g = ac.createGain(); g.gain.value = 0; const o = ac.createOscillator(); o.type = 'sawtooth'; o.frequency.value = 70; const og = ac.createGain(); og.gain.value = .12; const w = ac.createOscillator(); w.frequency.value = 900; const wg = ac.createGain(); wg.gain.value = .018;
  n.connect(f); o.connect(og).connect(f); f.connect(g); w.connect(wg).connect(g); g.connect(sfx); n.start(); o.start(); w.start();
  eng = { f, g, o, w }; if (want) music(want);
}
const MUS = .62;
export function applyPrefs() { if (ac) { sfx.gain.value = prefs.sound ? .8 : 0; mus.gain.value = prefs.music ? MUS : 0; vox.gain.value = prefs.voice ? 1.15 : 0; } }
let held = false;
export function suspend() { held = true; ac?.suspend(); track?.el?.pause(); }
export function resume() { held = false; ac?.resume(); track?.el?.play().catch(() => {}); }
export function engine(on, boost, load, speed) { if (!eng) return; const t = now(); eng.g.gain.setTargetAtTime(on ? .12 + boost * .15 : 0, t, .15); eng.f.frequency.setTargetAtTime(170 + speed * 1.1 + boost * 560 + load * 150, t, .2); eng.o.frequency.setTargetAtTime(48 + speed * .14 + boost * 26, t, .2); eng.w.frequency.setTargetAtTime(500 + speed * 2.4 + boost * 400, t, .25); }

const load = (url) => { if (!bufs.has(url)) bufs.set(url, fetch(url).then((r) => { if (!r.ok) throw new Error(url); return r.arrayBuffer(); }).then((b) => ac.decodeAudioData(b)).catch(() => { bufs.delete(url); return null; })); return bufs.get(url); };
// A song of several minutes would take over 100 MB decoded, so it plays from its compressed file instead.
const SONGS = new Set(['flight']), songs = new Map();
const song = (name) => { if (!songs.has(name)) songs.set(name, fetch(`/audio/${name}.ogg`).then((r) => { if (!r.ok) throw new Error(name); return r.blob(); }).then((b) => URL.createObjectURL(b)).catch(() => { songs.delete(name); return null; })); return songs.get(name); };
function stream(url, loop, out) {
  const el = new Audio(url), n = ac.createMediaElementSource(el); el.loop = loop; n.connect(out); if (!held) el.play().catch(() => {});
  return { el, stop: () => setTimeout(() => { el.pause(); n.disconnect(); el.removeAttribute('src'); el.load(); }, 2000) };
}
// ---- music: crossfades between tracks; loops are cut to join up exactly
export async function music(name, loop = true) {
  want = name; if (!ac) return; if (track?.name === name) return; const old = track; track = { name };
  if (old?.g) { old.g.gain.setTargetAtTime(0, now(), .35); old.s.stop(now() + 2); }
  if (!name) return; const me = track, long = SONGS.has(name), b = await (long ? song(name) : load(`/audio/${name}.ogg`)); if (!b || track !== me) return;
  const g = ac.createGain(); g.gain.setValueAtTime(0, now()); g.gain.linearRampToValueAtTime(1, now() + (loop ? .5 : .02)); g.connect(mus); me.g = g;
  if (long) { me.s = stream(b, loop, g); me.el = me.s.el; return; }
  const s = ac.createBufferSource(); s.buffer = b; s.loop = loop; s.connect(g); s.start(); me.s = s;
}
export const prepare = (lines) => { if (ac) { song('flight'); lines.forEach(([w, t]) => load(`/audio/radio/${lineKey(w, t)}.ogg`)); } };
// ---- radio: returns how long the line lasts; music dips underneath
let talk = null;
export async function speak(who, text) {
  const guess = 1.2 + text.length * .058; if (!ac || ac.state !== 'running' || !prefs.voice) return guess;
  const b = await Promise.race([load(`/audio/radio/${lineKey(who, text)}.ogg`), new Promise((r) => setTimeout(r, 700, null))]); if (!b) return guess;
  hush(); talk = ac.createBufferSource(); talk.buffer = b; talk.connect(vox); talk.start(); if (prefs.music) { mus.gain.setTargetAtTime(MUS * .45, now(), .08); mus.gain.setTargetAtTime(MUS, now() + b.duration, .3); } return b.duration;
}
export function hush() { try { talk?.stop(); } catch {} talk = null; if (ac) { mus.gain.cancelScheduledValues(now()); mus.gain.setTargetAtTime(prefs.music ? MUS : 0, now(), .1); } }

function nz(t, dur, type, f0, f1, vol, q = 1) {
  const s = ac.createBufferSource(); s.buffer = noise; s.loop = true; const f = ac.createBiquadFilter(); f.type = type; f.Q.value = q; f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(f1, t + dur);
  const g = ac.createGain(); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.0008, t + dur); s.connect(f).connect(g).connect(sfx); s.start(t, Math.random()); s.stop(t + dur + .02);
}
function tone(t, dur, type, f0, f1, vol) {
  const o = ac.createOscillator(); o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + dur);
  const g = ac.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + .006); g.gain.exponentialRampToValueAtTime(.0008, t + dur); o.connect(g).connect(sfx); o.start(t); o.stop(t + dur + .02);
}
const bank = {
  photo: (t) => { nz(t, .045, 'highpass', 3200, 1800, .5); nz(t + .09, .06, 'bandpass', 2400, 900, .42, .9); tone(t + .16, .16, 'triangle', 1050, 1580, .16); },
  gun: (t) => { nz(t, .07, 'bandpass', 1900, 700, .34, .8); tone(t, .06, 'square', 210, 80, .13); },
  hit: (t) => tone(t, .05, 'triangle', 1500, 900, .16),
  thunder: (t, v) => { nz(t, .5, 'lowpass', 900, 200, .5 * v); nz(t + .12, 3.2, 'lowpass', 320, 40, 1 * v); tone(t + .1, 1.6, 'sine', 62, 26, .5 * v); },
  boom: (t, v) => { nz(t, 1.1, 'lowpass', 1500, 60, .95 * v); tone(t, .7, 'sine', 120, 28, .8 * v); nz(t, .12, 'highpass', 2500, 900, .3 * v); },
  missile: (t) => { nz(t, .9, 'bandpass', 500, 2600, .5, 1.4); tone(t, .3, 'sawtooth', 160, 60, .2); },
  rocket: (t) => { nz(t, .32, 'bandpass', 900, 3000, .26, 1.1); tone(t, .1, 'sawtooth', 190, 70, .12); },
  drop: (t) => { tone(t, .09, 'square', 130, 60, .22); nz(t, .7, 'bandpass', 900, 300, .16, 1.5); },
  laser: (t) => { for (const [f, v] of [[96, .16], [193, .1], [1480, .035]]) { tone(t, 2.6, 'sawtooth', f, f * 1.12, v); } nz(t, 2.5, 'highpass', 4200, 5200, .1); },
  flare: (t) => { for (let i = 0; i < 6; i++) { nz(t + i * .09, .2, 'bandpass', 2400, 700, .3, .9); tone(t + i * .09, .07, 'triangle', 240, 90, .2); } nz(t + .1, 1.1, 'highpass', 3600, 6000, .09); },
  tick: (t) => tone(t, .045, 'square', 1150, 1150, .07),
  lock: (t) => { tone(t, .09, 'square', 1650, 1650, .1); tone(t + .1, .16, 'square', 2200, 2200, .1); },
  warn: (t) => { tone(t, .1, 'sawtooth', 880, 880, .12); tone(t + .12, .1, 'sawtooth', 660, 660, .12); },
  stall: (t) => { tone(t, .12, 'square', 420, 420, .12); tone(t + .15, .12, 'square', 420, 420, .12); },
  hurt: (t) => { nz(t, .25, 'lowpass', 900, 120, .7); tone(t, .2, 'square', 140, 50, .25); },
  arch: (t) => [784, 988, 1175].forEach((f, i) => tone(t + i * .07, .22, 'triangle', f, f, .16)),
  buy: (t) => [523, 784, 1047].forEach((f, i) => tone(t + i * .06, .25, 'triangle', f, f, .18)),
  no: (t) => tone(t, .15, 'triangle', 220, 160, .2),
  whoosh: (t) => { nz(t, .8, 'bandpass', 420, 1500, .34, .9); tone(t, .5, 'sine', 90, 48, .22); },
  spray: (t) => { nz(t, .55, 'highpass', 5200, 2600, .16, .7); nz(t + .02, .12, 'bandpass', 2600, 4200, .12, 2); },
  tap: (t) => tone(t, .06, 'triangle', 620, 420, .16),
};
export function play(name, vol = 1) { if (ac && ac.state === 'running' && prefs.sound) bank[name](now(), vol); }
export const nowPlaying = () => ({ name: track?.name, long: !!track?.el, at: track?.el?.currentTime, secs: track?.el?.duration, playing: track?.el ? !track.el.paused : !!track?.s });
