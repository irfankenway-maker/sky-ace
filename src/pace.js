// The frame limit, and what the game reads from the clock. No drawing, tested in node.
export const RATES = [30, 45, 60, 90, 120];
const N = 48, HEAR = 16, TRY = 74, near = (r, other = r) => { const k = [30, 36, 40, 45, 48, 50, 60, 72, 75, 80, 90, 100, 120, 144, 165].reduce((a, b) => (Math.abs(r / b - 1) < Math.abs(r / a - 1) ? b : a)); return Math.abs(r / k - 1) < 0.045 ? k : other; }, at = (L, k) => L[Math.min(L.length - 1, Math.floor(L.length * k))];
// Which of the screen's refreshes should be drawn. Always every one, every second one, every third one and so on: a picture that stands for one refresh and the next
// for two looks like stutter, however many there are. So 60 on a 90 Hz screen is an even 45.
export const evenly = (hz, limit) => { const r = hz / limit, n = r < 1.22 ? 1 : Math.ceil(r - 0.08); return n > 1 && hz / n < 28 ? n - 1 : n; };   // but never below 28 a second
export class Pace {
  constructor() { this.probe = false; this.key = 0; this.vain = 0; this.best = 1e3; this.tight = this.ease = 0; this.hold = 20e3; this.tick = 0; this.rate = 0; this.prev = 0; this.last = -1e9; this.n = 1; this.mean = 0; this.owed = 0; this.panel = 0; this.lim = 0; this.dry = 0; this.busy = this.half = 0; this.few = []; this.ask(); }
  // probe: this is a Deck, where something outside the game may hold pictures back without the browser knowing. Phones and browsers tell their true rate, so nothing is tried out there.
  // hz: what the screen itself really does, when somebody can tell (the Steam Deck's window can). lim: the number on the limiter; it may be an old one, so a new number only means: look again. The browser there goes on believing in 90 after the Deck's limiter has turned the screen down to 60.
  told(hz, lim = 0) { if (hz === this.panel && lim === this.lim) return; this.panel = hz > 20 && hz < 400 ? hz : 0; this.lim = lim; if (this.tick) { this.clear(); this.try = this.unsure ? TRY : 0; this.calm = 30e3; this.again = 0; this.cap = this.limited; } else this.ask(); }
  // The limiter's number, where it is below what the screen does. Believed at once, then checked.
  get limited() { return this.panel && this.lim > 9 && this.lim < this.panel * 0.97 ? this.lim : 0; }
  get unsure() { return this.probe && (!this.panel || this.limited > 0); }
  clear() { if (this.try > 0) this.try = TRY; this.gaps = []; this.full = []; this.few = []; this.prev = this.next = this.owed = this.vain = 0; }
  // After a pause: nothing about the screen has changed, so the first picture already has the right beat.
  go() { if (this.tick && !this.hear && (this.panel || !this.probe)) this.clear(); else this.ask(); }
  // Look again how the screen beats, and whether something outside the game holds the pictures back.
  ask() { this.hear = HEAR; this.try = TRY; this.calm = 30e3; this.cap = this.limited; this.next = this.prev = this.again = 0; this.gaps = []; this.full = []; }
  // How many pictures a second there are places for.
  get real() { const b = this.tick ? 1000 / this.tick : 0, r = Math.min(this.panel || 1e3, this.cap || 1e3); return r < b * 0.97 ? r : b; }
  // The refreshes of the last moment: their usual gap, and how many really arrive.
  heard() { const q = this.gaps.slice().sort((a, b) => a - b), m = q.reduce((a, b) => a + b, 0) / q.length; this.gaps = []; const b = at(q, 0.3), near = q.filter((x) => Math.abs(x / b - 1) < 0.12); return [near.reduce((a, x) => a + x, 0) / near.length || b, 1000 / m]; }
  // The time one picture stands for, in seconds. The steps of the game follow a new one at once.
  set step(x) { this.mean = x; this.few = []; this.owed = 0; }
  // Fewer pictures come through than the screen and the game could show: a limiter outside. L: how many came through in the first and in the second half of a look, busy: ms the game itself needs for one.
  // A page that is busy for a second looks much the same, so: where the Deck tells its limit that number counts, unless more than that comes through; elsewhere both halves must agree, the game itself must have been quick, and it looks again later.
  outside(L, busy) { const [p, q] = L, k = near((p + q) / 2, 0); if (this.panel) return q < this.limited * 1.06 ? this.limited : 0; if (!(p > 9 && q > 9) || Math.abs(p / q - 1) > 0.04) return 0; const off = k ? Math.abs(q / k - 1) : 1, own = 1000 / Math.max(this.tick, busy * 1.06), step = 1000 / (Math.ceil((busy * 1.04) / this.tick) * this.tick); if (busy > this.tick && Math.abs(q / step - 1) < 0.04) return 0; // a slow picture that waits for the next refresh gives 30 on 60 without any limiter
    return off < 0.03 && q < own * (off < 0.01 ? 0.985 : 0.93) ? k : 0; }
  drain(t) { this.next = t + 3300 / this.real; } // the row of waiting pictures may empty
  // t: time of this refresh, in ms. busy: ms the game itself needs for one, on the processor or the graphics chip. True when a new picture is wanted.
  // Something outside (the Deck's limiter) can only be noticed while every refresh is drawn: leave some out and it has nothing to hold back. A game that then drew every second of 90 believed ones
  // gave 45 pictures to a screen doing 60, which is as uneven as it gets. So it listens for a moment, then draws every refresh for a moment, and looks how many come through.
  wants(t, limit, { draws = true, busy = 0 } = {}) {
    if (!draws) { const g = this.prev ? t - this.prev : 0; this.prev = t; this.full = []; this.next = 0; if (g > 2 && g < 100 && this.gaps.push(g) >= HEAR) { const [q] = this.heard(); if (this.tick && q < this.tick * 0.9) this.tick = q; } if (t - this.last < 1000 / limit - 3) return false; this.last = t; return true; }
    const gap = this.prev ? t - this.prev : 0, yes = () => { this.last = t; return true; }; this.prev = t; if (gap > 2 && gap < 100) this.gaps.push(gap);
    if (this.hear > 0) { if (--this.hear === 0) { this.tick = this.heard()[0] || 1000 / 60; this.step = this.tick / 1000; if (!this.unsure) this.try = 0; } return this.hear & 1 && gap < 40 ? false : yes(); }
    if (this.try > 0) {
      if (--this.try === TRY - 14) { this.gaps = []; this.busy = 0; } else if (this.try === (TRY - 14) >> 1) this.half = this.heard()[1]; if (this.try < TRY - 14) this.busy = Math.max(this.busy, Math.min(busy, 200));
      if (this.try === 0) { const got = this.heard()[1]; this.rate = got; this.cap = this.outside([this.half, got], this.busy); this.again = t + this.calm; this.calm = Math.min(this.calm * 2, 240e3); this.step = Math.max(evenly(this.real, limit) / this.real, 0.8 / got); if (this.real < 990 / this.tick) this.drain(t); } return yes();
    }
    if (this.tick < this.best) this.best = this.tick; const ms = this.tick, real = this.real, own = Math.abs((real * ms) / 1000 - 1) < 0.03; this.n = evenly(real, limit);
    this.eased = this.n === 1 && own && ms < 9 && t < this.ease; if (this.eased) this.n = 2; const key = this.n * 1e6 + limit * 1e3 + this.panel; if (key !== this.key) { this.key = key; this.step = this.n / real; }
    if (this.gaps.length >= N) { const [q, got] = this.heard(); this.rate = got; if (q < ms * 0.9 || (q > ms * 1.15 && busy < q * 0.7 && (own ? this.n > 1 : this.vain > 2))) { this.tick = q; this.vain = 0; return yes(); }
      // A fast screen (120) that the game just misses shows pictures for 1, 2, 1, 2 refreshes for good. An even 60 looks better; after a while it tries again.
      if (own && this.n === 1 && ms < 9 && got < 930 / ms) { if (++this.tight > (this.ease && t - this.ease < 5e3 ? 1 : 5)) { this.tight = 0; this.ease = t + this.hold; this.hold = Math.min(this.hold * 2, 240e3); } } else { this.tight = Math.max(0, this.tight - 1); if (own && this.n === 1 && t - this.ease > 30e3) this.hold = 20e3; } }
    if (this.probe && t > this.again && (this.cap || (!this.panel && this.n > 1))) { this.try = TRY; this.gaps = []; return yes(); } // was it really a limiter, or only a busy moment?
    if (own) return this.n > 1 && t - this.last < (this.n - 0.4) * ms ? false : yes();
    // The screen shows fewer than the browser believes: pictures at the screen's own beat, each on the nearest refresh. So the row of finished pictures that wait for the screen stays short; a long row is what makes the controls feel late.
    const P = (1000 / real) * this.n; if (!this.next || t - this.next > P * 1.5) this.next = t; if (t < this.next - ms / 2) return false;
    if (gap > ms * 1.3 && gap < ms * 4) this.full.push(t); this.full = this.full.filter((x) => t - x < 400);
    // Refreshes come late again and again: after a busy moment the row is full, and it stays full, because as many pictures come as go. Two pictures less empty it. If that changes nothing three times, the browser really beats slower.
    if (this.drying && t - this.dry > 450) { this.drying = false; this.vain = this.full.length > 3 ? this.vain + 1 : 0; }
    if (!this.drying && this.full.length > 3 && busy < P * 0.95 && this.vain < 3 && t - this.dry > 2000) { this.full = []; this.dry = t; this.drying = true; this.next = t + P * 2.8; return false; }
    this.next += P; return yes();
  }
  // The same as the screen could do it at its best: a device that is a little too slow makes the browser beat slower, and that is not a slower screen.
  aim(limit) { const b = 1000 / this.best, r = Math.min(this.panel || 1e3, this.cap || 1e3, b); return Math.max(1 / limit, evenly(r, limit) / r); }
  get looking() { return !this.tick || this.hear > 0 || this.try > 0; }
  // How long a picture may take to be made, in seconds.
  want(limit) { return this.tick ? Math.max(1 / limit, this.n / this.real) : 1 / limit; }
  // The clock reports 11, 22, 11, 22 ms while the pictures reach the eye evenly: whoever moves by those numbers jerks. This gives even steps that add up to the same time; a real hitch is passed on as it is.
  even(real) {
    const R = this.few; R.push(real); if (R.length > 4) R.shift(); const m = this.mean, four = (R[0] + R[1] + R[2] + R[3]) / 4; if (m && R.length === 4 && ((four < m * 0.86 && R.every((x) => x < m)) || (four > m * 1.16 && R.every((x) => x > m)))) { this.mean = Math.min(0.1, four); this.owed = 0; } // another beat: follow at once, or the game would race or crawl
    if (!this.mean || real > this.mean * 2.6 || real > 0.1) { if (!this.mean || (this.odd = (this.odd || 0) + 1) > 2) this.mean = Math.min(real, 0.1); this.owed = 0; return real; } this.odd = 0;
    this.mean += (real - this.mean) * 0.04; this.owed += real - this.mean; const k = Math.max(-this.mean * 0.15, Math.min(this.mean * 0.15, this.owed * 0.06)); this.owed -= k; return this.mean + k;
  }
  get hz() { return Math.round(near(this.real)); }
  // What a limit really gives on this screen.
  gives(limit) { if (this.eased && evenly(this.hz, limit) === 1) return Math.round(this.hz / 2); return this.hz ? Math.min(this.hz, Math.round(this.hz / evenly(this.hz, limit))) : limit; }
}
// How sharp the picture may be. Fewer lines only when the graphics chip is what makes pictures late.
// Pictures also come late when the Deck's limiter or the phone holds them back, and then fewer lines cost sharpness and win nothing.
export class Sharp {
  constructor() { this.reset(); }
  reset() { this.slow = this.fine = 0; this.cap = 0; this.trial = null; this.ceil = 1e9; this.until = 0; this.fails = 0; this.good = 0; }
  // gaps: seconds between the pictures of the last moment; chip: ms the graphics chip needs for one, 0 when the device doesn't tell; tick: ms between two refreshes. Gives the new number of lines.
  // An even 60 seen by a browser that counts 90 reads 11, 22, 11, 22 ms, so only a gap that is most of a refresh too long is a picture that came late.
  look({ gaps, chip, want, px, min, top, now, tick = 1000 / 60, step = 20 }) {
    const mean = gaps.reduce((a, b) => a + b, 0) / gaps.length, to = (n) => Math.max(min, Math.min(top, Math.floor(n / step + 0.01) * step)), full = want * 1000; this.mid = mean;
    if (this.cap && mean < this.cap * 0.88) this.cap = 0; const W = Math.max(want, this.cap), long = gaps.filter((g) => g > W + tick * 0.0007).length / gaps.length, late = mean > W * 1.06 || long > (chip ? 0.02 : 0.05);
    if (this.trial) { const T = this.trial; if (T.skip) { T.skip--; return px; } this.trial = null; if (want > T.want * 1.05 || (mean > T.mean * 0.94 && late)) { this.cap = mean; this.slow = this.fine = 0; return T.px; } } // fewer lines did not help: they come back, and this is as fast as it gets here
    if (late && (!chip || chip > full * 0.95)) { this.slow++; this.fine = 0; } else if (!late || chip < full * 0.6) { this.slow = 0; if (++this.fine > 3) this.good = Math.max(this.good, px); } else this.slow = 0;
    if (this.slow > 1 && px > min) {
      // As many lines as fit, in one go: every change can be seen. Without the chip's own word it tries the fewest, sees whether that helps, and climbs back.
      this.slow = 0; if (this.good >= px) this.good = 0; const n = Math.min(to(px - step), to(chip ? px * Math.sqrt((full * 0.85) / chip) : this.good || (mean > W * 1.3 ? min : px * 0.86)));
      this.ceil = px; this.fails++; this.until = now + Math.min(6e5, 45e3 * 2 ** this.fails); if (mean > W * 1.3 || !chip) this.trial = { px, mean, want, skip: 1 }; return n;
    }
    // Sharper again: at once when the chip's time says that it fits, else in steps, and not soon again to where it failed.
    if (this.fine > 7 && px < top) { this.fine = 0; const fits = chip ? to(Math.min(px * 1.4, px * Math.sqrt((full * 0.8) / chip))) : 0; if (fits > px && (now > this.until || fits < this.ceil)) return fits; const roof = Math.min(top, now > this.until ? top : this.ceil), n = roof - px > px * 0.17 ? to((px + roof) / 2) : roof === top && now > this.until ? top : px; if (now > this.until || (!chip && n < this.ceil)) return n; }
    return px;
  }
}

// The game has one of each.
export const pace = new Pace(), sharp = new Sharp(); pace.limit = 120;
// What the chosen limit really gives on this screen, in a sentence.
export function aboutRate(deck) {
  const s = pace.hz, n = pace.limit, g = pace.gives(n); if (!s) return 'Frames a second. Lower saves battery.';
  if (pace.eased && g < n && evenly(s, n) === 1) return `${Math.min(s, n)} is too much right now, so you get a steady ${g}.`;
  if (g > n) return `${n} would be uneven here, so you get a steady ${g}.`;
  if (g < n && g < s) return `${n} would be uneven on a screen that shows ${s}, so you get a steady ${g}.${deck && n < s && pace.lim !== s ? ` For a true ${n}, set the Deck's own limit to ${n} as well.` : ''}`;
  if (s < n) return pace.lim === s ? `The Deck's own limit is ${s}, so you get ${s}.` : `This screen shows ${s} at most, so you get ${s}.`;
  return n <= 45 ? 'Saves battery and keeps the device cooler.' : g === n ? `You get a steady ${n}.` : `You get ${g}.`;
}
