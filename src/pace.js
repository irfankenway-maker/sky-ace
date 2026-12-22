// Frame rate limit. The browser calls once per screen refresh; due() says whether to draw on this one.
export const RATES = [30, 45, 60, 90, 120];
export const pace = { limit: 120, screen: 60 };
let last = 0, next = 0, gaps = [];
export function due(t) {
  const gap = t - last; last = t; if (gap > 2 && gap < 60) gaps.push(gap);
  if (gaps.length >= 45) { pace.screen = 1000 / gaps.sort((a, b) => a - b)[22]; gaps = []; }   // the middle one of 45, so a few slow frames do not matter
  if (pace.limit * 1.04 >= pace.screen) { next = t; return true; }   // the screen is no faster than the limit
  const k = pace.screen / pace.limit, n = Math.round(k), even = Math.abs(k - n) < .03 * n, each = 1000 / (even ? pace.screen / n : pace.limit); if (t + 500 / pace.screen < next) return false;   // draw on the refresh closest to when the frame is wanted
  next = even ? t + each : Math.max(next + each, t); return true;   // every second or third refresh exactly, where that fits
}
// Screens run at a few usual speeds; the measured one is a little off.
export const screenRate = () => [60, 72, 75, 90, 100, 120, 144, 165, 240].reduce((a, r) => (Math.abs(r - pace.screen) < Math.abs(a - pace.screen) ? r : a), 60);
export function aboutRate() { const s = screenRate(), n = pace.limit, even = RATES.filter((r) => r <= s && s % r === 0); return n > s ? `This screen shows ${s} at most, so you get ${s}.` : s % n && even.length ? `This screen refreshes ${s} times a second, so ${even.join(' or ')} looks smoother.` : n <= 45 ? 'Saves battery and keeps the device cooler.' : 'Frames a second. Lower saves battery.'; }
